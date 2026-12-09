import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { buttonClass } from '../../components/button.ts';
import { ConfirmButton } from '../../components/ConfirmButton.tsx';
import { downloadFile } from '../../components/download.ts';
import { FilePickerButton } from '../../components/FilePickerButton.tsx';
import { Icon } from '../../components/Icon.tsx';
import { Sheet } from '../../components/Sheet.tsx';
import { PRIVACY_URL, SOURCE_CODE_URL } from '../../config.ts';
import { LANGUAGES, TEXT_SIZES, THEMES, type Language } from '../../core/settings.ts';
import { isStoragePersisted } from '../../db/persistence.ts';
import { useHistoryStore } from '../../store/historyStore.ts';
import { useSettingsStore } from '../../store/settingsStore.ts';

interface SettingsPanelProps {
  onClose: () => void;
}

// Text size options are shown at their own size, as in the mockup
const SIZE_PREVIEW = { normal: 'text-base', large: 'text-xl', 'x-large': 'text-2xl' } as const;

// Spec 5 bis: theme, text size and language, stored on this device; plus the user's data
export function SettingsPanel({ onClose }: SettingsPanelProps) {
  const { t } = useTranslation();
  const { theme, textSize, language, update } = useSettingsStore();
  const { snapshots, load, clearAll, createBackupFile, restore } = useHistoryStore();
  const [persisted, setPersisted] = useState<boolean>();
  const [message, setMessage] = useState('');

  useEffect(() => {
    void load();
    void isStoragePersisted().then(setPersisted);
  }, [load]);

  const backup = async () => {
    const { name, blob } = await createBackupFile();
    downloadFile(blob, name);
    setMessage(t('history.backupDone'));
  };

  const restoreFrom = async (file: File) => {
    const outcome = await restore(file);
    setMessage(
      outcome.ok
        ? t('history.restoreDone', { ...outcome.restored })
        : t(`history.restoreError.${outcome.code}`),
    );
  };

  return (
    <Sheet title={t('settings.title')} closeLabel={t('settings.close')} onClose={onClose}>
      <OptionGroup legend={t('settings.theme')} columns={2}>
        {THEMES.map((value) => (
          <Option
            key={value}
            name="theme"
            checked={theme === value}
            onChange={() => void update('theme', value)}
          >
            {t(`settings.themes.${value}`)}
          </Option>
        ))}
      </OptionGroup>

      <OptionGroup legend={t('settings.textSize')} columns={1}>
        {TEXT_SIZES.map((value) => (
          <Option
            key={value}
            name="textSize"
            checked={textSize === value}
            onChange={() => void update('textSize', value)}
            className={SIZE_PREVIEW[value]}
          >
            {t(`settings.textSizes.${value}`)}
          </Option>
        ))}
      </OptionGroup>

      <label className="flex flex-col gap-2">
        <span className="text-xl font-bold">{t('settings.language')}</span>
        <select
          value={language ?? 'system'}
          onChange={(event) => {
            const value = event.target.value;
            void update('language', value === 'system' ? undefined : (value as Language));
          }}
          className="min-h-touch rounded-control border-(length:--border-width) border-border bg-bg px-3"
        >
          <option value="system">{t('settings.languages.system')}</option>
          {LANGUAGES.map((value) => (
            // Each language is written in itself
            <option key={value} value={value} lang={value}>
              {t(`settings.languages.${value}`)}
            </option>
          ))}
        </select>
      </label>

      <section className="flex flex-col gap-3">
        <h3 className="text-xl font-bold">{t('settings.data')}</h3>
        {snapshots ? (
          <p className="text-muted">
            {persisted === undefined
              ? t('settings.dataCount', { count: snapshots.length })
              : t('settings.dataSummary', {
                  exports: t('settings.dataCount', { count: snapshots.length }),
                  storage: persisted ? t('settings.persisted') : t('settings.notPersisted'),
                })}
          </p>
        ) : null}
        <button
          type="button"
          className={buttonClass('quiet', 'justify-start')}
          onClick={() => void backup()}
        >
          <Icon name="download" className="size-5 text-primary" />
          {t('settings.backup')}
        </button>
        <FilePickerButton
          variant="quiet"
          accept=".json,application/json"
          multiple={false}
          inputTestId="backup-input"
          className="justify-start"
          onFiles={([file]) => {
            if (file) void restoreFrom(file);
          }}
        >
          <Icon name="upload" className="size-5 text-primary" />
          {t('settings.restore')}
        </FilePickerButton>
        <ConfirmButton
          confirmLabel={t('history.confirmClear')}
          cancelLabel={t('history.cancel')}
          onConfirm={() => void clearAll()}
          className="justify-start bg-one-way-tint"
        >
          <Icon name="trash" className="size-5" />
          {t('settings.clearAll')}
        </ConfirmButton>
        <p role="status" className="min-h-6 font-bold">
          {message}
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-xl font-bold">{t('settings.about')}</h3>
        <a
          href={PRIVACY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline underline-offset-2"
        >
          {t('settings.privacy')}
        </a>
        <a
          href={SOURCE_CODE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline underline-offset-2"
        >
          {t('settings.sourceCode')}
        </a>
        <p className="text-muted">{t('settings.version', { version: __APP_VERSION__ })}</p>
        <p className="text-muted">{t('app.disclaimer')}</p>
      </section>
    </Sheet>
  );
}

// React.lazy expects a default export
export default SettingsPanel;

function OptionGroup({
  legend,
  columns,
  children,
}: {
  legend: string;
  columns: 1 | 2;
  children: ReactNode;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-xl font-bold">{legend}</legend>
      <div className={`grid gap-3 ${columns === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {children}
      </div>
    </fieldset>
  );
}

interface OptionProps {
  name: string;
  checked: boolean;
  onChange: () => void;
  className?: string;
  children: ReactNode;
}

// A native radio button in a card: keyboard arrows, labels and states come for free
function Option({ name, checked, onChange, className, children }: OptionProps) {
  return (
    <label
      className={`flex min-h-touch cursor-pointer items-center gap-3 rounded-card border-(length:--border-width) px-4 py-3 ${
        checked
          ? 'border-primary bg-primary-tint font-bold text-primary'
          : 'border-border-subtle hover:bg-surface'
      } ${className ?? ''}`}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        className="size-5 shrink-0 accent-primary"
      />
      {children}
    </label>
  );
}
