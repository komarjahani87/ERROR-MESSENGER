import { useCallback, useEffect, useRef, useState } from 'react';
import { PeerLink } from '@/lib/protocol/link';
import { signaling } from '@/lib/protocol/signaling';
import { loadPrefs, saveMessages, saveRecentSession } from '@/lib/protocol/storage';
import type { ChatMessage, LinkState, RoomPeer, SessionCredentials, TransferProgress, AttachmentKind } from '@/lib/protocol/types';
import { describeRoomFailure, type RoomAttempt, type RoomFailure } from '@/lib/room/attempt';

export type Phase =
  | { kind: 'home' }
  | { kind: 'connecting'; role: SessionCredentials['role'] }
  | { kind: 'in-room'; role: SessionCredentials['role'] };

export function useMessenger() {
  const [phase, setPhase] = useState<Phase>({ kind: 'home' });
  const [linkState, setLinkState] = useState<LinkState>('idle');
  const [statusDetail, setStatusDetail] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [peers, setPeers] = useState<RoomPeer[]>([]);
  const [logs, setLogs] = useState<string[]>([]);
  const [prefs, setPrefs] = useState({ displayName: '', serverUrl: 'http://192.168.1.10:8000' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<RoomFailure | null>(null);
  const [attempt, setAttempt] = useState<RoomAttempt | null>(null);

  const linkRef = useRef<PeerLink | null>(null);
  const sessionRef = useRef<SessionCredentials | null>(null);
  // Synchronous guard: React state alone lets a fast double tap start two requests.
  const inFlightRef = useRef(false);

  useEffect(() => {
    void loadPrefs().then(setPrefs);
    return () => {
      void linkRef.current?.stop(true);
      linkRef.current = null;
    };
  }, []);

  const pushLog = useCallback((line: string) => {
    setLogs((current) => [`${new Date().toLocaleTimeString()} ${line}`, ...current].slice(0, 30));
  }, []);

  const persist = useCallback((room: string, next: ChatMessage[]) => {
    void saveMessages(room, next);
  }, []);

  const startLink = useCallback(
    async (session: SessionCredentials, iceServers: RTCIceServer[]) => {
      await linkRef.current?.stop(false);
      setLinkState('connecting');
      setStatusDetail('');
      const link = new PeerLink({
        baseUrl: prefs.serverUrl,
        session,
        iceServers,
        emit: (event) => {
          if (event.type === 'state') {
            setLinkState(event.state);
            setStatusDetail(event.detail ?? '');
            if (event.state === 'connected') setPhase({ kind: 'in-room', role: session.role });
          } else if (event.type === 'message') {
            setMessages((current) => [...current, event.message]);
          } else if (event.type === 'peers') {
            setPeers(event.peers);
          } else if (event.type === 'peer') {
            // Peer focus change is surfaced in the UI via `peers` and link state.
          } else if (event.type === 'delivered') {
            setMessages((current) =>
              current.map((item) =>
                item.id === event.id && item.direction === 'self' ? { ...item, status: 'delivered' } : item,
              ),
            );
          } else if (event.type === 'log') {
            pushLog(event.message);
          } else if (event.type === 'transfer') {
            const progress: TransferProgress = event.progress;
            pushLog(`${progress.direction === 'self' ? 'Sending' : 'Receiving'} ${progress.name}: ${progress.transferred}/${progress.total}`);
          }
        },
      });
      linkRef.current = link;
      link.start();
    },
    [prefs.serverUrl, pushLog],
  );

  /**
   * Shared room entry: create or join, then hand over to the signaling link.
   * A failure keeps the user on the landing screen *with* an error and the
   * attempt remembered, so nothing is silently discarded.
   */
  const enterRoom = useCallback(
    async (next: RoomAttempt) => {
      if (inFlightRef.current) return;
      if (!prefs.displayName.trim()) {
        setError({ message: 'Enter a display name first.', detail: '' });
        setAttempt(next);
        return;
      }
      inFlightRef.current = true;
      setBusy(true);
      setError(null);
      setAttempt(next);
      setPhase({ kind: 'connecting', role: next.mode === 'create' ? 'host' : 'guest' });
      setMessages([]);
      setPeers([]);
      const name = prefs.displayName.trim();
      try {
        const session =
          next.mode === 'create'
            ? await signaling.createRoom(prefs.serverUrl, name)
            : await signaling.joinRoom(prefs.serverUrl, (next.code ?? '').trim().toUpperCase(), name);
        sessionRef.current = session;
        let iceServers: RTCIceServer[] = [];
        try {
          ({ iceServers } = await signaling.iceServers(prefs.serverUrl));
        } catch (iceError) {
          // Without STUN/TURN the direct link still works on the same LAN, so a
          // failed lookup must not throw the user out of the room they created.
          pushLog(`Could not load ICE servers: ${(iceError as Error).message}`);
        }
        await startLink(session, iceServers);
        void saveRecentSession({ roomCode: session.roomCode, role: session.role, displayName: session.displayName, at: Date.now() });
      } catch (failure) {
        const described = describeRoomFailure(next.mode, failure);
        pushLog(`Could not ${next.mode === 'create' ? 'create the room' : 'join the room'}: ${described.detail}`);
        await linkRef.current?.stop(false);
        linkRef.current = null;
        sessionRef.current = null;
        setLinkState('idle');
        setPhase({ kind: 'home' });
        setError(described);
      } finally {
        inFlightRef.current = false;
        setBusy(false);
      }
    },
    [prefs.displayName, prefs.serverUrl, pushLog, startLink],
  );

  const createRoom = useCallback(async () => {
    await enterRoom({ mode: 'create' });
  }, [enterRoom]);

  const joinRoom = useCallback(
    async (code: string) => {
      await enterRoom({ mode: 'join', code: code.trim().toUpperCase() });
    },
    [enterRoom],
  );

  const retry = useCallback(async () => {
    if (!attempt) return;
    await enterRoom(attempt);
  }, [attempt, enterRoom]);

  const clearError = useCallback(() => setError(null), []);

  const leaveRoom = useCallback(async () => {
    await linkRef.current?.stop(true);
    linkRef.current = null;
    sessionRef.current = null;
    setPeers([]);
    setLinkState('idle');
    setStatusDetail('');
    setError(null);
    setAttempt(null);
    setPhase({ kind: 'home' });
  }, []);

  const sendMessage = useCallback(
    (text: string) => {
      const link = linkRef.current;
      if (!link || !sessionRef.current) return false;
      const message = link.send(text, sessionRef.current.displayName);
      if (!message) return false;
      setMessages((current) => {
        const next = [...current, message];
        persist(sessionRef.current!.roomCode, next);
        return next;
      });
      return true;
    },
    [persist],
  );

  const updatePrefs = useCallback((next: Partial<typeof prefs>) => {
    setPrefs((current) => ({ ...current, ...next }));
    void (async () => {
      const { savePrefs } = await import('@/lib/protocol/storage');
      await savePrefs({ ...prefs, ...next });
    })();
  }, [prefs]);

  const sendFile = useCallback(
    async (bytes: Uint8Array, meta: { name: string; mimeType: string; kind: AttachmentKind; localUri?: string }) => {
      const link = linkRef.current;
      if (!link || !sessionRef.current) return;
      const message = await link.sendFile(bytes, meta, sessionRef.current.displayName);
      if (!message) return;
      setMessages((current) => {
        const next = [...current, message];
        persist(sessionRef.current!.roomCode, next);
        return next;
      });
    },
    [persist],
  );

  const sendVoice = useCallback(
    async (bytes: Uint8Array, mimeType: string, durationMs: number, localUri?: string) => {
      const link = linkRef.current;
      if (!link || !sessionRef.current) return;
      const message = await link.sendVoice(bytes, mimeType, durationMs, sessionRef.current.displayName, localUri);
      if (!message) return;
      setMessages((current) => {
        const next = [...current, message];
        persist(sessionRef.current!.roomCode, next);
        return next;
      });
    },
    [persist],
  );

  const roomCode = sessionRef.current?.roomCode ?? '';
  const role = sessionRef.current?.role ?? null;

  return {
    phase,
    linkState,
    statusDetail,
    messages,
    peers,
    logs,
    prefs,
    busy,
    roomCode,
    role,
    error,
    attempt,
    createRoom,
    joinRoom,
    retry,
    clearError,
    leaveRoom,
    sendMessage,
    sendFile,
    sendVoice,
    pushLog,
    updatePrefs,
    setMessages,
  };
}
