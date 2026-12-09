import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { buttonClass } from '../../components/button.ts';
import { FilePickerButton } from '../../components/FilePickerButton.tsx';
import { Icon } from '../../components/Icon.tsx';
import { useFocusOnMount } from '../../components/useFocusOnMount.ts';
import { REPORT_FORMAT_URL } from '../../config.ts';
import type { ImportErrorInfo } from '../../workers/protocol.ts';
import { TutorialSheet } from './Tutorial.tsx';

interface ErrorScreenProps {
  error: ImportErrorInfo;
  onFiles: (files: File[]) => void;
  onHome: () => void;
}

// Each message says what happened and what to do next
export function ErrorScreen({ error, onFiles, onHome }: ErrorScreenProps) {
  const { t, i18n } = useTranslation();
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const { code } = error;

  const files = new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(
    error.missing.map((list) => t(`error.files.${list}`)),
  );
  const file = error.file?.split('/').pop() ?? '';
  // TOO_LARGE: "250 Mo" / "250 MB"
  const size = new Intl.NumberFormat(i18n.language, {
    style: 'unit',
    unit: 'megabyte',
    maximumFractionDigits: 0,
  }).format((error.bytes ?? 0) / 1_000_000);
  const canReport = code === 'UNKNOWN_FORMAT' || code === 'UNEXPECTED';

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-12">
      <section className="flex flex-col gap-4 rounded-card border-(length:--border-width) border-one-way bg-one-way-tint p-6">
        <div className="flex items-center gap-3">
          <Icon name="warning" className="size-8 shrink-0 text-one-way" />
          <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold">
            {t(`error.${code}.title`)}
          </h1>
        </div>
        <p className="text-lg">{t(`error.${code}.body`, { files, file, size })}</p>
        {canReport ? (
          <a
            href={REPORT_FORMAT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-primary underline underline-offset-2"
          >
            {t('error.report')}
          </a>
        ) : null}
      </section>

      {code === 'HTML_EXPORT' ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-xl font-bold">{t('error.fixTitle')}</h2>
          <ol className="list-decimal space-y-2 ps-6 text-lg">
            <li>{t('error.HTML_EXPORT.step1')}</li>
            <li>{t('error.HTML_EXPORT.step2')}</li>
            <li>{t('error.HTML_EXPORT.step3')}</li>
          </ol>
        </section>
      ) : null}

      <div className="flex flex-col gap-3">
        <button
          type="button"
          className={buttonClass('primary', 'w-full')}
          onClick={() => {
            setTutorialOpen(true);
          }}
        >
          {t('error.reviewTutorial')}
        </button>
        <FilePickerButton onFiles={onFiles} variant="secondary" className="w-full">
          {t('error.chooseAnother')}
        </FilePickerButton>
        <button type="button" className={buttonClass('quiet', 'w-full')} onClick={onHome}>
          {t('error.backHome')}
        </button>
      </div>
      {tutorialOpen ? (
        <TutorialSheet
          onClose={() => {
            setTutorialOpen(false);
          }}
        />
      ) : null}
    </main>
  );
}
