import { palette, radius, spacing, touchTarget, type as typeScale } from '@/theme/tokens';
import { Button, StatusDot } from '@/components/Button';
import { Field } from '@/components/Field';
import { formatRoomCode, isValidRoomCode, normalizeRoomCode } from '@/lib/protocol/signaling';
import { statusColor } from '@/theme/tokens';
import { useI18n, useTextDirection } from '@/lib/i18n';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { useMessenger } from '@/hooks/useMessenger';

type Messenger = ReturnType<typeof useMessenger>;

/** Landing screen: brand, one focal action panel (create or join), settings entry. */
export function HomeScreen({
  messenger,
  onOpenSettings,
}: {
  messenger: Messenger;
  onOpenSettings: () => void;
}) {
  const { t, tl, isRTL } = useI18n();
  const text = useTextDirection();
  // A failed attempt re-opens the panel in the mode that failed, with the code kept.
  const [mode, setMode] = useState<'choose' | 'create' | 'join'>(
    messenger.attempt?.mode === 'create' ? 'create' : messenger.attempt?.mode === 'join' ? 'join' : 'choose',
  );
  const [code, setCode] = useState(messenger.attempt?.code ?? '');
  const [codeError, setCodeError] = useState<string | null>(null);

  const name = messenger.prefs.displayName.trim();
  const canAct = name.length > 0 && !messenger.busy;

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'android' ? undefined : 'padding'}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <View style={styles.topRow}>
          <View style={styles.brandRow}>
            <View style={styles.brandMark}>
              <Ionicons name="git-branch" size={18} color={palette.accent} />
            </View>
            <Text style={[styles.brand, text]}>{t('ERROR MESSENGER')}</Text>
          </View>
          <Pressable
            accessibilityLabel={t('Settings')}
            accessibilityRole="button"
            onPress={onOpenSettings}
            hitSlop={12}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressedIcon]}
          >
            <Ionicons name="settings-outline" size={22} color={palette.text} />
          </Pressable>
        </View>

        <Text style={[styles.eyebrow, text]}>{t('DIRECT · ENCRYPTED · PEER TO PEER')}</Text>
        <Text style={[styles.headline, text]}>{t('Talk peer to peer.\nNo middleman in between.')}</Text>
        <Text style={[styles.sub, text]}>
          {t(
            'Rooms connect device to device over WebRTC. The signaling service only introduces you — your messages never pass through it.',
          )}
        </Text>

        {messenger.error ? (
          <View style={styles.errorCard}>
            <View style={styles.errorHead}>
              <Ionicons name="warning-outline" size={18} color={palette.danger} />
              <Text style={[styles.errorTitle, text]}>{t(messenger.error.message, { url: messenger.prefs.serverUrl })}</Text>
            </View>
            {messenger.error.detail ? (
              <Text style={styles.errorDetail} numberOfLines={2}>
                {messenger.error.detail}
              </Text>
            ) : null}
            <View style={[styles.errorActions, !isRTL && styles.errorActionsLtr]}>
              <Button
                label={t('Retry')}
                variant="secondary"
                disabled={messenger.busy}
                onPress={() => void messenger.retry()}
                style={styles.retryButton}
              />
              <Button label={t('Dismiss')} variant="ghost" onPress={messenger.clearError} />
            </View>
          </View>
        ) : null}

        <View style={styles.panel}>
          {mode === 'choose' ? (
            <>
              <Button
                label={t('Create a room')}
                icon={<Ionicons name="add-circle-outline" size={20} color={palette.bg} />}
                onPress={() => setMode('create')}
                disabled={!canAct}
                loading={messenger.busy}
                style={styles.panelButton}
              />
              <Button
                label={t('Join with a code')}
                variant="secondary"
                icon={<Ionicons name="key-outline" size={20} color={palette.accent} />}
                onPress={() => setMode('join')}
                disabled={!canAct}
                style={styles.panelButton}
              />
              {!name ? (
                <Text style={[styles.hint, text]}>{t('Set a display name first — it is the only identity a peer sees.')}</Text>
              ) : null}
            </>
          ) : mode === 'join' ? (
            <>
              <Field
                label={t('Room code')}
                value={code}
                error={codeError}
                autoCapitalize="characters"
                autoComplete="off"
                keyboardType="default"
                maxLength={9}
                placeholder={t('e.g. K7QP-2M4X')}
                // Room codes are technical identifiers: keep them LTR and latin even in Persian.
                style={{ textAlign: 'left', writingDirection: 'ltr' }}
                onChangeText={(raw) => {
                  setCode(normalizeRoomCode(raw));
                  setCodeError(null);
                }}
              />
              <Button
                label={t('Join room')}
                onPress={() => {
                  if (!isValidRoomCode(code)) {
                    setCodeError(t('Room codes have 8 letters or digits.'));
                    return;
                  }
                  void messenger.joinRoom(code);
                }}
                loading={messenger.busy}
                style={styles.panelButton}
              />
              <Button label={t('Back')} variant="ghost" onPress={() => setMode('choose')} />
            </>
          ) : (
            <>
              <Text style={[styles.panelTitle, text]}>{t('Create a room')}</Text>
              <Text style={[styles.panelBody, text]}>
                {t('You become the host. Share the 8-character code with up to 4 guests — they connect to you directly.')}
              </Text>
              <Button
                label={t('Create room')}
                onPress={() => void messenger.createRoom()}
                loading={messenger.busy}
                style={styles.panelButton}
              />
              <Button label={t('Back')} variant="ghost" onPress={() => setMode('choose')} />
            </>
          )}
        </View>

        <View style={styles.facts}>
          <View style={styles.factRow}>
            <Ionicons name="lock-closed-outline" size={16} color={palette.accent} />
            <Text style={[styles.factText, text]}>{t('Device-to-device WebRTC channels')}</Text>
          </View>
          <View style={styles.factRow}>
            <Ionicons name="server-outline" size={16} color={palette.accent} />
            <Text style={[styles.factText, text]}>{t('Signaling handles introductions only')}</Text>
          </View>
          <View style={styles.factRow}>
            <Ionicons name="person-outline" size={16} color={palette.accent} />
            <Text style={[styles.factText, text]}>{t('Your display name is the only identity shared')}</Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Connecting / in-room banner used above the chat stage. */
export function ConnectionBanner({ messenger }: { messenger: Messenger }) {
  const { t, tl } = useI18n();
  const text = useTextDirection();
  const color = statusColor[messenger.linkState] ?? palette.muted;
  return (
    <View style={styles.banner}>
      <StatusDot color={color} pulsing={messenger.linkState === 'connecting'} />
      <Text style={[styles.bannerText, text]}>
        {messenger.linkState === 'connected'
          ? tl('Connected · {code}', { code: formatRoomCode(messenger.roomCode) })
          : messenger.statusDetail ? tl(messenger.statusDetail) : t('Connecting…')}
      </Text>
      <Pressable
        accessibilityLabel={t('Leave room')}
        onPress={() => void messenger.leaveRoom()}
        hitSlop={12}
        style={({ pressed }) => [styles.iconButton, pressed && styles.pressedIcon]}
      >
        <Ionicons name="exit-outline" size={22} color={palette.danger} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: palette.bg },
  page: {
    flexGrow: 1,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxl,
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  brandMark: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: palette.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: { ...typeScale.label, color: palette.heading, letterSpacing: 1.2, fontWeight: '700' },
  iconButton: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  pressedIcon: { opacity: 0.6 },
  eyebrow: { ...typeScale.label, color: palette.accent, letterSpacing: 2 },
  headline: { ...typeScale.display, color: palette.heading },
  sub: { ...typeScale.body, color: palette.muted },
  errorCard: {
    backgroundColor: palette.surface,
    borderColor: palette.danger,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
  },
  errorHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  errorTitle: { ...typeScale.label, color: palette.danger, flex: 1, fontWeight: '600' },
  errorDetail: { ...typeScale.label, color: palette.muted, textAlign: 'left', writingDirection: 'ltr' },
  errorActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.xs },
  // In RTL the root direction mirrors the row; keep the retry button first visually.
  errorActionsLtr: {},
  retryButton: { flexGrow: 0 },
  panel: {
    backgroundColor: palette.surface,
    borderColor: palette.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  panelTitle: { ...typeScale.title },
  panelBody: { ...typeScale.body, color: palette.muted },
  panelButton: { marginTop: spacing.xs },
  hint: { ...typeScale.label, color: palette.warning },
  facts: { gap: spacing.md, marginTop: spacing.sm },
  factRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  factText: { ...typeScale.label, color: palette.muted, flex: 1 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: palette.surface,
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
  },
  bannerText: { ...typeScale.label, color: palette.text, flex: 1 },
});
