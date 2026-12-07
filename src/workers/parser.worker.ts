// Web Worker entry point: parsing never blocks the main thread, even for large exports
import type { ParseRequest } from './protocol.ts';
import { runParse } from './runParse.ts';

const TRUSTED_ORIGINS = new Set([self.location.origin]);

self.addEventListener('message', (event: MessageEvent<ParseRequest>) => {
  if (!event.origin || !TRUSTED_ORIGINS.has(event.origin)) {
    return;
  }

  void runParse(event.data.files, (message) => {
    self.postMessage(message);
  });
});
