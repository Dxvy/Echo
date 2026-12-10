import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import type { i18n as I18n } from 'i18next';
import { afterEach, beforeAll } from 'vitest';

// Component tests assert the French copy, whatever the machine locale.
// Pure tests (src/core, workers, store) run in the node environment, without i18n or a DOM.
let i18n: I18n | undefined;

beforeAll(async () => {
  if (typeof document === 'undefined') return;
  i18n = (await import('../i18n/index.ts')).default;
  await i18n.changeLanguage('fr');
});

afterEach(async () => {
  if (typeof document === 'undefined') return;
  cleanup();
  // A test may switch the language (settings, "clear everything"): restore it for the next one
  if (i18n && i18n.language !== 'fr') await i18n.changeLanguage('fr');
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

// jsdom's Blob has no stream(), which the ZIP reader uses: serve the whole content as one chunk
if (typeof Blob.prototype.stream !== 'function') {
  Blob.prototype.stream = function stream(this: Blob) {
    const content = this.arrayBuffer();
    return new ReadableStream<Uint8Array<ArrayBuffer>>({
      async start(controller) {
        controller.enqueue(new Uint8Array(await content));
        controller.close();
      },
    });
  };
}
