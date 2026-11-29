import { palette, radius, spacing, touchTarget, type as typeScale } from '@/theme/tokens';
import { StyleSheet, Text, Pressable, View, ActivityIndicator } from 'react-native';
import type { StyleProp, TextStyle, ViewStyle } from 'react-native';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface Props {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
}

/** Primary touch control. Min 44 dp height, pressed/active/disabled states. */
export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  icon,
  style,
  labelStyle,
}: Props) {
  const styles = variantStyles[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        base.pressable,
        styles.container,
        pressed && base.pressed,
        (disabled || loading) && base.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? palette.bg : palette.accent} />
      ) : (
        icon
      )}
      <Text style={[base.label, styles.label, labelStyle]}>{label}</Text>
    </Pressable>
  );
}

const base = StyleSheet.create({
  pressable: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  disabled: { opacity: 0.45 },
  label: { ...typeScale.body, fontWeight: '600', color: palette.heading },
});

const variantStyles: Record<Variant, { container: ViewStyle; label: TextStyle }> = {
  primary: {
    container: { backgroundColor: palette.accent },
    label: { color: palette.bg },
  },
  secondary: {
    container: { backgroundColor: palette.surfaceHigh, borderWidth: 1, borderColor: palette.border },
    label: { color: palette.heading },
  },
  ghost: {
    container: { backgroundColor: 'transparent' },
    label: { color: palette.accent },
  },
  danger: {
    container: { backgroundColor: palette.danger },
    label: { color: '#FFFFFF' },
  },
};

export function StatusDot({ color, pulsing }: { color: string; pulsing?: boolean }) {
  return (
    <View
      accessibilityElementsHidden
      style={{
        width: 10,
        height: 10,
        borderRadius: radius.full,
        backgroundColor: color,
        opacity: pulsing ? 0.8 : 1,
      }}
    />
  );
}
