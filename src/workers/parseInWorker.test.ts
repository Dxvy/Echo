// @vitest-environment node
import type { ParsedExport } from '../core/types.ts';
import { parseInWorker } from './parseInWorker.ts';
import type { ParseRequest, WorkerMessage } from './protocol.ts';

const result: ParsedExport = { followers: [{ username: 'ana' }], following: [], extras: {} };

// Minimal stand-in for a Worker: replays a script of events when it receives the request
class FakeWorker extends EventTarget {
  static script: (WorkerMessage | 'crash')[] = [];
  static last: FakeWorker | undefined;
  received: ParseRequest | undefined;
  terminated = false;

  constructor() {
    super();
    FakeWorker.last = this;
  }

  postMessage(request: ParseRequest) {
    this.received = request;
    queueMicrotask(() => {
      for (const step of FakeWorker.script) {
        this.dispatchEvent(
          step === 'crash' ? new Event('error') : new MessageEvent('message', { data: step }),
        );
      }
    });
  }

  terminate() {
    this.terminated = true;
  }
}

beforeEach(() => {
  vi.stubGlobal('Worker', FakeWorker);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('parseInWorker', () => {
  it('sends the files, relays progress and resolves with the result', async () => {
    FakeWorker.script = [
      { type: 'progress', ratio: 0 },
      { type: 'progress', ratio: 1 },
      { type: 'done', result },
    ];
    const files = [new File(['{}'], 'following.json')];
    const progress: number[] = [];

    const outcome = await parseInWorker(files, (ratio) => progress.push(ratio));

    expect(outcome).toEqual({ ok: true, data: result });
    expect(progress).toEqual([0, 1]);
    expect(FakeWorker.last?.received).toEqual({ files });
    expect(FakeWorker.last?.terminated).toBe(true);
  });

  it('resolves with the parse error', async () => {
    FakeWorker.script = [{ type: 'error', error: { code: 'HTML_EXPORT', missing: [] } }];
    expect(await parseInWorker([])).toEqual({
      ok: false,
      error: { code: 'HTML_EXPORT', missing: [] },
    });
  });

  it('turns a worker crash into an unexpected error', async () => {
    FakeWorker.script = ['crash'];
    expect(await parseInWorker([])).toEqual({
      ok: false,
      error: { code: 'UNEXPECTED', missing: [] },
    });
    expect(FakeWorker.last?.terminated).toBe(true);
  });
});
