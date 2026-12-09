import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './i18n/index.ts';
import { useImportStore } from './store/importStore.ts';
import { useWhitelistStore } from './store/whitelistStore.ts';
import { App } from './App.tsx';

// Read once from IndexedDB at startup: the whitelist, and the latest export to reopen
void useWhitelistStore.getState().load();
void useImportStore.getState().start();

const root = document.getElementById('root');
if (!root) throw new Error('Root element #root not found');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
