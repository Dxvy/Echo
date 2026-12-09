import type { ParseOutcome, ParseRequest, WorkerMessage } from './protocol.ts';

/** Beyond this, the analysis is stopped: a normal export takes a few seconds on a phone */
export const PARSE_TIMEOUT_MS = 60_000;

interface ParseInWorkerOptions {
  onProgress?: (ratio: number) => void;
  /** Aborting stops the worker at once (the "Cancel" button) */
  signal?: AbortSignal;
  timeoutMs?: number;
}

// Main-thread side: runs one parse in a fresh worker and resolves with its outcome (never rejects).
// The worker is always terminated: after a result, an error, a timeout or a cancellation.
export function parseInWorker(
  files: File[],
  { onProgress, signal, timeoutMs = PARSE_TIMEOUT_MS }: ParseInWorkerOptions = {},
): Promise<ParseOutcome> {
  const worker = new Worker(new URL('./parser.worker.ts', import.meta.url), { type: 'module' });
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onAbort: (() => void) | undefined;

  return new Promise<ParseOutcome>((resolve) => {
    if (signal?.aborted) {
      resolve({ ok: false, cancelled: true });
      return;
    }
    onAbort = () => {
      resolve({ ok: false, cancelled: true });
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    timer = setTimeout(() => {
      resolve({ ok: false, error: { code: 'TIMEOUT', missing: [] } });
    }, timeoutMs);

    worker.addEventListener('message', (event: MessageEvent<WorkerMessage>) => {
      const message = event.data;
      if (message.type === 'progress') onProgress?.(message.ratio);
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
    clearTimeout(timer);
    if (onAbort) signal?.removeEventListener('abort', onAbort);
    worker.terminate();
  });
}
