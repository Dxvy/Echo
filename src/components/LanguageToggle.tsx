import { useTranslation } from 'react-i18next';
import { useSettingsStore } from '../store/settingsStore.ts';

// Quick switch between the two languages. Its accessible name comes whole from the target
// language file ("EN · Switch to English"), so that someone who cannot read the current
// language still understands it, and it starts with the visible code (WCAG 2.5.3 Label in
// Name): voice control users can say "EN".
export function LanguageToggle() {
  const { i18n } = useTranslation();
  const update = useSettingsStore((state) => state.update);
  const target = i18n.language === 'fr' ? 'en' : 'fr';

  return (
    <button
      type="button"
      lang={target}
      onClick={() => void update('language', target)}
      className="flex size-touch items-center justify-center rounded-control font-bold hover:bg-surface"
    >
      <span aria-hidden="true">{target.toUpperCase()}</span>
      <span className="sr-only">{i18n.getFixedT(target)('app.languageButton')}</span>
    </button>
  );
}
