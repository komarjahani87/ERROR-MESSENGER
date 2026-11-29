import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { fa, localizeDigits } from './catalog-fa';

export type Lang = 'en' | 'fa';

const STORAGE_KEY = 'error-messenger.mobile.language.v1';

/**
 * Active language outside React (stores, protocol callbacks). Kept in sync by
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
  ready: boolean;
  setLang: (next: Lang) => void;
  t: (source: string, vars?: Record<string, string | number>) => string;
  /** Same as `t`, but keeps latin digits for codes, URLs and sizes. */
  tl: (source: string, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(activeLang);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (!alive) return;
        if (stored === 'fa' || stored === 'en') {
          activeLang = stored;
          setLangState(stored);
        }
      })
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const setLang = useCallback((next: Lang) => {
    activeLang = next;
    setLangState(next);
    void AsyncStorage.setItem(STORAGE_KEY, next);
  }, []);

  const value = useMemo<I18nValue>(
    () => ({
      lang,
      isRTL: isPersian(lang),
      ready,
      setLang,
      t: (source, vars) => translate(source, lang, vars),
      tl: (source, vars) => translateKeepLatin(source, lang, vars),
    }),
    [lang, ready, setLang],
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

/** Text alignment + bidi direction for the active language. */
export function useTextDirection() {
  const { isRTL } = useI18n();
  return useMemo(
    () =>
      isRTL
        ? ({ textAlign: 'right', writingDirection: 'rtl' } as const)
        : ({ textAlign: 'left', writingDirection: 'ltr' } as const),
    [isRTL],
  );
}

/** Yoga direction for the root container: mirrors every `row` layout. */
export function useLayoutDirection(): 'rtl' | 'ltr' {
  const { isRTL } = useI18n();
  return isRTL ? 'rtl' : 'ltr';
}
