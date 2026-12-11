import React, {createContext, useCallback, useContext, useMemo, useState} from 'react';
import {formatTemplate, getTranslations} from '../data/translations';
import {
  loadSavedLanguage,
  loadTalkbackEnabled,
  saveLanguage,
  saveTalkbackEnabled,
  speakIfTalkback,
  speakText,
  stopSpeaking,
} from '../lib/speech';
import {AppTranslations, LanguageCode} from '../types/i18n';
import {DisasterReport} from '../types/resqnet';

interface I18nContextValue {
  lang: LanguageCode;
  t: AppTranslations;
  talkbackOn: boolean;
  changeLanguage: (nextLang: LanguageCode) => void;
  toggleTalkback: () => void;
  speakNow: (text: string) => void;
  speakOnTap: (text: string) => void;
  localizeReport: (report: DisasterReport) => {
    title: string;
    description: string;
    locationText: string;
  };
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [lang, setLang] = useState<LanguageCode>(() => loadSavedLanguage());
  const [talkbackOn, setTalkbackOn] = useState<boolean>(() => loadTalkbackEnabled());

  const t = useMemo(() => getTranslations(lang), [lang]);

  const changeLanguage = useCallback(
    (nextLang: LanguageCode) => {
      setLang(nextLang);
      saveLanguage(nextLang);
      const nextT = getTranslations(nextLang);
      // Speak confirmation alert in the newly chosen language
      speakText(nextT.speech.languageChanged, nextLang);
    },
    [],
  );

  const toggleTalkback = useCallback(() => {
    setTalkbackOn((prev) => {
      const next = !prev;
      saveTalkbackEnabled(next);
      if (next) {
        speakText(t.speech.talkbackTurnedOn, lang);
      } else {
        stopSpeaking();
        speakText(t.speech.talkbackTurnedOff, lang);
      }
      return next;
    });
  }, [lang, t]);

  const speakNow = useCallback(
    (text: string) => {
      speakText(text, lang);
    },
    [lang],
  );

  const speakOnTap = useCallback(
    (text: string) => {
      speakIfTalkback(text, lang, talkbackOn);
    },
    [lang, talkbackOn],
  );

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
      talkbackOn,
      changeLanguage,
      toggleTalkback,
      speakNow,
      speakOnTap,
      localizeReport,
    }),
    [lang, t, talkbackOn, changeLanguage, toggleTalkback, speakNow, speakOnTap, localizeReport],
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
