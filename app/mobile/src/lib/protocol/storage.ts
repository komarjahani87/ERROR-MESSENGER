import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ChatMessage, Preferences, SavedSession } from './types';

const PREFS_KEY = 'error-messenger.mobile.prefs.v1';
const MESSAGES_KEY = (room: string) => `error-messenger.mobile.messages.v1.${room}`;
const MAX_SAVED_MESSAGES = 200;

export const DEFAULT_PREFS: Preferences = {
  displayName: '',
  serverUrl: 'http://192.168.1.10:8000',
};

export async function loadPrefs(): Promise<Preferences> {
  try {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<Preferences>) };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export async function savePrefs(prefs: Preferences): Promise<void> {
  await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

export async function loadMessages(roomCode: string): Promise<ChatMessage[]> {
  try {
    const raw = await AsyncStorage.getItem(MESSAGES_KEY(roomCode));
    return raw ? (JSON.parse(raw) as ChatMessage[]) : [];
  } catch {
    return [];
  }
}

export async function saveMessages(roomCode: string, messages: ChatMessage[]): Promise<void> {
  try {
    await AsyncStorage.setItem(MESSAGES_KEY(roomCode), JSON.stringify(messages.slice(-MAX_SAVED_MESSAGES)));
  } catch {
    // Storage pressure must never take the chat down.
  }
}

export async function saveRecentSession(session: SavedSession): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem('error-messenger.mobile.recent.v1');
    const list = raw ? (JSON.parse(raw) as SavedSession[]) : [];
    const next = [session, ...list.filter((item) => item.roomCode !== session.roomCode)].slice(0, 24);
    await AsyncStorage.setItem('error-messenger.mobile.recent.v1', JSON.stringify(next));
  } catch {
    // Non-critical.
  }
}

export async function loadRecentSessions(): Promise<SavedSession[]> {
  try {
    const raw = await AsyncStorage.getItem('error-messenger.mobile.recent.v1');
    return raw ? (JSON.parse(raw) as SavedSession[]) : [];
  } catch {
    return [];
  }
}

export function sanitizeFileName(name: string): string {
  return name.replace(/[^\w.\- ]+/g, '_').slice(0, 120) || 'file';
}
