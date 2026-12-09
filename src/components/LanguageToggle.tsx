import { useTranslation } from 'react-i18next';
import { useSettingsStore } from '../store/settingsStore.ts';

// Quick switch between the two languages. Its label is written in the target language, so
// that someone who cannot read the current one still understands it. The visible code starts
// the accessible name (WCAG 2.5.3 Label in Name): voice control users can say "EN".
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
      {target.toUpperCase()}
      <span className="sr-only"> · {i18n.getFixedT(target)('app.switchLanguage')}</span>
    </button>
  );
}
