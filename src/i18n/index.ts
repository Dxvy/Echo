import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import fr from './fr.json';

export const SUPPORTED_LANGUAGES = ['fr', 'en'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export const resources = {
  fr: { translation: fr },
  en: { translation: en },
} as const;

// First supported language in the browser preferences, French otherwise.
// A language picker arrives in phase 6.
export function detectLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0];
    const match = SUPPORTED_LANGUAGES.find((language) => language === base);
    if (match) return match;
  }
  return 'fr';
}

void i18n.use(initReactI18next).init({
  resources,
  lng: detectLanguage(navigator.languages),
  fallbackLng: 'fr',
  supportedLngs: SUPPORTED_LANGUAGES,
  // React already escapes rendered strings
  interpolation: { escapeValue: false },
});

const syncDocumentLanguage = (language: string) => {
  document.documentElement.lang = language;
};
syncDocumentLanguage(i18n.language);
i18n.on('languageChanged', syncDocumentLanguage);

export default i18n;
