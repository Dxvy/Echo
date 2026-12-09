// Web Worker entry point: parsing never blocks the main thread, even for large exports.
// No origin check: unlike a window, a dedicated worker can only receive messages from the
// page that created it, and those arrive with an empty event.origin. Validate the payload instead.
import { isParseRequest } from './protocol.ts';
import { runParse } from './runParse.ts';

self.addEventListener('message', (event: MessageEvent<unknown>) => {
  if (!isParseRequest(event.data)) return;
  void runParse(event.data.files, (message) => {
    self.postMessage(message);
  });
});
