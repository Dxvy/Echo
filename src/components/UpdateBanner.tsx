import { useTranslation } from 'react-i18next';
import { reloadApp, useUpdateStore } from '../store/updateStore.ts';
import { buttonClass } from './button.ts';

// Shown over every screen: a new version is ready (offered), or the running one lost a file
// after a deployment (a reload is needed). Either way, saved results stay on the device.
export function UpdateBanner() {
  const { t } = useTranslation();
  const { needRefresh, chunkFailed, dismiss } = useUpdateStore();
  if (!needRefresh && !chunkFailed) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 z-30 flex flex-wrap items-center justify-center gap-3 border-b-(length:--border-width) border-primary bg-primary-tint px-4 py-3 text-center"
    >
      <p className="font-bold">{chunkFailed ? t('update.chunkFailed') : t('update.available')}</p>
      <div className="flex gap-2">
        <button type="button" className={buttonClass('primary')} onClick={reloadApp}>
          {chunkFailed ? t('update.reload') : t('update.apply')}
        </button>
        {chunkFailed ? null : (
          <button type="button" className={buttonClass('quiet')} onClick={dismiss}>
            {t('update.later')}
          </button>
        )}
      </div>
    </div>
  );
}

/** Last resort when the whole app failed to render: data saved on the device is safe */
export function CrashScreen() {
  const { t } = useTranslation();
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-6 px-4 text-center">
      <h1 className="text-2xl font-bold">{t('update.crashed')}</h1>
      <button type="button" className={buttonClass('primary')} onClick={reloadApp}>
        {t('update.reload')}
      </button>
    </main>
  );
}
