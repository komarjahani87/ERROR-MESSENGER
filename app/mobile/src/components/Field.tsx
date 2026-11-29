import { palette, radius, spacing, type as typeScale } from '@/theme/tokens';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useState } from 'react';
import type { StyleProp, TextInputProps, TextStyle, ViewStyle } from 'react-native';

interface Props extends TextInputProps {
  label?: string;
  helper?: string;
  error?: string | null;
  containerStyle?: StyleProp<ViewStyle>;
}

/** Outlined dark input with focus transition, label and inline validation. */
export function Field({ label, helper, error, containerStyle, style, ...input }: Props) {
  const [focused, setFocused] = useState(false);
  const borderColor = error ? palette.danger : focused ? palette.accent : palette.border;
  return (
    <View style={[styles.wrap, containerStyle]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        {...input}
        placeholderTextColor={palette.muted}
        onFocus={(event) => {
          setFocused(true);
          input.onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          input.onBlur?.(event);
        }}
        style={[styles.input, { borderColor }, style as StyleProp<TextStyle>]}
      />
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : helper ? (
        <Text style={styles.helper}>{helper}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  label: { ...typeScale.label, color: palette.text },
  input: {
    ...typeScale.body,
    color: palette.heading,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    minHeight: 48,
  },
  helper: { ...typeScale.label },
  error: { ...typeScale.label, color: palette.danger },
});
