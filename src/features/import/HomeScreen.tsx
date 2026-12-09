import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BrandHeader } from '../../components/BrandHeader.tsx';
import { buttonClass } from '../../components/button.ts';
import { FilePickerButton } from '../../components/FilePickerButton.tsx';
import { Icon } from '../../components/Icon.tsx';
import { SOURCE_CODE_URL } from '../../config.ts';
import type { RestoreOutcome } from '../../store/historyStore.ts';
import { DropZone } from './DropZone.tsx';

interface HomeScreenProps {
  onFiles: (files: File[]) => void;
  onDemo: () => void;
  /** Restores an Echo backup (new device); on success the app opens the latest export */
  onRestore: (file: File) => Promise<RestoreOutcome>;
}

export function HomeScreen({ onFiles, onDemo, onRestore }: HomeScreenProps) {
  const { t } = useTranslation();
  const [restoreError, setRestoreError] = useState('');

  return (
    <>
      <BrandHeader />
      <main className="mx-auto flex max-w-xl flex-col gap-6 px-4 pt-8 pb-12">
        <div className="flex flex-col gap-3">
          <h1 className="text-3xl font-bold">{t('home.title')}</h1>
          <p className="text-lg text-muted">{t('home.intro')}</p>
        </div>

        <DropZone onFiles={onFiles} />

        <button type="button" className={buttonClass('secondary', 'w-full')} onClick={onDemo}>
          {t('home.demo')}
        </button>

        <p className="flex gap-3 rounded-card bg-mutual-tint p-4">
          <Icon name="lock" className="mt-0.5 size-6 shrink-0 text-mutual" />
          <span>
            {t('home.trust')}{' '}
            <a
              href={SOURCE_CODE_URL}
              className="font-bold text-primary underline underline-offset-2"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('home.sourceCode')}
            </a>
          </span>
        </p>

        <div className="flex flex-col items-center gap-1 text-center">
          <span className="text-muted">{t('home.restoreQuestion')}</span>
          <FilePickerButton
            variant="quiet"
            accept=".json,application/json"
            multiple={false}
            inputTestId="backup-input"
            className="border-transparent text-primary underline underline-offset-2"
            onFiles={([file]) => {
              if (!file) return;
              void onRestore(file).then((outcome) => {
                setRestoreError(outcome.ok ? '' : t(`history.restoreError.${outcome.code}`));
              });
            }}
          >
            {t('home.restore')}
          </FilePickerButton>
          <p role="status" className="font-bold">
            {restoreError}
          </p>
        </div>
      </main>
      <footer className="px-4 pb-8 text-center text-sm text-muted">{t('app.disclaimer')}</footer>
    </>
  );
}
