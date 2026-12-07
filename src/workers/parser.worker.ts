// Web Worker entry point: parsing never blocks the main thread, even for large exports
import type { ParseRequest } from './protocol.ts';
import { runParse } from './runParse.ts';

self.addEventListener('message', (event: MessageEvent<ParseRequest>) => {
  void runParse(event.data.files, (message) => {
    self.postMessage(message);
  });
});
