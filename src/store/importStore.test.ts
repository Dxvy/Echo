// @vitest-environment node
import type { ParsedExport, Snapshot } from '../core/types.ts';
import { requestPersistentStorage } from '../db/persistence.ts';
import { latestSnapshot, saveSnapshot } from '../db/snapshotRepository.ts';
import { parseInWorker } from '../workers/parseInWorker.ts';
import type { ParseOutcome } from '../workers/protocol.ts';
import { useImportStore } from './importStore.ts';

vi.mock('../workers/parseInWorker.ts', () => ({ parseInWorker: vi.fn() }));
vi.mock('../db/snapshotRepository.ts', () => ({ saveSnapshot: vi.fn(), latestSnapshot: vi.fn() }));
vi.mock('../db/persistence.ts', () => ({ requestPersistentStorage: vi.fn() }));

const parse = vi.mocked(parseInWorker);
const save = vi.mocked(saveSnapshot);
const latest = vi.mocked(latestSnapshot);
const data: ParsedExport = {
  followers: [{ username: 'ana', timestamp: 100 }],
  following: [],
  extras: {},
};
const stored: Snapshot = { ...data, id: 'saved', exportedAt: 5000, createdAt: 6000 };
const file = new File(['x'], 'export.zip');

beforeEach(() => {
  useImportStore.setState({ phase: { status: 'starting' } });
  parse.mockReset().mockResolvedValue({ ok: true, data });
  save
    .mockReset()
    .mockImplementation((snapshot) => Promise.resolve({ snapshot, created: true, first: false }));
  latest.mockReset().mockResolvedValue(undefined);
  vi.mocked(requestPersistentStorage).mockReset().mockResolvedValue(true);
});

describe('start', () => {
  it('reopens the latest saved export at launch', async () => {
    latest.mockResolvedValue(stored);
    await useImportStore.getState().start();
    expect(useImportStore.getState().phase).toEqual({
      status: 'ready',
      data: stored,
      source: 'history',
      exportedAt: 5000,
      snapshotId: 'saved',
    });
  });

  it('shows the home screen when nothing is saved, or when storage fails', async () => {
    await useImportStore.getState().start();
    expect(useImportStore.getState().phase).toEqual({ status: 'idle' });

    useImportStore.setState({ phase: { status: 'starting' } });
    latest.mockRejectedValue(new Error('blocked'));
    await useImportStore.getState().start();
    expect(useImportStore.getState().phase).toEqual({ status: 'idle' });
  });

  it('never overrides a screen the user already reached', async () => {
    latest.mockResolvedValue(stored);
    const starting = useImportStore.getState().start();
    useImportStore.getState().loadDemo();
    await starting;
    expect(useImportStore.getState().phase).toMatchObject({ source: 'demo' });

    latest.mockRejectedValue(new Error('blocked'));
    await useImportStore.getState().start();
    expect(useImportStore.getState().phase).toMatchObject({ source: 'demo' });
  });
});

describe('start with ?demo=1', () => {
  it('opens the demo directly, without reading the history', async () => {
    latest.mockResolvedValue(stored);
    await useImportStore.getState().start({ demo: true });
    expect(useImportStore.getState().phase).toMatchObject({ status: 'ready', source: 'demo' });
    expect(latest).not.toHaveBeenCalled();
  });
});

describe('cancelImport', () => {
  it('stops the analysis and goes back home, ignoring its late outcome', async () => {
    let finish: (outcome: ParseOutcome) => void = () => undefined;
    let signal: AbortSignal | undefined;
    parse.mockImplementation((_files, options) => {
      signal = options?.signal;
      return new Promise((resolve) => {
        finish = resolve;
      });
    });
    const importing = useImportStore.getState().importFiles([file]);
    await vi.waitFor(() => {
      expect(signal).toBeDefined();
    });

    useImportStore.getState().cancelImport();
    expect(signal?.aborted).toBe(true);
    expect(useImportStore.getState().phase).toEqual({ status: 'idle', returning: true });

    finish({ ok: false, cancelled: true });
    await importing;
    expect(useImportStore.getState().phase).toEqual({ status: 'idle', returning: true });
    expect(save).not.toHaveBeenCalled();
  });

  it('cancels while an Echo backup is being recognized', async () => {
    const backup = new File(['{"format":"echo-backup"}'], 'echo-backup.json');
    const importing = useImportStore.getState().importFiles([backup]);
    useImportStore.getState().cancelImport();
    await importing;
    expect(useImportStore.getState().phase).toEqual({ status: 'idle', returning: true });
  });

  it('reports a timeout as an error the user can retry', async () => {
    parse.mockResolvedValue({ ok: false, error: { code: 'TIMEOUT', missing: [] } });
    await useImportStore.getState().importFiles([file]);
    expect(useImportStore.getState().phase).toEqual({
      status: 'error',
      error: { code: 'TIMEOUT', missing: [] },
    });
  });
});

describe('openLatest', () => {
  it('opens the latest export, and stays put when there is none or storage fails', async () => {
    useImportStore.getState().reset();
    await useImportStore.getState().openLatest();
    expect(useImportStore.getState().phase).toEqual({ status: 'idle', returning: true });

    latest.mockRejectedValue(new Error('blocked'));
    await useImportStore.getState().openLatest();
    expect(useImportStore.getState().phase).toEqual({ status: 'idle', returning: true });

    latest.mockResolvedValue(stored);
    await useImportStore.getState().openLatest();
    expect(useImportStore.getState().phase).toMatchObject({ status: 'ready', snapshotId: 'saved' });
  });
});

describe('importFiles', () => {
  it('parses, saves the snapshot, then shows the results', async () => {
    const steps: string[] = [];
    const unsubscribe = useImportStore.subscribe(({ phase }) => {
      steps.push(
        phase.status === 'loading'
          ? `loading:${String(phase.progress)}${phase.saving ? ':saving' : ''}`
          : phase.status,
      );
    });
    parse.mockImplementation((_files, options) => {
      options?.onProgress?.(0.5);
      return Promise.resolve({ ok: true, data });
    });

    await useImportStore.getState().importFiles([file]);
    unsubscribe();

    expect(steps).toEqual(['loading:0', 'loading:0.5', 'loading:1:saving', 'ready']);
    const saved = save.mock.calls[0]?.[0];
    expect(saved).toMatchObject({ followers: data.followers, exportedAt: 100_000 });
    expect(useImportStore.getState().phase).toEqual({
      status: 'ready',
      data: saved,
      source: 'file',
      exportedAt: 100_000,
      snapshotId: saved?.id,
    });
  });

  it('offers to restore an Echo backup instead of importing it', async () => {
    useImportStore.getState().reset();
    const backup = new File(['{"format":"echo-backup","version":1}'], 'echo-backup.json');
    await useImportStore.getState().importFiles([backup]);

    expect(useImportStore.getState().phase).toEqual({ status: 'idle', backup });
    expect(parse).not.toHaveBeenCalled();
  });

  it('imports a backup-looking file normally when other files come with it', async () => {
    const backup = new File(['{"format":"echo-backup"}'], 'echo-backup.json');
    await useImportStore.getState().importFiles([backup, file]);
    expect(parse).toHaveBeenCalledOnce();
  });

  it('shows the stored copy when the same export was already imported', async () => {
    save.mockResolvedValue({ snapshot: stored, created: false, first: false });
    await useImportStore.getState().importFiles([file]);
    expect(useImportStore.getState().phase).toMatchObject({
      snapshotId: 'saved',
      exportedAt: 5000,
    });
  });

  it('asks for persistent storage at the first import only', async () => {
    save.mockImplementationOnce((snapshot) =>
      Promise.resolve({ snapshot, created: true, first: true }),
    );
    await useImportStore.getState().importFiles([file]);
    await useImportStore.getState().importFiles([file]);
    expect(requestPersistentStorage).toHaveBeenCalledOnce();
  });

  it('still shows the results when the history cannot be saved', async () => {
    save.mockRejectedValue(new Error('quota'));
    await useImportStore.getState().importFiles([file]);
    const { phase } = useImportStore.getState();
    expect(phase).toMatchObject({ status: 'ready', source: 'file', exportedAt: 100_000 });
    expect(phase.status === 'ready' && phase.snapshotId).toBeUndefined();
    // Kept in memory so the results screen can offer a backup file
    expect(phase.status === 'ready' && phase.unsaved).toMatchObject({
      exportedAt: 100_000,
      followers: data.followers,
    });
  });

  it('shows the error returned by the worker, without saving anything', async () => {
    parse.mockResolvedValue({ ok: false, error: { code: 'HTML_EXPORT', missing: [] } });
    await useImportStore.getState().importFiles([file]);
    expect(useImportStore.getState().phase).toEqual({
      status: 'error',
      error: { code: 'HTML_EXPORT', missing: [] },
    });
    expect(save).not.toHaveBeenCalled();
  });

  it('ignores an empty selection and a second import while one is running', async () => {
    await useImportStore.getState().importFiles([]);
    expect(parse).not.toHaveBeenCalled();

    let finish: (outcome: ParseOutcome) => void = () => undefined;
    parse.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const first = useImportStore.getState().importFiles([file]);
    await useImportStore.getState().importFiles([file]);
    finish({ ok: true, data });
    await first;
    expect(parse).toHaveBeenCalledTimes(1);
  });
});

describe('demo and reset', () => {
  it('loads the demo without saving it, then resets to the home screen', () => {
    useImportStore.getState().loadDemo();
    const { phase } = useImportStore.getState();
    expect(phase.status === 'ready' && phase.source).toBe('demo');
    expect(save).not.toHaveBeenCalled();

    useImportStore.getState().reset();
    expect(useImportStore.getState().phase).toEqual({ status: 'idle', returning: true });
  });
});
