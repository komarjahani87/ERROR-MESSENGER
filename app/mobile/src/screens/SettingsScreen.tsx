import { palette, radius, spacing, touchTarget, type as typeScale } from '@/theme/tokens';
import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useI18n, useTextDirection, type Lang } from '@/lib/i18n';
import type { useMessenger } from '@/hooks/useMessenger';

type Messenger = ReturnType<typeof useMessenger>;

/** Profile, connection and language settings, reached from the home header. */
export function SettingsScreen({
  messenger,
  onBack,
}: {
  messenger: Messenger;
  onBack: () => void;
}) {
  const { t, lang, setLang } = useI18n();
  const text = useTextDirection();
  const [name, setName] = useState(messenger.prefs.displayName);
  const [server, setServer] = useState(messenger.prefs.serverUrl);
  const [saved, setSaved] = useState(false);

  const languages: { id: Lang; label: string; hint: string }[] = [
    { id: 'en', label: 'English', hint: 'Left to right' },
    { id: 'fa', label: 'فارسی', hint: 'راست به چپ' },
  ];

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'android' ? undefined : 'padding'}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Button label={t('Back')} variant="ghost" onPress={onBack} />
        </View>

        <Text style={[styles.title, text]}>{t('Profile & connection')}</Text>
        <Text style={[styles.sub, text]}>
          {t(
            'Your display name is the only identity a peer ever sees. The server address is the machine running the ERROR MESSENGER backend on your network.',
          )}
        </Text>

        <Field
          label={t('Display name')}
          value={name}
          maxLength={32}
          placeholder={t('How peers see you')}
          onChangeText={setName}
        />
        <Field
          label={t('Backend address')}
          value={server}
          keyboardType="url"
          autoCapitalize="none"
          placeholder="http://192.168.1.10:8000"
          helper={t('Example: http://192.168.1.10:8000 — find the PC IP with ipconfig.')}
          // A URL stays latin and LTR in both languages.
          style={{ textAlign: 'left', writingDirection: 'ltr' }}
          onChangeText={setServer}
        />

        <Button
          label={saved ? t('Saved') : t('Save settings')}
          onPress={() => {
            messenger.updatePrefs({ displayName: name.trim(), serverUrl: server.trim().replace(/\/+$/, '') });
            setSaved(true);
            setTimeout(() => setSaved(false), 1500);
          }}
          disabled={!name.trim() || !/^https?:\/\/.+:\d+$/.test(server.trim())}
        />

        <View style={styles.divider} />

        <Text style={[styles.sectionTitle, text]}>{t('Language')}</Text>
        <Text style={[styles.sub, text]}>{t('Restart is not needed. The layout mirrors immediately.')}</Text>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel={t('Interface language')}
          style={styles.languageGroup}
        >
          {languages.map((option) => {
            const active = lang === option.id;
            return (
              <Pressable
                key={option.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                accessibilityLabel={t(option.label)}
                onPress={() => setLang(option.id)}
                style={({ pressed }) => [
                  styles.languageRow,
                  active && styles.languageRowActive,
                  pressed && styles.languageRowPressed,
                ]}
              >
                <View style={styles.languageText}>
                  <Text
                    style={[
                      styles.languageLabel,
                      active && styles.languageLabelActive,
                      option.id === 'fa' ? styles.persianLabel : null,
                    ]}
                  >
                    {option.id === 'fa' ? 'فارسی' : option.label}
                  </Text>
                  <Text style={[styles.languageHint, option.id === 'fa' ? styles.persianHint : null]}>
                    {option.hint}
                  </Text>
                </View>
                {active ? (
                  <Ionicons name="checkmark-circle" size={22} color={palette.accent} />
                ) : (
                  <View style={styles.radioOff} />
                )}
              </Pressable>
            );
          })}
        </View>

        <View style={styles.note}>
          <Ionicons name="information-circle-outline" size={18} color={palette.accent} />
          <Text style={[styles.noteText, text]}>
            {t(
              'Rooms work only while the backend is reachable. Messages still travel device to device over WebRTC — the backend never sees them.',
            )}
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: palette.bg },
  page: { padding: spacing.lg, gap: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.xxl },
  header: { minHeight: 0 },
  title: { ...typeScale.display, color: palette.heading },
  sub: { ...typeScale.body, color: palette.muted },
  divider: { height: 1, backgroundColor: palette.border },
  sectionTitle: { ...typeScale.title, color: palette.heading },
  languageGroup: {
    backgroundColor: palette.surface,
    borderColor: palette.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  languageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    minHeight: touchTarget + 12,
  },
  languageRowActive: { backgroundColor: palette.accentSoft },
  languageRowPressed: { opacity: 0.75 },
  languageText: { gap: 2 },
  languageLabel: { ...typeScale.body, color: palette.text },
  languageLabelActive: { color: palette.heading, fontWeight: '600' },
  persianLabel: { fontSize: 18, lineHeight: 28 },
  languageHint: { ...typeScale.label, color: palette.muted },
  persianHint: { textAlign: 'left', writingDirection: 'rtl' },
  radioOff: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: palette.border,
  },
  note: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, alignItems: 'center' },
  noteText: { ...typeScale.label, color: palette.muted, flex: 1 },
});
