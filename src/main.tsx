import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './i18n/index.ts';
import { useWhitelistStore } from './store/whitelistStore.ts';
import { App } from './App.tsx';

// The whitelist is read once from IndexedDB at startup
void useWhitelistStore.getState().load();

const root = document.getElementById('root');
if (!root) throw new Error('Root element #root not found');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
