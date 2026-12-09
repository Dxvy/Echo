import 'i18next';
import type { resources } from './index.ts';

// Typed translation keys: a missing or misspelled key is a compile error
declare module 'i18next' {
  interface CustomTypeOptions {
    resources: (typeof resources)['fr'];
  }
}
