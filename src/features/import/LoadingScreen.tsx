import { useTranslation } from 'react-i18next';
import { buttonClass } from '../../components/button.ts';
import { Logo } from '../../components/Logo.tsx';
import { useFocusOnMount } from '../../components/useFocusOnMount.ts';

interface LoadingScreenProps {
  /** Ratio from 0 to 1 reported by the parser worker */
  progress: number;
  /** The export is being saved to the history */
  saving?: boolean;
  /** Stops the analysis (terminates the worker) and goes back home */
  onCancel: () => void;
}

export function LoadingScreen({ progress, saving = false, onCancel }: LoadingScreenProps) {
  const { t } = useTranslation();
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const percent = Math.round(progress * 100);
  let step = t('loading.stepComparing');
  if (saving) step = t('loading.stepSaving');
  else if (progress === 0) step = t('loading.stepOpening');
  else if (progress < 1) step = t('loading.stepReading');

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-6 px-4 py-12 text-center">
      <span className="flex size-40 items-center justify-center rounded-full bg-surface">
        <Logo animated className="h-24 w-18 text-primary" />
      </span>
      <div className="flex flex-col gap-2">
        <h1 ref={heading} tabIndex={-1} className="text-3xl font-bold">
          {t('loading.title')}
        </h1>
        <p className="text-lg text-muted">{t('loading.subtitle')}</p>
      </div>

      <div className="flex w-full flex-col gap-2">
        <div
          role="progressbar"
          aria-label={t('loading.progressLabel')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-valuetext={`${step} ${t('loading.percent', { value: percent })}`}
          className="h-4 w-full overflow-hidden rounded-full border border-border bg-surface"
        >
          <div
            className="h-full bg-primary transition-[width]"
            style={{ width: `${String(percent)}%` }}
          />
        </div>
        <div className="flex justify-between text-muted">
          <span>{step}</span>
          <span className="font-bold text-text">{t('loading.percent', { value: percent })}</span>
        </div>
      </div>

      {saving ? null : (
        <button type="button" className={buttonClass('secondary')} onClick={onCancel}>
          {t('loading.cancel')}
        </button>
      )}
      <p className="text-sm text-muted">{t('loading.offline')}</p>
    </main>
  );
}
