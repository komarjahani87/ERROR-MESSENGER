export type PeerRole = 'host' | 'guest';

export interface RoomPeer {
  peerId: string;
  displayName: string;
  role: PeerRole;
  lastSeenMs: number;
}

export interface SessionCredentials {
  roomCode: string;
  peerId: string;
  token: string;
  role: PeerRole;
  displayName: string;
}

export type LinkState = 'idle' | 'connecting' | 'connected' | 'failed' | 'closed';
export type DeliveryStatus = 'sending' | 'sent' | 'delivered' | 'failed';
export type AttachmentKind = 'image' | 'video' | 'file';

export interface VoiceAttachment {
  mimeType: string;
  durationMs: number;
  localUri?: string;
  /** Decoded audio bytes for received notes (never persisted). */
  audioBytes?: Uint8Array;
}

export interface FileAttachment {
  kind: AttachmentKind;
  name: string;
  mimeType: string;
  sizeBytes: number;
  localUri?: string;
  /** Decoded bytes for received transfers (never persisted). */
  fileBytes?: Uint8Array;
}

export interface ChatMessage {
  id: string;
  author: string;
  direction: 'self' | 'remote';
  text: string;
  at: number;
  status: DeliveryStatus;
  voice?: VoiceAttachment;
  file?: FileAttachment;
}

export interface TransferProgress {
  id: string;
  name: string;
  kind: AttachmentKind;
  direction: 'self' | 'remote';
  transferred: number;
  total: number;
}

export interface IceConfig {
  iceServers: RTCIceServer[];
}

export interface SavedSession {
  roomCode: string;
  role: PeerRole;
  displayName: string;
  at: number;
}

export interface Preferences {
  displayName: string;
  serverUrl: string;
}
