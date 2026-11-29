import type { SignalingFailure } from '@/lib/protocol/signaling';

export type RoomAttemptMode = 'create' | 'join';

export interface RoomAttempt {
  mode: RoomAttemptMode;
  code?: string;
}

export interface RoomFailure {
  /** Catalog source string, rendered through `t()` so it follows the language. */
  message: string;
  /** Technical text for the details row and logs. Never shown as the headline. */
  detail: string;
}

const UNREACHABLE =
  /network request failed|failed to fetch|fetch failed|networkerror|econnrefused|enotfound|unable to resolve|connection (refused|reset)/i;
const TIMEOUT = /timed? ?out|aborted|etimedout/i;
const CODE_REJECTED =
  /room (code )?(not found|is invalid|has expired)|invalid code|no such room|unknown room/i;

/**
 * Map a failed room request onto a user-facing message.
 *
 * Pure on purpose: the Android regression (a failed request used to bounce the
 * user silently back to the home screen) is pinned against this function.
 */
export function describeRoomFailure(mode: RoomAttemptMode, error: unknown): RoomFailure {
  const failure = error as Partial<SignalingFailure> | undefined;
  const status = typeof failure?.status === 'number' ? failure.status : undefined;
  const raw = error instanceof Error ? error.message : String(error ?? '');
  const detail = raw.trim() || 'Unknown error';

  if (mode === 'join' && (status === 400 || status === 404 || status === 410 || CODE_REJECTED.test(raw))) {
    return { message: 'The room code was rejected. Check it and try again.', detail };
  }
  if (status !== undefined && status >= 500) {
    return { message: 'The backend returned an error. Retry in a moment.', detail };
  }
  if (TIMEOUT.test(raw)) {
    return {
      message: 'The request timed out. Retry, then check the backend address in Settings.',
      detail,
    };
  }
  if (status === undefined || UNREACHABLE.test(raw)) {
    return {
      message:
        'No answer from {url}. Check the backend address in Settings and make sure the PC running the backend is on this network.',
      detail,
    };
  }
  return {
    message: mode === 'create' ? 'Could not create the room.' : 'Could not join the room.',
    detail,
  };
}
