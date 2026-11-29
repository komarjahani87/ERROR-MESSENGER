import {
  MAX_FILE_BYTES,
  MAX_TEXT_LENGTH,
  MAX_VOICE_BYTES,
  POLL_MS,
  VOICE_BUFFER_LIMIT,
  VOICE_CHUNK_BYTES,
  describeError,
  signaling,
} from './signaling';
import { base64ToBytes, bytesToBase64 } from './codec';
import type { SyncPayload } from './signaling';
import type {
  AttachmentKind,
  ChatMessage,
  LinkState,
  RoomPeer,
  SessionCredentials,
  TransferProgress,
} from './types';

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

// Same bounds the desktop client enforces, so a hostile or buggy peer cannot
// grow our buffers past one maximum-size transfer.
const MAX_VOICE_CHUNKS = Math.ceil(MAX_VOICE_BYTES / VOICE_CHUNK_BYTES);
const MAX_FILE_CHUNKS = Math.ceil(MAX_FILE_BYTES / VOICE_CHUNK_BYTES);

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
 * Direct WebRTC links between this device and every remote peer in the room.
 *
 * Protocol-compatible with the desktop client (app/frontend/src/lib/messenger/link.ts):
 * the host keeps one connection per guest, guests keep one to the host, and all
 * payloads travel as JSON frames over the DataChannel.
 */
export class PeerLink {
  private baseUrl: string;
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

  constructor(params: {
    baseUrl: string;
    session: SessionCredentials;
    iceServers: RTCIceServer[];
    emit: (event: LinkEvent) => void;
  }) {
    this.baseUrl = params.baseUrl;
    this.session = params.session;
    this.iceServers = params.iceServers;
    this.emit = params.emit;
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
        await signaling.leaveRoom(this.baseUrl, {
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

  /** Stream a voice note to every connected peer in bounded base64 chunks. */
  async sendVoice(
    bytes: Uint8Array,
    mimeType: string,
    durationMs: number,
    author: string,
    localUri?: string,
  ): Promise<ChatMessage | null> {
    if (!mimeType || bytes.length === 0) return null;
    if (bytes.length > MAX_VOICE_BYTES) {
      this.log('error', 'Voice note too large to send (12 MB limit).');
      return null;
    }
    if (!this.hasOpenChannel()) {
      this.log('warn', 'Voice note not sent: the direct link is not open.');
      return null;
    }

    const chunks: string[] = [];
    for (let offset = 0; offset < bytes.length; offset += VOICE_CHUNK_BYTES) {
      chunks.push(bytesToBase64(bytes.subarray(offset, Math.min(offset + VOICE_CHUNK_BYTES, bytes.length))));
    }

    const message: ChatMessage = {
      id: this.newId(),
      author,
      direction: 'self',
      text: 'Voice message',
      at: Date.now(),
      status: 'sent',
      voice: { mimeType, durationMs, localUri },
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
      if (!(await this.waitForBuffer())) return null;
      if (!this.broadcast({ t: 'voice-chunk', id: message.id, seq: index, data: chunks[index] })) {
        return null;
      }
    }

    if (!this.broadcast({ t: 'voice-end', id: message.id, seq: chunks.length })) return null;
    return message;
  }

  /** Stream a file (image, video or document) with progress events. */
  async sendFile(
    bytes: Uint8Array,
    meta: { name: string; mimeType: string; kind: AttachmentKind; localUri?: string },
    author: string,
  ): Promise<ChatMessage | null> {
    if (bytes.length === 0) return null;
    if (bytes.length > MAX_FILE_BYTES) {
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
      text: meta.name,
      at: Date.now(),
      status: 'sent',
      file: {
        kind: meta.kind,
        name: meta.name,
        mimeType: meta.mimeType || 'application/octet-stream',
        sizeBytes: bytes.length,
        localUri: meta.localUri,
      },
    };

    const fileMeta = message.file as { name: string; mimeType: string };
    const okStart = this.broadcast({
      t: 'file-start',
      id: message.id,
      name: fileMeta.name,
      mime: fileMeta.mimeType,
      size: bytes.length,
      kind: meta.kind,
      author,
      at: message.at,
    });
    if (!okStart) return null;

    const total = bytes.length;
    for (let offset = 0, seq = 0; offset < total; offset += VOICE_CHUNK_BYTES, seq += 1) {
      if (this.cancelledTransfers.has(message.id)) {
        this.broadcast({ t: 'file-end', id: message.id, seq });
        this.cancelledTransfers.delete(message.id);
        return null;
      }
      const data = bytesToBase64(bytes.subarray(offset, Math.min(offset + VOICE_CHUNK_BYTES, total)));
      if (!(await this.waitForBuffer())) return null;
      if (!this.broadcast({ t: 'file-chunk', id: message.id, seq, data })) return null;
      this.emit({
        type: 'transfer',
        progress: {
          id: message.id,
          name: fileMeta.name,
          kind: meta.kind,
          direction: 'self',
          transferred: Math.min(offset + VOICE_CHUNK_BYTES, total),
          total,
        },
      });
    }

    if (!this.broadcast({ t: 'file-end', id: message.id })) return null;
    return message;
  }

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

  /** Send a delivery receipt back along the channel the frame arrived on. */
  private ack(id: string, peerId: string): void {
    const channel = this.connections.get(peerId)?.channel;
    if (!channel || channel.readyState !== 'open') return;
    try {
      channel.send(JSON.stringify({ t: 'ack', id } satisfies WireMessage));
    } catch {
      // Delivery receipts are best-effort.
    }
  }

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
      const data: SyncPayload = await signaling.sync(this.baseUrl, {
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
      });
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'disconnected') {
        link.interruptedSince = Date.now();
      }
      if (pc.connectionState === 'failed') {
        this.log('warn', 'A direct link failed. It will be re-offered.');
        this.teardown(remotePeerId);
        if (this.session.role === 'host') void this.initiateAll(true);
      }
    };

    pc.ondatachannel = (event) => {
      this.bindChannel(remotePeerId, event.channel);
    };

    if (initiator) {
      // The host binds its own outbound channel in initiateAll.
    }
    return pc;
  }

  private bindChannel(remotePeerId: string, channel: RTCDataChannel): void {
    const link = this.connections.get(remotePeerId);
    if (!link) return;
    link.channel = channel;

    channel.onopen = () => {
      this.log('info', 'Direct link open.');
      this.setState('connected');
      try {
        channel.send(JSON.stringify({ t: 'hello', author: this.session.displayName } satisfies WireMessage));
      } catch (error) {
        this.log('warn', `Hello failed: ${(error as Error).message}`);
      }
      this.emit({ type: 'peer', peer: this.remotePeer });
    };

    channel.onmessage = (event) => {
      this.handlePayload(remotePeerId, typeof event.data === 'string' ? event.data : '');
    };

    channel.onerror = () => {
      this.log('error', 'DataChannel error.');
      this.setState('failed', 'A direct link reported an error.');
    };

    channel.onclose = () => {
      this.log('warn', 'Direct link closed.');
      if (this.stopped) return;
      // Only surface a failure when no other peer link is still open; in a room
      // with several guests one closed channel must not mark the room failed.
      if (this.state === 'connected' && !this.hasOpenChannel()) {
        this.setState('failed', 'The direct link closed.');
      }
    };
  }

  private handlePayload(fromPeerId: string, raw: string): void {
    let parsed: WireMessage;
    try {
      parsed = JSON.parse(raw) as WireMessage;
    } catch {
      this.log('warn', 'Ignored a malformed peer payload.');
      return;
    }

    const author =
      parsed.author || this.peers.find((peer) => peer.peerId === fromPeerId)?.displayName || 'Peer';

    if (parsed.t === 'msg' && parsed.id && parsed.text) {
      const message: ChatMessage = {
        id: parsed.id,
        author,
        direction: 'remote',
        text: parsed.text.slice(0, MAX_TEXT_LENGTH),
        at: parsed.at ?? Date.now(),
        status: 'delivered',
      };
      this.emit({ type: 'message', message });
      this.ack(parsed.id, fromPeerId);
      return;
    }

    if (parsed.t === 'voice-start' && parsed.id) {
      this.incomingVoices.set(parsed.id, {
        mimeType: parsed.mime ?? 'audio/webm',
        durationMs: parsed.dur ?? 0,
        at: parsed.at ?? Date.now(),
        author,
        parts: [],
        received: 0,
      });
      return;
    }

    if (parsed.t === 'voice-chunk' && parsed.id && typeof parsed.data === 'string') {
      const incoming = this.incomingVoices.get(parsed.id);
      if (!incoming) return;
      // Bound the buffer: a peer must not be able to grow memory without limit.
      if (incoming.parts.length >= MAX_VOICE_CHUNKS || incoming.received + parsed.data.length > MAX_VOICE_BYTES) {
        this.incomingVoices.delete(parsed.id);
        this.log('warn', 'Dropped an oversized incoming voice note.');
        return;
      }
      try {
        const bytes = base64ToBytes(parsed.data);
        incoming.parts.push(bytes);
        incoming.received += bytes.length;
      } catch {
        this.log('warn', 'Voice chunk ignored (bad data).');
      }
      return;
    }

    if (parsed.t === 'voice-end' && parsed.id) {
      const incoming = this.incomingVoices.get(parsed.id);
      if (!incoming) return;
      this.incomingVoices.delete(parsed.id);
      const total = incoming.parts.reduce((sum, part) => sum + part.length, 0);
      if (total > MAX_VOICE_BYTES) {
        this.log('error', 'Voice note rejected (12 MB limit).');
        return;
      }
      const merged = new Uint8Array(total);
      let cursor = 0;
      for (const part of incoming.parts) {
        merged.set(part, cursor);
        cursor += part.length;
      }
      const message: ChatMessage = {
        id: parsed.id,
        author: incoming.author,
        direction: 'remote',
        text: 'Voice message',
        at: incoming.at,
        status: 'delivered',
        voice: {
          mimeType: incoming.mimeType,
          durationMs: incoming.durationMs,
        },
      };
      this.emit({ type: 'message', message: { ...message, voice: { ...message.voice!, audioBytes: merged } } });
      // Windows marks a transfer delivered only on receiving this receipt.
      this.ack(parsed.id, fromPeerId);
      return;
    }

    if (parsed.t === 'file-start' && parsed.id) {
      this.incomingFiles.set(parsed.id, {
        name: typeof parsed.name === 'string' ? parsed.name : 'file',
        mimeType: parsed.mime ?? 'application/octet-stream',
        sizeBytes: parsed.size ?? 0,
        kind: parsed.kind === 'image' || parsed.kind === 'video' ? parsed.kind : 'file',
        at: parsed.at ?? Date.now(),
        author,
        parts: [],
        received: 0,
      });
      return;
    }

    if (parsed.t === 'file-chunk' && parsed.id && typeof parsed.data === 'string') {
      const incoming = this.incomingFiles.get(parsed.id);
      if (!incoming) return;
      // Bound the buffer: drop the transfer rather than grow memory without limit.
      if (
        incoming.parts.length >= MAX_FILE_CHUNKS ||
        incoming.received + parsed.data.length > MAX_FILE_BYTES
      ) {
        this.incomingFiles.delete(parsed.id);
        this.log('error', 'File rejected (64 MB limit).');
        return;
      }
      try {
        const bytes = base64ToBytes(parsed.data);
        incoming.parts.push(bytes);
        incoming.received += bytes.length;
        this.emit({
          type: 'transfer',
          progress: {
            id: parsed.id,
            name: incoming.name,
            kind: incoming.kind,
            direction: 'remote',
            transferred: incoming.received,
            total: incoming.sizeBytes,
          },
        });
      } catch {
        this.log('warn', 'File chunk ignored (bad data).');
      }
      return;
    }

    if (parsed.t === 'file-end' && parsed.id) {
      const incoming = this.incomingFiles.get(parsed.id);
      if (!incoming) return;
      this.incomingFiles.delete(parsed.id);
      const total = incoming.parts.reduce((sum, part) => sum + part.length, 0);
      if (total > MAX_FILE_BYTES) {
        this.log('error', 'File rejected (64 MB limit).');
        return;
      }
      const merged = new Uint8Array(total);
      let cursor = 0;
      for (const part of incoming.parts) {
        merged.set(part, cursor);
        cursor += part.length;
      }
      const message: ChatMessage = {
        id: parsed.id,
        author: incoming.author,
        direction: 'remote',
        text: incoming.name,
        at: incoming.at,
        status: 'delivered',
        file: {
          kind: incoming.kind,
          name: incoming.name,
          mimeType: incoming.mimeType,
          sizeBytes: total,
        },
      };
      this.emit({ type: 'message', message: { ...message, file: { ...message.file!, fileBytes: merged } } });
      // Windows marks a file delivered only when this receipt arrives.
      this.ack(parsed.id, fromPeerId);
      return;
    }

    if (parsed.t === 'ack' && parsed.id) {
      this.emit({ type: 'delivered', id: parsed.id });
      return;
    }

    if (parsed.t === 'hello' && parsed.author) {
      this.log('info', `${parsed.author} is linked directly.`);
      return;
    }
  }

  private async sendSignal(targetPeerId: string, kind: string, body: unknown): Promise<void> {
    try {
      await signaling.sendSignal(this.baseUrl, {
        code: this.session.roomCode,
        peer_id: this.session.peerId,
        token: this.session.token,
        target_peer_id: targetPeerId,
        kind,
        payload: JSON.stringify(body),
      });
    } catch (error) {
      this.log('error', `Signal "${kind}" failed: ${describeError(error).message}`);
    }
  }

  private async handleSignal(from: string, kind: string, payload: string): Promise<void> {
    if (kind === 'renegotiate') {
      if (this.session.role !== 'host') return;
      // Drop the stale channel first; otherwise initiateAll() skips this peer
      // because the old connection is still registered.
      this.teardown(from);
      await this.initiateAll(true);
      return;
    }

    if (kind === 'offer') {
      // Only guests answer offers — accepting one as host would create a second
      // peer connection for the same peer and both sides would stall.
      if (this.session.role !== 'guest') return;
      const offer = JSON.parse(payload) as WireSdp;
      const existing = this.connections.get(from);
      let pc = existing?.pc;
      if (!pc) {
        pc = this.createConnection(from, false);
        this.setState('connecting', 'Linking directly to your peer.');
      }
      await pc.setRemoteDescription({ type: 'offer', sdp: offer.sdp });
      await this.flushCandidates(from);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await this.sendSdp(from, 'answer', pc.localDescription as RTCSessionDescription);
      return;
    }

    if (kind === 'answer') {
      const link = this.connections.get(from);
      if (!link || link.pc.signalingState !== 'have-local-offer') {
        this.log('warn', 'Ignored an unexpected answer.');
        return;
      }
      const answer = JSON.parse(payload) as WireSdp;
      await link.pc.setRemoteDescription({ type: 'answer', sdp: answer.sdp });
      await this.flushCandidates(from);
      return;
    }

    const candidate = JSON.parse(payload) as WireCandidate;
    const link = this.connections.get(from);
    const init: RTCIceCandidateInit = {
      candidate: candidate.candidate,
      sdpMid: candidate.sdpMid,
      sdpMLineIndex: candidate.sdpMLineIndex,
    };
    if (!link || !link.pc.remoteDescription) {
      if (link) link.pendingCandidates.push(init);
      return;
    }
    try {
      await link.pc.addIceCandidate(init);
    } catch (error) {
      this.log('warn', `ICE candidate rejected: ${(error as Error).message}`);
    }
  }

  private async flushCandidates(from: string): Promise<void> {
    const link = this.connections.get(from);
    if (!link) return;
    const queue = link.pendingCandidates.splice(0, link.pendingCandidates.length);
    for (const candidate of queue) {
      try {
        await link.pc.addIceCandidate(candidate);
      } catch (error) {
        this.log('warn', `Queued ICE candidate rejected: ${(error as Error).message}`);
      }
    }
  }

  private async sendSdp(targetPeerId: string, kind: 'offer' | 'answer', description: RTCSessionDescription): Promise<void> {
    const wire: WireSdp = { type: description.type === 'offer' ? 'offer' : 'answer', sdp: description.sdp };
    await this.sendSignal(targetPeerId, kind, wire);
  }

  private teardown(remotePeerId: string): void {
    const link = this.connections.get(remotePeerId);
    if (!link) return;
    this.connections.delete(remotePeerId);
    try {
      link.pc.onicecandidate = null;
      link.pc.onconnectionstatechange = null;
      link.pc.ondatachannel = null;
      link.pc.close();
    } catch {
      // Closing a half-open connection can throw; state is already reset.
    }
  }

  private teardownAll(): void {
    for (const peerId of [...this.connections.keys()]) {
      this.teardown(peerId);
    }
  }
}
