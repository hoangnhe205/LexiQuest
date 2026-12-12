import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import {
  detectInitialLanguage,
  LANG_STORAGE_KEY,
  translate,
  type UiLanguage,
} from '../utils/i18n';

export interface I18nContextValue {
  lang: UiLanguage;
  setLang: (next: UiLanguage) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}

const DEFAULT_I18N_VALUE: I18nContextValue = {
  lang: 'vi',
  setLang: () => {},
  t: (key, params) => translate('vi', key, params),
};

const I18nContext = createContext<I18nContextValue>(DEFAULT_I18N_VALUE);

function readSavedLanguage(): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return window.localStorage.getItem(LANG_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeSavedLanguage(lang: UiLanguage): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    }
  } catch {
    // Ignore storage quota or private mode restrictions.
  }
}

export interface I18nProviderProps {
  initialLang?: UiLanguage;
  onLanguageChange?: (lang: UiLanguage) => void;
  children: React.ReactNode;
}

export const I18nProvider: React.FC<I18nProviderProps> = ({
  initialLang,
  onLanguageChange,
  children,
}) => {
  const [lang, setLangState] = useState<UiLanguage>(() => {
    if (initialLang === 'vi' || initialLang === 'en') {
      return initialLang;
    }
    const saved = readSavedLanguage();
    const browserLang =
      typeof navigator !== 'undefined' ? navigator.language : null;
    return detectInitialLanguage(saved, browserLang);
  });

  const setLang = useCallback(
    (next: UiLanguage) => {
      const normalized: UiLanguage = next === 'en' ? 'en' : 'vi';
      setLangState(normalized);
      writeSavedLanguage(normalized);
      onLanguageChange?.(normalized);
    },
    [onLanguageChange]
  );

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) =>
      translate(lang, key, params),
    [lang]
  );

  const value = useMemo<I18nContextValue>(
    () => ({ lang, setLang, t }),
    [lang, setLang, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
