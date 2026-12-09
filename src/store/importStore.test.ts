// @vitest-environment node
import type { ParsedExport } from '../core/types.ts';
import { parseInWorker } from '../workers/parseInWorker.ts';
import type { ParseOutcome } from '../workers/protocol.ts';
import { useImportStore } from './importStore.ts';

vi.mock('../workers/parseInWorker.ts', () => ({ parseInWorker: vi.fn() }));

const parse = vi.mocked(parseInWorker);
const data: ParsedExport = { followers: [{ username: 'ana' }], following: [], extras: {} };
const file = new File(['x'], 'export.zip');

beforeEach(() => {
  useImportStore.getState().reset();
  parse.mockReset();
});

describe('importStore', () => {
  it('goes through loading with progress, then shows the results', async () => {
    const phases: string[] = [];
    const unsubscribe = useImportStore.subscribe(({ phase }) => {
      phases.push(phase.status === 'loading' ? `loading:${String(phase.progress)}` : phase.status);
    });
    parse.mockImplementation((_files, onProgress) => {
      onProgress?.(0.5);
      return Promise.resolve({ ok: true, data });
    });

    await useImportStore.getState().importFiles([file]);
    unsubscribe();

    expect(parse).toHaveBeenCalledWith([file], expect.any(Function));
    expect(phases).toEqual(['loading:0', 'loading:0.5', 'ready']);
    expect(useImportStore.getState().phase).toEqual({ status: 'ready', data, source: 'file' });
  });

  it('shows the error returned by the worker', async () => {
    parse.mockResolvedValue({ ok: false, error: { code: 'HTML_EXPORT', missing: [] } });
    await useImportStore.getState().importFiles([file]);
    expect(useImportStore.getState().phase).toEqual({
      status: 'error',
      error: { code: 'HTML_EXPORT', missing: [] },
    });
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

  it('loads the demo and resets to the home screen', () => {
    useImportStore.getState().loadDemo();
    const { phase } = useImportStore.getState();
    expect(phase.status === 'ready' && phase.source).toBe('demo');

    useImportStore.getState().reset();
    expect(useImportStore.getState().phase).toEqual({ status: 'idle' });
  });
});
