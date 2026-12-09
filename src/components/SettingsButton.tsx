import { lazy, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from './Icon.tsx';
import { LazyBoundary } from './LazyBoundary.tsx';

// Loaded on demand: the settings code stays out of the initial bundle
const SettingsPanel = lazy(() => import('../features/settings/SettingsPanel.tsx'));

export function SettingsButton() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-label={t('app.settings')}
        onClick={() => {
          setOpen(true);
        }}
        className="flex size-touch items-center justify-center rounded-control border-(length:--border-width) border-border-subtle hover:bg-surface"
      >
        <Icon name="settings" />
      </button>
      <LazyBoundary>
        {open ? (
          <SettingsPanel
            onClose={() => {
              setOpen(false);
            }}
          />
        ) : null}
      </LazyBoundary>
    </>
  );
}
