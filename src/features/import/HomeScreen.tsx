import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BrandHeader } from '../../components/BrandHeader.tsx';
import { buttonClass } from '../../components/button.ts';
import { FilePickerButton } from '../../components/FilePickerButton.tsx';
import { Icon } from '../../components/Icon.tsx';
import { LanguageToggle } from '../../components/LanguageToggle.tsx';
import { SettingsButton } from '../../components/SettingsButton.tsx';
import { useFocusOnMount } from '../../components/useFocusOnMount.ts';
import { SOURCE_CODE_URL } from '../../config.ts';
import type { RestoreOutcome } from '../../store/historyStore.ts';
import { DropZone } from './DropZone.tsx';
import { Tutorial } from './Tutorial.tsx';

interface HomeScreenProps {
  onFiles: (files: File[]) => void;
  onDemo: () => void;
  /** Restores an Echo backup (new device); on success the app opens the latest export */
  onRestore: (file: File) => Promise<RestoreOutcome>;
  /** An Echo backup was dropped instead of an export: offer to restore it */
  pendingBackup?: File | undefined;
  onDismissBackup: () => void;
  /** Back from another screen (new import, cancel, clear everything): focus the heading */
  focusHeading?: boolean;
}

export function HomeScreen({
  onFiles,
  onDemo,
  onRestore,
  pendingBackup,
  onDismissBackup,
  focusHeading = false,
}: HomeScreenProps) {
  const { t } = useTranslation();
  const heading = useRef<HTMLHeadingElement>(null);
  // Not on a fresh visit: screen readers then start at the top of the page as usual
  useEffect(() => {
    if (focusHeading) heading.current?.focus();
  }, [focusHeading]);
  const [restoreError, setRestoreError] = useState('');

  const restore = (file: File) => {
    setRestoreError('');
    void onRestore(file).then((outcome) => {
      if (!outcome.ok) setRestoreError(t(`history.restoreError.${outcome.code}`));
    });
  };

  return (
    <>
      <BrandHeader
        actions={
          <div className="flex gap-2">
            <LanguageToggle />
            <SettingsButton />
          </div>
        }
      />
      <main className="mx-auto flex max-w-xl flex-col gap-6 px-4 pt-8 pb-12">
        <div className="flex flex-col gap-3">
          <h1 ref={heading} tabIndex={-1} className="text-3xl font-bold">
            {t('home.title')}
          </h1>
          <p className="text-lg text-muted">{t('home.intro')}</p>
        </div>

        {pendingBackup ? (
          <BackupProposal
            file={pendingBackup}
            onRestore={() => {
              restore(pendingBackup);
            }}
            onCancel={() => {
              setRestoreError('');
              onDismissBackup();
            }}
          />
        ) : (
          <DropZone onFiles={onFiles} />
        )}

        <div className="flex flex-col items-center gap-1">
          <button type="button" className={buttonClass('secondary', 'w-full')} onClick={onDemo}>
            {t('home.demo')}
          </button>
          {/* Discreet text link: restoring is rare (new device, cleared browser) */}
          <FilePickerButton
            variant="quiet"
            accept=".json,application/json"
            multiple={false}
            inputTestId="backup-input"
            className="border-transparent bg-transparent font-normal text-primary underline underline-offset-2 hover:bg-transparent"
            onFiles={([file]) => {
              if (file) restore(file);
            }}
          >
            {t('home.restore')}
          </FilePickerButton>
          <p role="status" className="text-center font-bold">
            {restoreError}
          </p>
        </div>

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

        <Tutorial />
      </main>
      <footer className="px-4 pb-8 text-center text-sm text-muted">{t('app.disclaimer')}</footer>
    </>
  );
}

interface BackupProposalProps {
  file: File;
  onRestore: () => void;
  onCancel: () => void;
}

// Takes the place of the drop zone; focus moves here so the question is read out
function BackupProposal({ file, onRestore, onCancel }: BackupProposalProps) {
  const { t } = useTranslation();
  const heading = useFocusOnMount<HTMLHeadingElement>();
  return (
    <section
      aria-labelledby="backup-proposal-title"
      className="flex flex-col gap-4 rounded-card border-(length:--border-width) border-primary bg-primary-tint p-6"
    >
      <h2 id="backup-proposal-title" ref={heading} tabIndex={-1} className="text-xl font-bold">
        {t('home.backupDetectedTitle')}
      </h2>
      <p>{t('home.backupDetected', { name: file.name })}</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" className={buttonClass('primary')} onClick={onRestore}>
          {t('home.restoreBackup')}
        </button>
        <button type="button" className={buttonClass('secondary')} onClick={onCancel}>
          {t('home.cancel')}
        </button>
      </div>
    </section>
  );
}
