import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fa, localizeDigits } from './catalog-fa';

export type Lang = 'en' | 'fa';

const STORAGE_KEY = 'error-messenger.desktop.language.v1';

/**
 * Active language outside React (hooks, protocol callbacks). Kept in sync by
 * the provider so non-component code can render user-facing text too.
 */
let activeLang: Lang = 'en';

export function getLanguage(): Lang {
  return activeLang;
}

export function isPersian(lang: Lang): boolean {
  return lang === 'fa';
}

export function translate(
  source: string,
  lang: Lang = activeLang,
  vars?: Record<string, string | number>,
): string {
  const template = lang === 'fa' ? fa[source] ?? source : source;
  const filled = vars
    ? template.replace(/\{(\w+)\}/g, (match, key: string) =>
        key in vars ? String(vars[key]) : match,
      )
    : template;
  return lang === 'fa' ? localizeDigits(filled) : filled;
}

/** Technical identifiers (room codes, IPs, URLs) must stay LTR and digit-latin. */
export function translateKeepLatin(
  source: string,
  lang: Lang = activeLang,
  vars?: Record<string, string | number>,
): string {
  const template = lang === 'fa' ? fa[source] ?? source : source;
  return vars
    ? template.replace(/\{(\w+)\}/g, (match, key: string) =>
        key in vars ? String(vars[key]) : match,
      )
    : template;
}

export interface I18nValue {
  lang: Lang;
  isRTL: boolean;
  setLang: (next: Lang) => void;
  t: (source: string, vars?: Record<string, string | number>) => string;
  /** Same as `t`, but keeps latin digits for codes, URLs and sizes. */
  tl: (source: string, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  // Read the saved language synchronously so a Persian user never sees an
  // English first frame (or vice versa) on restart.
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored === 'fa' || stored === 'en') {
        activeLang = stored;
        return stored;
      }
    } catch {
      // storage unavailable (private mode) — keep the default
    }
    return activeLang;
  });

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = isPersian(lang) ? 'rtl' : 'ltr';
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    activeLang = next;
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore quota / private-mode failures
    }
  }, []);

  const value = useMemo<I18nValue>(
    () => ({
      lang,
      isRTL: isPersian(lang),
      setLang,
      t: (source, vars) => translate(source, lang, vars),
      tl: (source, vars) => translateKeepLatin(source, lang, vars),
    }),
    [lang, setLang],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) {
    throw new Error('useI18n must be used inside <I18nProvider>');
  }
  return value;
}
