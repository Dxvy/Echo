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
