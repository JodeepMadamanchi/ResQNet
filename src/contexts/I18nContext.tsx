import React, {createContext, useCallback, useContext, useMemo, useState} from 'react';
import {formatTemplate, getTranslations} from '../data/translations';
import {AppTranslations, LanguageCode} from '../types/i18n';
import {DisasterReport} from '../types/resqnet';

const LANG_KEY = 'resqnet_language_v1';

function loadSavedLanguage(): LanguageCode {
  try {
    const val = localStorage.getItem(LANG_KEY) as LanguageCode | null;
    if (val && ['en', 'hi', 'kn', 'te', 'ta'].includes(val)) {
      return val;
    }
    return 'en';
  } catch {
    return 'en';
  }
}

function saveLanguage(lang: LanguageCode): void {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

interface I18nContextValue {
  lang: LanguageCode;
  t: AppTranslations;
  changeLanguage: (nextLang: LanguageCode) => void;
  localizeReport: (report: DisasterReport) => {
    title: string;
    description: string;
    locationText: string;
  };
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [lang, setLang] = useState<LanguageCode>(() => loadSavedLanguage());

  const t = useMemo(() => getTranslations(lang), [lang]);

  const changeLanguage = useCallback((nextLang: LanguageCode) => {
    setLang(nextLang);
    saveLanguage(nextLang);
  }, []);

  const localizeReport = useCallback(
    (report: DisasterReport) => {
      const sample = t.sampleReports[report.id];
      if (sample) {
        return sample;
      }
      return {
        title: report.title,
        description: report.description,
        locationText: report.locationText,
      };
    },
    [t],
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      t,
      changeLanguage,
      localizeReport,
    }),
    [lang, t, changeLanguage, localizeReport],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}

export {formatTemplate};
