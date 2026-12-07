import type { ParseOutcome, ParseRequest, WorkerMessage } from './protocol.ts';

// Main-thread side: runs one parse in a fresh worker and resolves with its outcome (never rejects)
export function parseInWorker(
  files: File[],
  onProgress: (ratio: number) => void = () => undefined,
): Promise<ParseOutcome> {
  const worker = new Worker(new URL('./parser.worker.ts', import.meta.url), { type: 'module' });

  return new Promise<ParseOutcome>((resolve) => {
    worker.addEventListener('message', (event: MessageEvent<WorkerMessage>) => {
      const message = event.data;
      if (message.type === 'progress') onProgress(message.ratio);
      else if (message.type === 'done') resolve({ ok: true, data: message.result });
      else resolve({ ok: false, error: message.error });
    });
    // The worker script failed to load or threw outside runParse
    worker.addEventListener('error', () => {
      resolve({ ok: false, error: { code: 'UNEXPECTED', missing: [] } });
    });

    const request: ParseRequest = { files };
    worker.postMessage(request);
  }).finally(() => {
    worker.terminate();
  });
}
