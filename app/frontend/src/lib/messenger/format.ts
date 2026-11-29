import { getLanguage, translate } from '@/lib/i18n';

function locale(): string | string[] {
  return getLanguage() === 'fa' ? 'fa-IR' : [];
}

export function formatClock(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString(locale(), {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDay(timestamp: number): string {
  const date = new Date(timestamp);
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  if (sameDay) return translate('Today');
  const yesterday = new Date(today.getTime() - 86_400_000);
  if (date.toDateString() === yesterday.toDateString()) return translate('Yesterday');
  return date.toLocaleDateString(locale(), { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatRelative(timestamp: number): string {
  const delta = Date.now() - timestamp;
  if (delta < 60_000) return translate('just now');
  if (delta < 3_600_000) return translate('{count} min ago', undefined, { count: Math.floor(delta / 60_000) });
  if (delta < 86_400_000) return translate('{count} h ago', undefined, { count: Math.floor(delta / 3_600_000) });
  return formatDay(timestamp);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function isValidIpv4(value: string): boolean {
  const parts = value.split('.');
  if (parts.length !== 4) return false;
  return parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) return false;
    const number = Number(part);
    return number >= 0 && number <= 255;
  });
}

export function isValidPort(value: string): boolean {
  const port = Number(value);
  return Number.isInteger(port) && port >= 1 && port <= 65535;
}