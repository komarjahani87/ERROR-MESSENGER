import type { RoomPeer, SessionCredentials } from './types';

/** Must match the desktop client exactly. */
export const POLL_MS = 2000;
export const MAX_TEXT_LENGTH = 4000;
export const MAX_VOICE_BYTES = 12 * 1024 * 1024;
export const MAX_FILE_BYTES = 64 * 1024 * 1024;
export const VOICE_CHUNK_BYTES = 16 * 1024;
export const VOICE_BUFFER_LIMIT = 1024 * 1024;

export type SignalKind = 'offer' | 'answer' | 'candidate' | 'renegotiate';

export interface SignalItem {
  id: number;
  from: string;
  kind: SignalKind;
  payload: string;
}

export interface SyncPayload {
  serverTimeMs: number;
  self: RoomPeer;
  peers: RoomPeer[];
  signals: SignalItem[];
}

export interface SignalingFailure extends Error {
  status: number;
}

export function signalingFailure(message: string, status: number): SignalingFailure {
  const error = new Error(message) as SignalingFailure;
  error.name = 'SignalingFailure';
  error.status = status;
  return error;
}

export function describeError(error: unknown): SignalingFailure {
  const candidate = error as {
    status?: number;
    message?: string;
  };
  return signalingFailure(candidate?.message || 'The signaling service is unreachable.', candidate?.status ?? 0);
}

/**
 * Signaling client for the shared FastAPI backend. Field names, endpoints and
 * bearer-token handling match the desktop client in
 * app/frontend/src/lib/messenger/signaling.ts exactly.
 */
export const signaling = {
  async createRoom(baseUrl: string, displayName: string): Promise<SessionCredentials> {
    const data = await post<SessionCredentials>(baseUrl, 'create_room', { display_name: displayName });
    return data;
  },
  async joinRoom(baseUrl: string, code: string, displayName: string): Promise<SessionCredentials> {
    return post<SessionCredentials>(baseUrl, 'join_room', { code, display_name: displayName });
  },
  sync(baseUrl: string, payload: { code: string; peer_id: string; token: string; since_signal_id: number }) {
    return post<SyncPayload>(baseUrl, 'sync', payload);
  },
  sendSignal(baseUrl: string, payload: {
    code: string;
    peer_id: string;
    token: string;
    target_peer_id: string;
    kind: string;
    payload: string;
  }) {
    return post<{ ok: boolean; id: number }>(baseUrl, 'send_signal', payload);
  },
  leaveRoom(baseUrl: string, payload: { code: string; peer_id: string; token: string }) {
    return post<{ ok: boolean }>(baseUrl, 'leave_room', payload);
  },
  async iceServers(baseUrl: string): Promise<{ iceServers: RTCIceServer[] }> {
    try {
      const data = await get<{ iceServers: RTCIceServer[] }>(baseUrl, 'ice_servers');
      if (!Array.isArray(data?.iceServers) || data.iceServers.length === 0) throw new Error('empty');
      return data;
    } catch {
      return {
        iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:global.stun.twilio.com:3478'] }],
      };
    }
  },
};

async function post<T>(baseUrl: string, path: string, data: Record<string, unknown>): Promise<T> {
  const response = await fetch(`${baseUrl}/api/v1/signaling/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handle<T>(response);
}

async function get<T>(baseUrl: string, path: string): Promise<T> {
  const response = await fetch(`${baseUrl}/api/v1/signaling/${path}`, { method: 'GET' });
  return handle<T>(response);
}

async function handle<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let detail = '';
    try {
      const body = (await response.json()) as { detail?: string };
      detail = typeof body.detail === 'string' ? body.detail : '';
    } catch {
      detail = '';
    }
    throw signalingFailure(detail || `The signaling service is unreachable.`, response.status);
  }
  return (await response.json()) as T;
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

export function formatRoomCode(raw: string): string {
  const code = normalizeRoomCode(raw);
  return code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

export function isValidRoomCode(raw: string): boolean {
  return /^[A-Z0-9]{8}$/.test(normalizeRoomCode(raw));
}
