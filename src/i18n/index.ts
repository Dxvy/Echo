import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { detectLanguage, LANGUAGES } from '../core/settings.ts';
import en from './en.json';
import fr from './fr.json';

export const resources = {
  fr: { translation: fr },
  en: { translation: en },
} as const;

void i18n.use(initReactI18next).init({
  resources,
  // Browser language until the stored preference is loaded (store/settingsStore.ts)
  lng: detectLanguage(navigator.languages),
  fallbackLng: 'fr',
  supportedLngs: LANGUAGES,
  // React already escapes rendered strings
  interpolation: { escapeValue: false },
});

const syncDocumentLanguage = (language: string) => {
  document.documentElement.lang = language;
};
syncDocumentLanguage(i18n.language);
i18n.on('languageChanged', syncDocumentLanguage);

export default i18n;
