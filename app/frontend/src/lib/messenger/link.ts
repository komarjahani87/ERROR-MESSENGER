import type {
  AttachmentKind,
  ChatMessage,
  FilePayload,
  LinkState,
  RoomPeer,
  SessionCredentials,
  TransferProgress,
} from './types';
import { signaling, type SyncPayload } from './signaling';
import {
  MAX_VOICE_BYTES,
  VOICE_BUFFER_LIMIT,
  VOICE_CHUNK_BYTES,
  base64ToBytes,
  blobToBase64Chunks,
} from './voice';

const POLL_MS = 2000;
export const MAX_TEXT_LENGTH = 4000;
/** Upper bound on chunks accepted for a single incoming voice note. */
const MAX_VOICE_CHUNKS = Math.ceil(MAX_VOICE_BYTES / VOICE_CHUNK_BYTES);
/** Upper bound for a single shared file. */
export const MAX_FILE_BYTES = 64 * 1024 * 1024;
/** Chunks buffered per incoming file before the transfer is dropped. */
const MAX_FILE_CHUNKS = Math.ceil(MAX_FILE_BYTES / VOICE_CHUNK_BYTES);

export type LinkEvent =
  | { type: 'state'; state: LinkState; detail?: string }
  | { type: 'message'; message: ChatMessage }
  | { type: 'delivered'; id: string }
  | { type: 'peers'; peers: RoomPeer[] }
  | { type: 'peer'; peer: RoomPeer | null }
  | { type: 'transfer'; progress: TransferProgress }
  | { type: 'log'; level: 'info' | 'warn' | 'error'; message: string };

interface WireMessage {
  t:
    | 'msg'
    | 'ack'
    | 'hello'
    | 'voice-start'
    | 'voice-chunk'
    | 'voice-end'
    | 'file-start'
    | 'file-chunk'
    | 'file-end';
  id?: string;
  text?: string;
  at?: number;
  author?: string;
  mime?: string;
  dur?: number;
  seq?: number;
  data?: string;
  name?: string;
  size?: number;
  kind?: AttachmentKind;
}

interface IncomingVoice {
  mimeType: string;
  durationMs: number;
  at: number;
  author: string;
  parts: Uint8Array[];
  received: number;
}

interface IncomingFile {
  name: string;
  mimeType: string;
  sizeBytes: number;
  kind: AttachmentKind;
  at: number;
  author: string;
  parts: Uint8Array[];
  received: number;
}

/** One direct link to a single remote peer: its connection and DataChannel. */
interface PeerConnection {
  pc: RTCPeerConnection;
  channel: RTCDataChannel | null;
  pendingCandidates: RTCIceCandidateInit[];
  interruptedSince: number;
}

interface WireCandidate {
  candidate: string;
  sdpMid: string | null;
  sdpMLineIndex: number | null;
  usernameFragment?: string | null;
}

interface WireSdp {
  type: 'offer' | 'answer';
  sdp: string;
}

/**
 * Direct WebRTC links between this browser and every remote peer in the room.
 *
 * The signaling service only carries SDP and ICE metadata. Once a DataChannel
 * opens, chat messages, voice notes and file transfers travel peer to peer.
 * The host keeps one connection per guest; each guest keeps one to the host.
 */
export class PeerLink {
  private session: SessionCredentials;
  private iceServers: RTCIceServer[];
  private emit: (event: LinkEvent) => void;

  private timer: ReturnType<typeof setInterval> | null = null;
  private cursor = 0;
  private connections = new Map<string, PeerConnection>();
  private busy = false;
  private stopped = false;
  private state: LinkState = 'idle';
  private peers: RoomPeer[] = [];
  private lastPeerListKey = '';
  private lastOfferAt = 0;
  private incomingVoices = new Map<string, IncomingVoice>();
  private incomingFiles = new Map<string, IncomingFile>();
  private cancelledTransfers = new Set<string>();

  constructor(
    session: SessionCredentials,
    iceServers: RTCIceServer[],
    emit: (event: LinkEvent) => void,
  ) {
    this.session = session;
    this.iceServers = iceServers;
    this.emit = emit;
  }

  start(): void {
    if (this.timer) return;
    this.stopped = false;
    this.log('info', `Signaling started for room ${this.session.roomCode}.`);
    void this.poll();
    this.timer = setInterval(() => void this.poll(), POLL_MS);
  }

  async stop(leave = true): Promise<void> {
    this.stopped = true;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.teardownAll();
    if (leave) {
      try {
        await signaling.leaveRoom({
          code: this.session.roomCode,
          peer_id: this.session.peerId,
          token: this.session.token,
        });
        this.log('info', 'Left the room.');
      } catch {
        this.log('warn', 'Could not notify the room that you left.');
      }
    }
  }

  get remoteName(): string {
    return this.remotePeer?.displayName ?? 'Peer';
  }

  get remotePeer(): RoomPeer | null {
    for (const peerId of this.connections.keys()) {
      const peer = this.peers.find((item) => item.peerId === peerId);
      if (peer) return peer;
    }
    return null;
  }

  get connectedPeerCount(): number {
    let count = 0;
    for (const link of this.connections.values()) {
      if (link.channel?.readyState === 'open') count += 1;
    }
    return count;
  }

  send(text: string, author: string): ChatMessage | null {
    const clean = text.trim().slice(0, MAX_TEXT_LENGTH);
    if (!clean) return null;
    if (!this.hasOpenChannel()) {
      this.log('warn', 'Message not sent: the direct link is not open.');
      return null;
    }
    const message: ChatMessage = {
      id: this.newId(),
      author,
      direction: 'self',
      text: clean,
      at: Date.now(),
      status: 'sent',
    };
    this.broadcast({ t: 'msg', id: message.id, text: clean, at: message.at, author });
    return message;
  }

  /**
   * Stream a voice note to every connected peer in bounded chunks. Each chunk
   * is sent as its own DataChannel message, so no single frame approaches the
   * message-size guard.
   */
  async sendVoice(
    audio: Blob,
    mimeType: string,
    durationMs: number,
    author: string,
  ): Promise<ChatMessage | null> {
    if (!mimeType || audio.size === 0) return null;
    if (audio.size > MAX_VOICE_BYTES) {
      this.log('error', 'Voice note too large to send (12 MB limit).');
      return null;
    }
    const channel = this.anyOpenChannel();
    if (!channel) {
      this.log('warn', 'Voice note not sent: the direct link is not open.');
      return null;
    }

    const chunks = await blobToBase64Chunks(audio);
    const message: ChatMessage = {
      id: this.newId(),
      author,
      direction: 'self',
      text: 'Voice message',
      at: Date.now(),
      status: 'sent',
      voice: {
        mimeType,
        durationMs,
        audioUrl: URL.createObjectURL(audio),
      },
    };

    const okStart = this.broadcast({
      t: 'voice-start',
      id: message.id,
      mime: mimeType,
      dur: durationMs,
      author,
      at: message.at,
    });
    if (!okStart) return null;

    for (let index = 0; index < chunks.length; index += 1) {
      // Keep only a small window of data buffered in the channel at once.
      if (!(await this.waitForBuffer())) return null;
      if (!this.broadcast({ t: 'voice-chunk', id: message.id, seq: index, data: chunks[index] })) {
        return null;
      }
    }

    if (!this.broadcast({ t: 'voice-end', id: message.id, seq: chunks.length })) return null;
    return message;
  }

  /**
   * Stream a file (image, video or document) to every connected peer in
   * bounded chunks with progress events. Files are read slice by slice, so
   * the whole file never sits in memory at once.
   */
  async sendFile(
    file: File,
    kind: AttachmentKind,
    author: string,
  ): Promise<ChatMessage | null> {
    if (file.size === 0) return null;
    if (file.size > MAX_FILE_BYTES) {
      this.log('error', 'File too large to send (64 MB limit).');
      return null;
    }
    if (!this.hasOpenChannel()) {
      this.log('warn', 'File not sent: the direct link is not open.');
      return null;
    }

    const message: ChatMessage = {
      id: this.newId(),
      author,
      direction: 'self',
      text: file.name,
      at: Date.now(),
      status: 'sent',
      file: {
        kind,
        name: sanitizeFileName(file.name),
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        objectUrl: URL.createObjectURL(file),
      },
    };

    const okStart = this.broadcast({
      t: 'file-start',
      id: message.id,
      name: message.file.name,
      mime: message.file.mimeType,
      size: file.size,
      kind,
      author,
      at: message.at,
    });
    if (!okStart) return null;

    const chunkSize = VOICE_CHUNK_BYTES;
    for (let offset = 0, seq = 0; offset < file.size; offset += chunkSize, seq += 1) {
      if (this.cancelledTransfers.has(message.id)) {
        this.broadcast({ t: 'file-end', id: message.id, seq });
        this.cancelledTransfers.delete(message.id);
        return null;
      }
      const slice = file.slice(offset, Math.min(offset + chunkSize, file.size));
      const bytes = new Uint8Array(await slice.arrayBuffer());
      let binary = '';
      const step = 0x8000;
      for (let index = 0; index < bytes.length; index += step) {
        binary += String.fromCharCode(...bytes.subarray(index, index + step));
      }
      const data = btoa(binary);

      if (!(await this.waitForBuffer())) return null;
      if (!this.broadcast({ t: 'file-chunk', id: message.id, seq, data })) return null;
      this.emit({
        type: 'transfer',
        progress: {
          id: message.id,
          name: message.file.name,
          kind,
          direction: 'self',
          transferred: Math.min(offset + chunkSize, file.size),
          total: file.size,
        },
      });
    }

    if (!this.broadcast({ t: 'file-end', id: message.id })) return null;
    return message;
  }

  /** Abort an outgoing or incoming transfer and free its buffers. */
  cancelTransfer(id: string): void {
    this.cancelledTransfers.add(id);
    this.incomingFiles.delete(id);
  }

  retry(): void {
    this.log('info', 'Reconnecting the direct link.');
    this.teardownAll();
    this.setState('connecting');
    this.lastOfferAt = 0;
    if (this.session.role === 'host') {
      void this.initiateAll(true);
      return;
    }
    // Guests cannot create an offer alone; ask the host to renegotiate.
    const host = this.peers.find((peer) => peer.role === 'host');
    if (host) void this.sendSignal(host.peerId, 'renegotiate', { reason: 'guest-retry' });
  }

  private hasOpenChannel(): boolean {
    return this.anyOpenChannel() !== null;
  }

  private anyOpenChannel(): RTCDataChannel | null {
    for (const link of this.connections.values()) {
      if (link.channel?.readyState === 'open') return link.channel;
    }
    return null;
  }

  /** True if at least one peer received the payload. */
  private broadcast(payload: WireMessage): boolean {
    let delivered = false;
    const raw = JSON.stringify(payload);
    for (const link of this.connections.values()) {
      const channel = link.channel;
      if (!channel || channel.readyState !== 'open') continue;
      try {
        channel.send(raw);
        delivered = true;
      } catch (error) {
        this.log('error', `Send failed: ${(error as Error).message}`);
      }
    }
    if (!delivered) this.log('warn', 'Message not sent: the direct link is not open.');
    return delivered;
  }

  /** Await backpressure relief on every open channel before sending more. */
  private async waitForBuffer(): Promise<boolean> {
    for (const link of this.connections.values()) {
      const channel = link.channel;
      if (!channel || channel.readyState !== 'open') continue;
      while (channel.bufferedAmount > VOICE_BUFFER_LIMIT) {
        await new Promise((resolve) => setTimeout(resolve, 40));
        if (this.stopped || channel.readyState !== 'open') return false;
      }
    }
    return true;
  }

  private newId(): string {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  private setState(next: LinkState, detail?: string): void {
    if (this.state === next && !detail) return;
    this.state = next;
    this.emit({ type: 'state', state: next, detail });
  }

  private log(level: 'info' | 'warn' | 'error', message: string): void {
    this.emit({ type: 'log', level, message });
  }

  private async poll(): Promise<void> {
    if (this.stopped || this.busy) return;
    this.busy = true;
    try {
      const data: SyncPayload = await signaling.sync({
        code: this.session.roomCode,
        peer_id: this.session.peerId,
        token: this.session.token,
        since_signal_id: this.cursor,
      });

      this.applyPeers(data.peers);

      for (const signal of data.signals) {
        this.cursor = Math.max(this.cursor, signal.id);
        try {
          await this.handleSignal(signal.from, signal.kind, signal.payload);
        } catch (error) {
          this.log('error', `Signal "${signal.kind}" failed: ${(error as Error).message}`);
        }
      }

      if (this.session.role === 'host') {
        await this.initiateAll();
      }
    } catch (error) {
      const status = (error as { status?: number }).status ?? 0;
      if (status === 401 || status === 403) {
        this.setState('closed', 'This session is no longer valid. Rejoin the room.');
        await this.stop(false);
      } else if (status === 404 || status === 410) {
        this.setState('closed', 'The room was closed.');
        await this.stop(false);
      } else {
        this.log('warn', `Presence refresh failed: ${(error as Error).message}`);
        if (this.state === 'connected') this.setState('failed', 'Lost contact with the signaling service.');
      }
    } finally {
      this.busy = false;
    }
  }

  private applyPeers(peers: RoomPeer[]): void {
    this.peers = peers;
    const key = peers.map((peer) => `${peer.peerId}:${peer.displayName}`).join('|');
    if (key !== this.lastPeerListKey) {
      this.lastPeerListKey = key;
      this.emit({ type: 'peers', peers });
    }

    // Drop links to peers that left; guests additionally go idle when the
    // roster loses their host.
    for (const peerId of [...this.connections.keys()]) {
      if (!peers.some((peer) => peer.peerId === peerId)) {
        const name = this.peers.find((peer) => peer.peerId === peerId)?.displayName ?? 'A peer';
        this.teardown(peerId);
        this.log('info', `${name} left the room.`);
        this.emit({ type: 'peer', peer: this.remotePeer });
        if (this.session.role === 'guest') {
          this.setState('idle', 'The host left. Waiting for someone to join.');
        }
      }
    }
  }

  /** The host opens one direct link per guest that has none yet. */
  private async initiateAll(force = false): Promise<void> {
    if (this.stopped || this.session.role !== 'host') return;

    const guests = this.peers.filter((peer) => peer.role === 'guest');
    if (guests.length === 0) {
      if (this.connections.size === 0 && this.state !== 'idle') {
        this.setState('idle', 'Waiting for a peer to join the room.');
      }
      return;
    }

    const moment = Date.now();
    if (!force && moment - this.lastOfferAt < 2500) return;

    for (const guest of guests) {
      const existing = this.connections.get(guest.peerId);
      if (existing?.channel?.readyState === 'open') continue;

      if (existing) {
        const connectionState = existing.pc.connectionState;
        const recoverable =
          connectionState === 'new' ||
          connectionState === 'connecting' ||
          connectionState === 'connected';
        // A `disconnected` link often heals on its own, but if it stays down the
        // host must open a fresh one; otherwise the session is stuck forever.
        const staleInterruption =
          connectionState === 'disconnected' &&
          existing.interruptedSince > 0 &&
          Date.now() - existing.interruptedSince > 7000;
        if (recoverable || (connectionState === 'disconnected' && !staleInterruption)) continue;
        this.log('warn', `Retrying the direct link to ${guest.displayName}.`);
        this.teardown(guest.peerId);
      }

      this.lastOfferAt = Date.now();
      this.emit({ type: 'peer', peer: guest });
      const pc = this.createConnection(guest.peerId, true);
      this.setState('connecting', `Offering a direct link to ${guest.displayName}.`);

      const channel = pc.createDataChannel('chat', { ordered: true });
      this.bindChannel(guest.peerId, channel);

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await this.sendSdp(guest.peerId, 'offer', pc.localDescription as RTCSessionDescription);
      this.log('info', `Offer sent to ${guest.displayName}.`);
    }
  }

  private createConnection(remotePeerId: string, initiator: boolean): RTCPeerConnection {
    this.teardown(remotePeerId);

    const pc = new RTCPeerConnection({
      iceServers: this.iceServers,
      iceCandidatePoolSize: 4,
    });
    const link: PeerConnection = {
      pc,
      channel: null,
      pendingCandidates: [],
      interruptedSince: 0,
    };
    this.connections.set(remotePeerId, link);

    pc.onicecandidate = (event) => {
      if (!event.candidate) return;
      void this.sendSignal(remotePeerId, 'candidate', {
        candidate: event.candidate.candidate,
        sdpMid: event.candidate.sdpMid,
        sdpMLineIndex: event.candidate.sdpMLineIndex,
        usernameFragment: event.candidate.usernameFragment,
      } satisfies WireCandidate);
    };

    pc.onconnectionstatechange = () => {
      const connectionState = pc.connectionState;
      if (connectionState === 'connected') {
        link.interruptedSince = 0;
      } else if (connectionState === 'failed') {
        link.interruptedSince = 0;
        this.log('error', 'A direct link failed. Retrying may help.');
        this.setState('failed', 'A direct link failed.');
      } else if (connectionState === 'disconnected') {
        if (link.interruptedSince === 0) link.interruptedSince = Date.now();
        this.log('warn', 'A direct link is interrupted.');
        this.setState('connecting', 'Link interrupted. Recovering…');
      } else if (connectionState === 'closed') {
        link.interruptedSince = 0;
      }
    };

    pc.ondatachannel = (event) => {
      if (!initiator) this.bindChannel(remotePeerId, event.channel);
    };

    return pc;
  }

  private bindChannel(peerId: string, channel: RTCDataChannel): void {
    const link = this.connections.get(peerId);
    if (!link) return;
    link.channel = channel;
    channel.binaryType = 'arraybuffer';

    channel.onopen = () => {
      this.setState('connected');
      this.log('info', 'DataChannel open — messages now travel peer to peer.');
      try {
        channel.send(JSON.stringify({ t: 'hello', author: this.session.displayName } satisfies WireMessage));
      } catch {
        /* hello is a courtesy message; a closed channel is reported elsewhere */
      }
      const peer = this.peers.find((item) => item.peerId === peerId);
      if (peer) this.emit({ type: 'peer', peer });
    };

    channel.onclose = () => {
      if (this.stopped) return;
      this.log('warn', 'A peer closed the direct link.');
      if (this.connectedPeerCount === 0 && this.state === 'connected') {
        this.setState('idle', 'The peer disconnected.');
      }
    };

    channel.onerror = (event) => {
      const detail = (event as RTCErrorEvent).error?.message ?? 'unknown error';
      this.log('error', `DataChannel error: ${detail}`);
      this.setState('failed', 'A direct link reported an error.');
    };

    channel.onmessage = (event) => this.handleWire(peerId, String(event.data));
  }

  private handleWire(fromPeerId: string, raw: string): void {
    let parsed: WireMessage;
    try {
      parsed = JSON.parse(raw) as WireMessage;
    } catch {
      this.log('warn', 'Ignored a malformed peer payload.');
      return;
    }

    const author = parsed.author || this.peers.find((peer) => peer.peerId === fromPeerId)?.displayName || 'Peer';

    if (parsed.t === 'msg' && parsed.id && parsed.text) {
      const message: ChatMessage = {
        id: parsed.id,
        author,
        direction: 'peer',
        text: parsed.text.slice(0, MAX_TEXT_LENGTH),
        at: Number(parsed.at) || Date.now(),
        status: 'delivered',
      };
      this.emit({ type: 'message', message });
      try {
        this.connections.get(fromPeerId)?.channel?.send(
          JSON.stringify({ t: 'ack', id: parsed.id } satisfies WireMessage),
        );
      } catch {
        /* acknowledgement is best effort */
      }
      return;
    }

    if (parsed.t === 'voice-start' && parsed.id) {
      this.incomingVoices.set(parsed.id, {
        mimeType: typeof parsed.mime === 'string' ? parsed.mime.slice(0, 128) : 'audio/webm',
        durationMs: Number(parsed.dur) || 0,
        at: Number(parsed.at) || Date.now(),
        author,
        parts: [],
        received: 0,
      });
      return;
    }

    if (parsed.t === 'voice-chunk' && parsed.id && typeof parsed.data === 'string') {
      const incoming = this.incomingVoices.get(parsed.id);
      if (!incoming) return;
      if (incoming.parts.length >= MAX_VOICE_CHUNKS) {
        this.incomingVoices.delete(parsed.id);
        this.log('warn', 'Dropped an oversized incoming voice note.');
        return;
      }
      incoming.parts.push(base64ToBytes(parsed.data));
      incoming.received += parsed.data.length;
      if (incoming.received > MAX_VOICE_BYTES) {
        this.incomingVoices.delete(parsed.id);
        this.log('warn', 'Dropped an oversized incoming voice note.');
      }
      return;
    }

    if (parsed.t === 'voice-end' && parsed.id) {
      const incoming = this.incomingVoices.get(parsed.id);
      this.incomingVoices.delete(parsed.id);
      if (!incoming) return;
      try {
        const blob = new Blob(incoming.parts as BlobPart[], { type: incoming.mimeType });
        const message: ChatMessage = {
          id: parsed.id,
          author: incoming.author,
          direction: 'peer',
          text: 'Voice message',
          at: incoming.at,
          status: 'delivered',
          voice: {
            mimeType: incoming.mimeType,
            durationMs: incoming.durationMs,
            audioUrl: URL.createObjectURL(blob),
          },
        };
        this.emit({ type: 'message', message });
        this.ack(parsed.id, fromPeerId);
      } catch {
        this.log('warn', 'Could not rebuild an incoming voice note.');
      }
      return;
    }

    if (parsed.t === 'file-start' && parsed.id) {
      this.incomingFiles.set(parsed.id, {
        name: sanitizeFileName(typeof parsed.name === 'string' ? parsed.name : 'file'),
        mimeType: typeof parsed.mime === 'string' ? parsed.mime.slice(0, 128) : 'application/octet-stream',
        sizeBytes: Number(parsed.size) || 0,
        kind: parsed.kind === 'image' || parsed.kind === 'video' ? parsed.kind : 'file',
        at: Number(parsed.at) || Date.now(),
        author,
        parts: [],
        received: 0,
      });
      return;
    }

    if (parsed.t === 'file-chunk' && parsed.id && typeof parsed.data === 'string') {
      const incoming = this.incomingFiles.get(parsed.id);
      if (!incoming) return;
      if (incoming.parts.length >= MAX_FILE_CHUNKS) {
        this.incomingFiles.delete(parsed.id);
        this.log('warn', 'Dropped an oversized incoming file.');
        return;
      }
      incoming.parts.push(base64ToBytes(parsed.data));
      incoming.received += parsed.data.length;
      this.emit({
        type: 'transfer',
        progress: {
          id: parsed.id,
          name: incoming.name,
          kind: incoming.kind,
          direction: 'peer',
          transferred: incoming.received,
          total: incoming.sizeBytes,
        },
      });
      return;
    }

    if (parsed.t === 'file-end' && parsed.id) {
      const incoming = this.incomingFiles.get(parsed.id);
      this.incomingFiles.delete(parsed.id);
      if (!incoming) return;
      try {
        const blob = new Blob(incoming.parts as BlobPart[], { type: incoming.mimeType });
        const message: ChatMessage = {
          id: parsed.id,
          author: incoming.author,
          direction: 'peer',
          text: incoming.name,
          at: incoming.at,
          status: 'delivered',
          file: {
            kind: incoming.kind,
            name: incoming.name,
            mimeType: incoming.mimeType,
            sizeBytes: blob.size,
            objectUrl: URL.createObjectURL(blob),
          },
        };
        this.emit({ type: 'message', message });
        this.ack(parsed.id, fromPeerId);
      } catch {
        this.log('warn', 'Could not rebuild an incoming file.');
      }
      return;
    }

    if (parsed.t === 'ack' && parsed.id) {
      this.emit({ type: 'delivered', id: parsed.id });
      return;
    }

    if (parsed.t === 'hello' && parsed.author) {
      this.log('info', `${parsed.author} confirmed the direct link.`);
    }
  }

  private ack(id: string, fromPeerId: string): void {
    try {
      this.connections.get(fromPeerId)?.channel?.send(
        JSON.stringify({ t: 'ack', id } satisfies WireMessage),
      );
    } catch {
      /* acknowledgement is best effort */
    }
  }

  private async handleSignal(
    from: string,
    kind: 'offer' | 'answer' | 'candidate' | 'renegotiate',
    payload: string,
  ): Promise<void> {
    if (kind === 'renegotiate') {
      if (this.session.role !== 'host') return;
      this.log('info', 'A guest asked for a new direct link.');
      this.teardown(from);
      this.setState('connecting', 'Reopening the direct link.');
      await this.initiateAll(true);
      return;
    }

    if (kind === 'offer') {
      if (this.session.role !== 'guest') return;
      const offer = JSON.parse(payload) as WireSdp;
      const existing = this.connections.get(from);
      const pc = existing && existing.pc.remoteDescription ? existing.pc : this.createConnection(from, false);
      this.emit({ type: 'peer', peer: this.peers.find((peer) => peer.peerId === from) ?? null });
      this.setState('connecting', 'Answering the host offer.');

      await pc.setRemoteDescription({ type: 'offer', sdp: offer.sdp });
      await this.drainCandidates(from);

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await this.sendSdp(from, 'answer', pc.localDescription as RTCSessionDescription);
      this.log('info', 'Answer sent to the host.');
      return;
    }

    if (kind === 'answer') {
      const link = this.connections.get(from);
      if (!link) return;
      // remoteDescription is still null until THIS call sets it, so gating on it
      // would drop every answer. The host is in have-local-offer after sending
      // its offer — that is the state an answer must match.
      if (link.pc.signalingState !== 'have-local-offer') return;
      const answer = JSON.parse(payload) as WireSdp;
      await link.pc.setRemoteDescription({ type: 'answer', sdp: answer.sdp });
      await this.drainCandidates(from);
      return;
    }

    const candidate = JSON.parse(payload) as WireCandidate;
    const init: RTCIceCandidateInit = {
      candidate: candidate.candidate,
      sdpMid: candidate.sdpMid,
      sdpMLineIndex: candidate.sdpMLineIndex,
      usernameFragment: candidate.usernameFragment ?? undefined,
    };

    const link = this.connections.get(from);
    if (link && link.pc.remoteDescription) {
      try {
        await link.pc.addIceCandidate(init);
      } catch (error) {
        this.log('warn', `ICE candidate rejected: ${(error as Error).message}`);
      }
    } else {
      link?.pendingCandidates.push(init);
    }
  }

  private async drainCandidates(from: string): Promise<void> {
    const link = this.connections.get(from);
    if (!link) return;
    const queue = link.pendingCandidates;
    link.pendingCandidates = [];
    for (const candidate of queue) {
      try {
        await link.pc.addIceCandidate(candidate);
      } catch (error) {
        this.log('warn', `Queued ICE candidate rejected: ${(error as Error).message}`);
      }
    }
  }

  private async sendSdp(
    target: string,
    kind: 'offer' | 'answer',
    description: RTCSessionDescription,
  ): Promise<void> {
    await this.sendSignal(target, kind, { type: kind, sdp: description.sdp } satisfies WireSdp);
  }

  private async sendSignal(target: string, kind: string, body: unknown): Promise<void> {
    try {
      await signaling.sendSignal({
        code: this.session.roomCode,
        peer_id: this.session.peerId,
        token: this.session.token,
        target_peer_id: target,
        kind,
        payload: JSON.stringify(body),
      });
    } catch (error) {
      this.log('error', `Could not deliver "${kind}" metadata: ${(error as Error).message}`);
    }
  }

  private teardown(peerId: string): void {
    const link = this.connections.get(peerId);
    if (!link) return;
    this.connections.delete(peerId);
    try {
      link.channel?.close();
    } catch {
      /* already closed */
    }
    link.channel = null;
    link.pc.onicecandidate = null;
    link.pc.onconnectionstatechange = null;
    link.pc.ondatachannel = null;
    try {
      link.pc.close();
    } catch {
      /* already closed */
    }
  }

  private teardownAll(): void {
    for (const peerId of [...this.connections.keys()]) {
      this.teardown(peerId);
    }
    this.incomingVoices.clear();
    this.incomingFiles.clear();
    this.cancelledTransfers.clear();
  }
}

/** Strip any directory components and risky characters from a shared filename. */
export function sanitizeFileName(name: string): string {
  const base = (name || 'file').split(/[\\/]+/).pop() ?? 'file';
  const cleaned = Array.from(base)
    .filter((ch) => {
      const code = ch.codePointAt(0) ?? 0;
      return !(code < 32 || code === 127) && !'<>:"|?*'.includes(ch);
    })
    .join('');
  return (cleaned || 'file').slice(0, 128);
}
