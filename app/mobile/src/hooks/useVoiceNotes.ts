import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioModule, RecordingPresets, useAudioRecorder } from 'expo-audio';
import * as ExpoFileSystem from 'expo-file-system/legacy';
const FileSystem = ExpoFileSystem;
import { MAX_VOICE_BYTES } from '@/lib/protocol/signaling';
import type { useMessenger } from '@/hooks/useMessenger';

type Messenger = ReturnType<typeof useMessenger>;

/**
 * Voice-note recording wired to expo-audio's hook API. Lives inside the chat
 * screen's component tree; sends through the peer link on stop.
 */
export function useVoiceNotes(messenger: Messenger) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef(0);
  const messengerRef = useRef(messenger);
  messengerRef.current = messenger;

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const start = useCallback(async () => {
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) {
        messengerRef.current.pushLog('Microphone permission is required for voice notes.');
        return;
      }
      await recorder.prepareToRecordAsync();
      recorder.record();
      startedAtRef.current = Date.now();
      setSeconds(0);
      setRecording(true);
      timerRef.current = setInterval(() => {
        setSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000));
      }, 500);
    } catch (error) {
      messengerRef.current.pushLog(`Could not start recording: ${(error as Error).message}`);
    }
  }, [recorder]);

  const reset = useCallback(() => {
    clearTimer();
    setRecording(false);
    setSeconds(0);
  }, [clearTimer]);

  const cancel = useCallback(() => {
    try {
      recorder.stop();
    } catch {
      // Stopping an idle recorder is safe to ignore.
    }
    reset();
  }, [recorder, reset]);

  const stopAndSend = useCallback(async () => {
    const uri = recorder.uri;
    if (!uri) {
      reset();
      return;
    }
    const durationMs = Date.now() - startedAtRef.current;
    try {
      recorder.stop();
    } catch {
      // Already stopped.
    }
    reset();
    try {
      const info = await ExpoFileSystem.getInfoAsync(uri);
      if (!info.exists) {
        messengerRef.current.pushLog('Recording was lost before sending.');
        return;
      }
      if (info.size > MAX_VOICE_BYTES) {
        messengerRef.current.pushLog('Voice note too large to send (12 MB limit).');
        return;
      }
      const base64 = await ExpoFileSystem.readAsStringAsync(uri, {
        encoding: ExpoFileSystem.EncodingType.Base64,
      });
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
      await messengerRef.current.sendVoice(bytes, 'audio/mp4', durationMs, uri);
    } catch (error) {
      messengerRef.current.pushLog(`Voice note failed: ${(error as Error).message}`);
    }
  }, [recorder, reset]);

  useEffect(() => clearTimer, [clearTimer]);

  return { recording, seconds, start, cancel, stopAndSend };
}
