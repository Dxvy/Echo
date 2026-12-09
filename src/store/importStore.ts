import { create } from 'zustand';
import { createDemoExport } from '../core/demo.ts';
import type { ParsedExport } from '../core/types.ts';
import { parseInWorker } from '../workers/parseInWorker.ts';
import type { ImportErrorInfo } from '../workers/protocol.ts';

// Which screen to show: Home (idle), Loading, Error or Results (ready)
export type ImportPhase =
  | { status: 'idle' }
  | { status: 'loading'; progress: number }
  | { status: 'error'; error: ImportErrorInfo }
  | { status: 'ready'; data: ParsedExport; source: 'file' | 'demo' };

interface ImportStore {
  phase: ImportPhase;
  importFiles: (files: File[]) => Promise<void>;
  loadDemo: () => void;
  reset: () => void;
}

export const useImportStore = create<ImportStore>()((set, get) => ({
  phase: { status: 'idle' },

  importFiles: async (files) => {
    if (files.length === 0 || get().phase.status === 'loading') return;
    set({ phase: { status: 'loading', progress: 0 } });

    const outcome = await parseInWorker(files, (progress) => {
      set({ phase: { status: 'loading', progress } });
    });

    set({
      phase: outcome.ok
        ? { status: 'ready', data: outcome.data, source: 'file' }
        : { status: 'error', error: outcome.error },
    });
  },

  loadDemo: () => {
    set({ phase: { status: 'ready', data: createDemoExport(), source: 'demo' } });
  },

  reset: () => {
    set({ phase: { status: 'idle' } });
  },
}));
