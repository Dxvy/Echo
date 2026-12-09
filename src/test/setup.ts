import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeAll } from 'vitest';

// Component tests assert the French copy, whatever the machine locale.
// Pure tests (src/core, workers, store) run in the node environment, without i18n or a DOM.
beforeAll(async () => {
  if (typeof document === 'undefined') return;
  const { default: i18n } = await import('../i18n/index.ts');
  await i18n.changeLanguage('fr');
});

afterEach(() => {
  if (typeof document !== 'undefined') cleanup();
});

// jsdom implements neither modal dialogs nor blob URLs: minimal stand-ins with the same
// observable behavior (open attribute, close event), checked for real in the e2e tests
if (
  typeof HTMLDialogElement !== 'undefined' &&
  typeof HTMLDialogElement.prototype.showModal !== 'function'
) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}

if (typeof URL.createObjectURL !== 'function') {
  URL.createObjectURL = () => 'blob:test';
  URL.revokeObjectURL = () => undefined;
}
