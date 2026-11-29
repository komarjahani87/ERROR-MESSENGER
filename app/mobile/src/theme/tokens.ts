/**
 * ERROR MESSENGER — Android design tokens.
 * Dark-first, derived from the brand navy/blue identity (desktop "Signal Stage"
 * direction) but tuned for Android: larger type, 8 px spacing grid, 44 dp
 * minimum touch targets.
 */
export const palette = {
  bg: '#0A0F1C',
  surface: '#111827',
  surfaceHigh: '#1A2333',
  surfaceOverlay: '#0D1320CC',
  text: '#D7DEEA',
  heading: '#F2F6FC',
  muted: '#8A97AB',
  accent: '#4D8DFF',
  accentPress: '#3B72DB',
  accentSoft: '#4D8DFF22',
  border: '#243044',
  success: '#3ECF8E',
  warning: '#F5B455',
  danger: '#E5484D',
  scrim: '#060A13E6',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 10,
  lg: 16,
  full: 999,
} as const;

export const type = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: '700' as const, color: palette.heading },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '600' as const, color: palette.heading },
  body: { fontSize: 16, lineHeight: 23, fontWeight: '400' as const, color: palette.text },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '500' as const, color: palette.muted },
  mono: { fontSize: 22, lineHeight: 28, fontWeight: '600' as const, letterSpacing: 2 },
} as const;

export const touchTarget = 44;

export const statusColor: Record<string, string> = {
  connected: palette.success,
  connecting: palette.warning,
  idle: palette.muted,
  failed: palette.danger,
  closed: palette.danger,
};
