import { create } from 'zustand';
import { isBackupFile } from '../core/backup.ts';
import { createDemoExport } from '../core/demo.ts';
import { createSnapshot } from '../core/snapshot.ts';
import type { ParsedExport, Snapshot } from '../core/types.ts';
import { requestPersistentStorage } from '../db/persistence.ts';
import { latestSnapshot, saveSnapshot } from '../db/snapshotRepository.ts';
import { parseInWorker } from '../workers/parseInWorker.ts';
import type { ImportErrorInfo } from '../workers/protocol.ts';

// Which screen to show: nothing yet (starting), Home (idle), Loading, Error or Results (ready)
export type ImportPhase =
  | { status: 'starting' }
  /** Home; `backup` is an Echo backup the user dropped instead of an export, awaiting a decision */
  | { status: 'idle'; backup?: File }
  | { status: 'loading'; progress: number; saving: boolean }
  | { status: 'error'; error: ImportErrorInfo }
  | {
      status: 'ready';
      data: ParsedExport;
      /** file: just imported, history: reopened from the device, demo: built-in data */
      source: 'file' | 'history' | 'demo';
      /** Export date (ms) of a saved snapshot; absent for the demo */
      exportedAt?: number;
      /** Id of the saved snapshot shown; absent for the demo or if saving failed */
      snapshotId?: string;
    };

const showSnapshot = (snapshot: Snapshot, source: 'file' | 'history'): ImportPhase => ({
  status: 'ready',
  data: snapshot,
  source,
  exportedAt: snapshot.exportedAt,
  snapshotId: snapshot.id,
});

interface ImportStore {
  phase: ImportPhase;
  /** At launch: reopens the latest saved export, if any, instead of the home screen */
  start: () => Promise<void>;
  /** Shows the latest saved export (after restoring a backup); stays put if there is none */
  openLatest: () => Promise<void>;
  importFiles: (files: File[]) => Promise<void>;
  loadDemo: () => void;
  reset: () => void;
}

export const useImportStore = create<ImportStore>()((set, get) => ({
  phase: { status: 'starting' },

  start: async () => {
    try {
      const latest = await latestSnapshot();
      if (get().phase.status !== 'starting') return;
      set({
        phase: latest ? showSnapshot(latest, 'history') : { status: 'idle' },
      });
    } catch {
      // Storage unavailable: start from the home screen
      if (get().phase.status === 'starting') set({ phase: { status: 'idle' } });
    }
  },

  openLatest: async () => {
    try {
      const latest = await latestSnapshot();
      if (latest) set({ phase: showSnapshot(latest, 'history') });
    } catch {
      // Storage unavailable: stay on the current screen
    }
  },

  importFiles: async (files) => {
    if (files.length === 0 || get().phase.status === 'loading') return;
    // Loading first, synchronously: a second import started meanwhile is ignored
    set({ phase: { status: 'loading', progress: 0, saving: false } });

    // An Echo backup dropped by mistake: offer to restore it rather than failing as an export
    const [first] = files;
    if (files.length === 1 && first && (await isBackupFile(first))) {
      set({ phase: { status: 'idle', backup: first } });
      return;
    }

    const outcome = await parseInWorker(files, (progress) => {
      set({ phase: { status: 'loading', progress, saving: false } });
    });
    if (!outcome.ok) {
      set({ phase: { status: 'error', error: outcome.error } });
      return;
    }

    const snapshot = createSnapshot(outcome.data, { id: crypto.randomUUID(), now: Date.now() });
    set({ phase: { status: 'loading', progress: 1, saving: true } });
    try {
      const saved = await saveSnapshot(snapshot);
      if (saved.first) void requestPersistentStorage();
      set({ phase: showSnapshot(saved.snapshot, 'file') });
    } catch {
      // The history could not be saved: the results are still shown
      set({
        phase: { status: 'ready', data: snapshot, source: 'file', exportedAt: snapshot.exportedAt },
      });
    }
  },

  // The demo is never saved: it must not pollute the history
  loadDemo: () => {
    set({ phase: { status: 'ready', data: createDemoExport(), source: 'demo' } });
  },

  reset: () => {
    set({ phase: { status: 'idle' } });
  },
}));
