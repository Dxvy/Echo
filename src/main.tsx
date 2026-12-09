import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import './i18n/index.ts';
import { App } from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { CrashScreen } from './components/UpdateBanner.tsx';
import { useImportStore } from './store/importStore.ts';
import { useSettingsStore } from './store/settingsStore.ts';
import { useUpdateStore } from './store/updateStore.ts';
import { useWhitelistStore } from './store/whitelistStore.ts';

// Read once from IndexedDB at startup: preferences, the whitelist, and the latest export
// (or the built-in demo with ?demo=1)
void useSettingsStore.getState().load();
void useWhitelistStore.getState().load();
void useImportStore
  .getState()
  .start({ demo: new URLSearchParams(window.location.search).has('demo') });

// A new version is offered, never forced: the user picks the moment to reload
const updateServiceWorker = registerSW({
  onNeedRefresh: () => {
    useUpdateStore.getState().offerUpdate(() => void updateServiceWorker(true));
  },
});

// A lazily loaded file of this version is gone (a new deployment happened meanwhile)
window.addEventListener('vite:preloadError', () => {
  useUpdateStore.getState().reportChunkFailure();
});

const root = document.getElementById('root');
if (!root) throw new Error('Root element #root not found');

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary fallback={<CrashScreen />}>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
