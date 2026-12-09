import { Trans, useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon.tsx';
import { Sheet } from '../../components/Sheet.tsx';
import { INSTAGRAM_EXPORT_URL } from '../../config.ts';
import { TUTORIAL_IMAGES, TUTORIAL_STEPS } from './tutorialImages.ts';

// Explicit keys keep the translations type-checked
const STEP_KEYS = {
  1: { text: 'tutorial.step1', alt: 'tutorial.imageAlt1' },
  2: { text: 'tutorial.step2', alt: 'tutorial.imageAlt2' },
  3: { text: 'tutorial.step3', alt: 'tutorial.imageAlt3' },
  4: { text: 'tutorial.step4', alt: 'tutorial.imageAlt4' },
} as const;

// The 4 export steps. Texts live in the i18n files: Instagram renames its menus from time to
// time, and they can then be fixed without touching the code.
function TutorialSteps() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-5">
      <ol className="flex flex-col gap-5">
        {TUTORIAL_STEPS.map((step) => {
          const image = TUTORIAL_IMAGES[step];
          return (
            <li key={step} className="grid grid-cols-[2.75rem_minmax(0,1fr)] items-start gap-4">
              <span
                aria-hidden="true"
                className="flex size-11 items-center justify-center rounded-full bg-primary text-lg font-bold text-on-primary"
              >
                {step}
              </span>
              <div className="flex flex-col gap-3 pt-2 text-lg">
                <p>
                  <Trans i18nKey={STEP_KEYS[step].text} components={{ strong: <strong /> }} />
                </p>
                {/* Screenshot slot: shown once a capture is listed in tutorialImages.ts */}
                {image ? (
                  <img
                    src={`${import.meta.env.BASE_URL}${image}`}
                    alt={t(STEP_KEYS[step].alt)}
                    loading="lazy"
                    className="w-full rounded-card border border-border-subtle"
                  />
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
      <a
        href={INSTAGRAM_EXPORT_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t('tutorial.openLabel')}
        className="flex min-h-touch items-center justify-center gap-2 rounded-card bg-surface px-4 py-3 text-center font-bold text-primary underline-offset-2 hover:underline"
      >
        {t('tutorial.open')}
        <Icon name="external" className="size-5 shrink-0" />
      </a>
      <p className="text-sm text-muted">{t('tutorial.note')}</p>
    </div>
  );
}

/** On the home screen, below the drop zone: collapsible, open by default */
export function Tutorial() {
  const { t } = useTranslation();
  return (
    <details open className="group flex flex-col gap-5">
      <summary className="flex min-h-touch cursor-pointer list-none items-center justify-between gap-3 rounded-control [&::-webkit-details-marker]:hidden">
        <h2 className="text-2xl font-bold">{t('tutorial.title')}</h2>
        <Icon
          name="chevron"
          className="size-6 shrink-0 transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="pt-4">
        <TutorialSteps />
      </div>
    </details>
  );
}

/** The same steps over the current screen (error screen, "export again" banner) */
export function TutorialSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Sheet title={t('tutorial.dialogTitle')} closeLabel={t('tutorial.close')} onClose={onClose}>
      <TutorialSteps />
    </Sheet>
  );
}
