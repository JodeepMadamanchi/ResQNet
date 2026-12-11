import {AppTranslations, LanguageCode} from '../../types/i18n';
import {EN_TRANSLATIONS} from './en';
import {HI_TRANSLATIONS} from './hi';
import {KN_TRANSLATIONS} from './kn';
import {TA_TRANSLATIONS} from './ta';
import {TE_TRANSLATIONS} from './te';

export const TRANSLATIONS: Record<LanguageCode, AppTranslations> = {
  en: EN_TRANSLATIONS,
  hi: HI_TRANSLATIONS,
  kn: KN_TRANSLATIONS,
  te: TE_TRANSLATIONS,
  ta: TA_TRANSLATIONS,
};

export function getTranslations(lang: LanguageCode): AppTranslations {
  return TRANSLATIONS[lang] ?? EN_TRANSLATIONS;
}

export function formatTemplate(
  template: string,
  vars: Record<string, string | number>,
): string {
  let result = template;
  for (const [key, value] of Object.entries(vars)) {
    result = result.replaceAll(`{${key}}`, String(value));
  }
  return result;
}
