import {LanguageCode, SUPPORTED_LANGUAGES} from '../types/i18n';

const LANG_KEY = 'resqnet_language_v1';
const TALKBACK_KEY = 'resqnet_talkback_v1';

let cachedVoices: SpeechSynthesisVoice[] = [];

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    cachedVoices = window.speechSynthesis.getVoices();
    window.speechSynthesis.addEventListener('voiceschanged', () => {
      cachedVoices = window.speechSynthesis.getVoices();
    });
  } catch {
    // ignore
  }
}

export function loadSavedLanguage(): LanguageCode {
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

export function saveLanguage(lang: LanguageCode): void {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

export function loadTalkbackEnabled(): boolean {
  try {
    return localStorage.getItem(TALKBACK_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveTalkbackEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(TALKBACK_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

function findMatchingVoice(
  voices: SpeechSynthesisVoice[],
  lang: LanguageCode,
): SpeechSynthesisVoice | null {
  const option = SUPPORTED_LANGUAGES.find((l) => l.code === lang) ?? SUPPORTED_LANGUAGES[0];
  for (const prefix of option.speechPrefixes) {
    const match = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (match) return match;
  }
  return null;
}

export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

/**
 * Offline-first built-in device speech synthesis with smooth regional fallback.
 * Never surfaces an error even if a regional voice pack is missing on a laptop browser.
 */
export function speakText(text: string, lang: LanguageCode): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const trimmed = text.trim();
  if (!trimmed) return;

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const option = SUPPORTED_LANGUAGES.find((l) => l.code === lang) ?? SUPPORTED_LANGUAGES[0];
    const voices = synth.getVoices().length > 0 ? synth.getVoices() : cachedVoices;
    const matchedVoice = findMatchingVoice(voices, lang);

    const utterance = new SpeechSynthesisUtterance(trimmed);
    utterance.rate = 0.92;
    utterance.pitch = 1.0;

    if (matchedVoice) {
      utterance.voice = matchedVoice;
      utterance.lang = matchedVoice.lang;
    } else {
      utterance.lang = option.speechLang;
      utterance.onerror = () => {
        try {
          if (voices.length > 0) {
            const fallback = new SpeechSynthesisUtterance(trimmed);
            fallback.rate = 0.92;
            const defaultVoice =
              voices.find((v) => v.default) ??
              voices.find((v) => v.lang.toLowerCase().startsWith('en')) ??
              voices[0];
            if (defaultVoice) {
              fallback.voice = defaultVoice;
              fallback.lang = defaultVoice.lang;
            }
            synth.speak(fallback);
          }
        } catch {
          // Stay completely silent on unsupported environments
        }
      };
    }

    synth.speak(utterance);
  } catch {
    // Graceful no-op when speechSynthesis is unavailable
  }
}

export function speakIfTalkback(
  text: string,
  lang: LanguageCode,
  talkbackEnabled: boolean,
): void {
  if (!talkbackEnabled) return;
  speakText(text, lang);
}
