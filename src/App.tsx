import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { compare } from './core/compare.ts';
import { ErrorScreen } from './features/import/ErrorScreen.tsx';
import { HomeScreen } from './features/import/HomeScreen.tsx';
import { LoadingScreen } from './features/import/LoadingScreen.tsx';
import { ResultsScreen } from './features/results/ResultsScreen.tsx';
import { UpdateBanner } from './components/UpdateBanner.tsx';
import { useHistoryStore } from './store/historyStore.ts';
import { useImportStore } from './store/importStore.ts';

// Restoring from the home screen (new device): merge the backup, then open the latest export
async function restoreFromHome(file: File) {
  const outcome = await useHistoryStore.getState().restore(file);
  if (outcome.ok) await useImportStore.getState().openLatest();
  return outcome;
}

// Two screens, no router: the import phase decides what is shown
export function App() {
  const { t } = useTranslation();
  const phase = useImportStore((state) => state.phase);
  const importFiles = useImportStore((state) => state.importFiles);
  const loadDemo = useImportStore((state) => state.loadDemo);
  const reset = useImportStore((state) => state.reset);
  const cancelImport = useImportStore((state) => state.cancelImport);

  const onFiles = (files: File[]) => void importFiles(files);
  const comparison = useMemo(
    () => (phase.status === 'ready' ? compare(phase.data.followers, phase.data.following) : null),
    [phase],
  );

  // Lives outside the screens so screen readers announce every change of phase
  let announcement = '';
  if (phase.status === 'loading') announcement = t('loading.title');
  else if (phase.status === 'error') announcement = t(`error.${phase.error.code}.title`);
  else if (comparison) {
    announcement = t('results.announce', {
      notFollowingBack: comparison.notFollowingBack.length,
      mutuals: comparison.mutuals.length,
      fans: comparison.fans.length,
    });
  }

  return (
    <>
      <UpdateBanner />
      {/* "starting": the saved history is being read, show nothing rather than a flash of Home */}
      {phase.status === 'idle' ? (
        <HomeScreen
          onFiles={onFiles}
          onDemo={loadDemo}
          onRestore={restoreFromHome}
          pendingBackup={phase.backup}
          onDismissBackup={reset}
          focusHeading={phase.returning ?? false}
        />
      ) : null}
      {phase.status === 'loading' ? (
        <LoadingScreen progress={phase.progress} saving={phase.saving} onCancel={cancelImport} />
      ) : null}
      {phase.status === 'error' ? (
        <ErrorScreen error={phase.error} onFiles={onFiles} onHome={reset} />
      ) : null}
      {phase.status === 'ready' && comparison ? (
        <ResultsScreen
          // A new key per export resets tabs, search and filters
          key={phase.snapshotId ?? phase.source}
          comparison={comparison}
          isDemo={phase.source === 'demo'}
          exportedAt={phase.exportedAt}
          unsaved={phase.unsaved}
          onNewImport={reset}
        />
      ) : null}
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </>
  );
}
