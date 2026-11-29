import { palette, radius, spacing, touchTarget, type as typeScale } from '@/theme/tokens';
import { ConnectionBanner } from '@/screens/HomeScreen';
import { formatRoomCode } from '@/lib/protocol/signaling';
import React, { useEffect, useRef, useState } from 'react';
import { FlatList } from 'react-native';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ExpoHaptics from 'expo-haptics';
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as ExpoFileSystem from 'expo-file-system/legacy';
import { bytesToBase64 } from '@/lib/protocol/codec';
import type { ChatMessage } from '@/lib/protocol/types';
import type { useMessenger } from '@/hooks/useMessenger';
import { useI18n, useTextDirection } from '@/lib/i18n';

type Messenger = ReturnType<typeof useMessenger>;

/** Chat stage: message list, attachment actions, text input, voice recording. */
export function ChatScreen({
  messenger,
  voice,
  onPickImage,
  onPickFile,
  onOpenPeers,
}: {
  messenger: Messenger;
  voice: {
    recording: boolean;
    seconds: number;
    start: () => Promise<void>;
    cancel: () => void;
    stopAndSend: () => Promise<void>;
  };
  onPickImage: () => void;
  onPickFile: () => void;
  onOpenPeers: () => void;
}) {
  const { t, tl } = useI18n();
  const text = useTextDirection();
  const [draft, setDraft] = useState('');
  const listRef = useRef<FlatList<ChatMessage> | null>(null);

  const data = [...messenger.messages].reverse();

  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, [messenger.messages.length]);

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    if (messenger.sendMessage(text)) {
      setDraft('');
      void ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Light);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'android' ? undefined : 'padding'}>
      <ConnectionBanner messenger={messenger} />

      <FlatList
        ref={listRef as never}
        data={data}
        inverted
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => <Bubble message={item} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="chatbubbles-outline" size={40} color={palette.muted} />
            <Text style={[styles.emptyTitle, text]}>{t('No messages yet')}</Text>
            <Text style={[styles.emptyBody, text]}>
              {t('Say hello — messages travel directly between devices, not through a server.')}
            </Text>
          </View>
        }
      />

      <View style={styles.inputRow}>
        <Pressable
          accessibilityLabel={t('Attach a file')}
          accessibilityRole="button"
          onPress={onPickFile}
          hitSlop={8}
          style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}
        >
          <Ionicons name="attach-outline" size={24} color={palette.text} />
        </Pressable>
        <Pressable
          accessibilityLabel={t('Send an image or video')}
          accessibilityRole="button"
          onPress={onPickImage}
          hitSlop={8}
          style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}
        >
          <Ionicons name="image-outline" size={24} color={palette.text} />
        </Pressable>

        {voice.recording ? (
          <View style={styles.recordingBox}>
            <View style={styles.recordingDot} />
            <Text style={styles.recordingText}>{t('Recording · {seconds}s', { seconds: voice.seconds })}</Text>
            <Pressable
              accessibilityLabel={t('Cancel recording')}
              onPress={voice.cancel}
              hitSlop={8}
              style={({ pressed }) => [pressed && styles.pressed]}
            >
              <Ionicons name="trash-outline" size={22} color={palette.danger} />
            </Pressable>
            <Pressable
              accessibilityLabel={t('Stop and send')}
              onPress={() => void voice.stopAndSend()}
              hitSlop={8}
              style={({ pressed }) => [pressed && styles.pressed]}
            >
              <Ionicons name="send" size={22} color={palette.accent} />
            </Pressable>
          </View>
        ) : (
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={t('Message')}
            placeholderTextColor={palette.muted}
            multiline
            style={[styles.input, text]}
            onSubmitEditing={send}
          />
        )}

        {draft.trim() && !voice.recording ? (
          <Pressable
            accessibilityLabel={t('Send message')}
            accessibilityRole="button"
            onPress={send}
            hitSlop={8}
            style={({ pressed }) => [styles.sendButton, pressed && styles.pressed]}
          >
            <Ionicons name="send" size={20} color={palette.bg} />
          </Pressable>
        ) : (
          <Pressable
            accessibilityLabel={voice.recording ? t('Recording') : t('Record voice message')}
            accessibilityRole="button"
            onPress={() => void voice.start()}
            hitSlop={8}
            style={({ pressed }) => [styles.micButton, voice.recording && styles.recordingMic, pressed && styles.pressed]}
          >
            <Ionicons name="mic" size={22} color={voice.recording ? palette.danger : palette.text} />
          </Pressable>
        )}
      </View>

      <Pressable onPress={onOpenPeers} style={styles.peerChip}>
        <Ionicons name="people-outline" size={16} color={palette.accent} />
        <Text style={styles.peerChipText}>
          {messenger.peers.length} in room · {formatRoomCode(messenger.roomCode)}
        </Text>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

/** Play button for voice notes: received bytes are written to a cache file once. */
function VoicePlayRow({ message, self }: { message: ChatMessage; self: boolean }) {
  const { tl } = useI18n();
  const [playing, setPlaying] = useState(false);
  const playerRef = useRef<AudioPlayer | null>(null);
  const fileRef = useRef<string | null>(null);

  useEffect(
    () => () => {
      playerRef.current?.remove();
      playerRef.current = null;
    },
    [],
  );

  const seconds = Math.round((message.voice?.durationMs || 0) / 1000);

  const toggle = async () => {
    const voice = message.voice;
    if (!voice) return;
    try {
      if (playerRef.current) {
        playerRef.current.remove();
        playerRef.current = null;
        setPlaying(false);
        return;
      }
      // Notes we recorded ourselves only have a local file; received ones arrive as bytes.
      let uri = voice.localUri ?? null;
      if (!uri) {
        if (!voice.audioBytes?.length) return;
        const ext = voice.mimeType.includes('webm') ? 'webm' : voice.mimeType.includes('ogg') ? 'ogg' : 'm4a';
        if (!fileRef.current) {
          const target = `${ExpoFileSystem.cacheDirectory}voice-${message.id}.${ext}`;
          await ExpoFileSystem.writeAsStringAsync(target, bytesToBase64(voice.audioBytes), {
            encoding: ExpoFileSystem.EncodingType.Base64,
          });
          fileRef.current = target;
        }
        uri = fileRef.current;
      }
      if (!uri) return;
      const player = createAudioPlayer({ uri });
      playerRef.current = player;
      player.addListener('playbackStatusUpdate', (status) => {
        if (!status.didJustFinish) return;
        setPlaying(false);
        player.remove();
        if (playerRef.current === player) playerRef.current = null;
      });
      player.play();
      setPlaying(true);
    } catch {
      setPlaying(false);
    }
  };

  return (
    <Pressable
      onPress={toggle}
      style={styles.voiceRow}
      accessibilityRole="button"
      accessibilityLabel={tl(playing ? 'Pause voice message' : 'Play voice message')}
      hitSlop={8}
    >
      <Ionicons
        name={playing ? 'pause-circle' : 'play-circle'}
        size={28}
        color={self ? palette.bg : palette.accent}
      />
      <Text style={[styles.voiceText, self && { color: palette.bg }]}>
        {tl('Voice · {seconds}s', { seconds })}
      </Text>
    </Pressable>
  );
}

function Bubble({ message }: { message: ChatMessage }) {
  const { t, tl } = useI18n();
  const text = useTextDirection();
  const self = message.direction === 'self';
  const time = new Date(message.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return (
    <View style={[styles.bubbleRow, self && styles.bubbleRowSelf]}>
      <View style={[styles.bubble, self ? styles.bubbleSelf : styles.bubbleRemote]}>
        {!self ? <Text style={styles.author}>{message.author}</Text> : null}
        {message.voice ? (
          <VoicePlayRow message={message} self={self} />
        ) : message.file ? (
          <View style={styles.voiceRow}>
            <Ionicons
              name={message.file.kind === 'image' ? 'image-outline' : message.file.kind === 'video' ? 'videocam-outline' : 'document-outline'}
              size={24}
              color={self ? palette.bg : palette.accent}
            />
            <Text style={[styles.voiceText, self && { color: palette.bg }]} numberOfLines={1}>
              {message.file.name} · {tl('{size} KB', { size: Math.max(1, Math.round(message.file.sizeBytes / 1024)) })}
            </Text>
          </View>
        ) : (
          <Text style={[styles.messageText, self && styles.messageTextSelf, text]}>{message.text}</Text>
        )}
        <Text style={[styles.time, self && styles.timeSelf]}>
          {time}
          {self && message.status === 'delivered' ? ` · ${t('delivered')}` : ''}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: palette.bg },
  list: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, flexGrow: 1 },
  bubbleRow: { flexDirection: 'row', marginBottom: spacing.sm, justifyContent: 'flex-start' },
  bubbleRowSelf: { justifyContent: 'flex-end' },
  bubble: {
    maxWidth: '82%',
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    backgroundColor: palette.surfaceHigh,
  },
  bubbleSelf: { backgroundColor: palette.accent, borderBottomRightRadius: radius.sm },
  bubbleRemote: { borderBottomLeftRadius: radius.sm },
  author: { ...typeScale.label, color: palette.accent, marginBottom: 2 },
  messageText: { ...typeScale.body, color: palette.text },
  messageTextSelf: { color: palette.bg },
  time: { ...typeScale.label, fontSize: 11, color: palette.muted, alignSelf: 'flex-end', marginTop: 2 },
  timeSelf: { color: '#0A0F1C99' },
  voiceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  voiceText: { ...typeScale.body, color: palette.text },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: palette.border,
    backgroundColor: palette.surface,
  },
  roundButton: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6, transform: [{ scale: 0.97 }] },
  input: {
    flex: 1,
    ...typeScale.body,
    color: palette.heading,
    backgroundColor: palette.surfaceHigh,
    borderRadius: radius.full,
    paddingHorizontal: spacing.lg,
    minHeight: 44,
    maxHeight: 120,
    paddingVertical: spacing.sm,
  },
  sendButton: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.full,
    backgroundColor: palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micButton: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.full,
    backgroundColor: palette.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordingMic: { backgroundColor: palette.danger },
  recordingBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: palette.surfaceHigh,
    borderRadius: radius.full,
    paddingHorizontal: spacing.lg,
    minHeight: 44,
  },
  recordingDot: {
    width: 10,
    height: 10,
    borderRadius: radius.full,
    backgroundColor: palette.danger,
  },
  recordingText: { ...typeScale.body, color: palette.text, flex: 1 },
  peerChip: {
    position: 'absolute',
    top: spacing.xl,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: palette.surfaceOverlay,
    borderColor: palette.border,
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  peerChipText: { ...typeScale.label, color: palette.text },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl * 2 },
  emptyTitle: { ...typeScale.title },
  emptyBody: { ...typeScale.label, textAlign: 'center', maxWidth: 260 },
});
