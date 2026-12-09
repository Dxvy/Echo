import { create } from 'zustand';
import { isBackupFile } from '../core/backup.ts';
import { createDemoExport } from '../core/demo.ts';
import { createSnapshot } from '../core/snapshot.ts';
import type { FollowLists, Snapshot } from '../core/types.ts';
import { requestPersistentStorage } from '../db/persistence.ts';
import { latestSnapshot, saveSnapshot } from '../db/snapshotRepository.ts';
import { parseInWorker } from '../workers/parseInWorker.ts';
import type { ImportErrorInfo } from '../workers/protocol.ts';

// Which screen to show: nothing yet (starting), Home (idle), Loading, Error or Results (ready)
export type ImportPhase =
  | { status: 'starting' }
  | {
      status: 'idle';
      /** An Echo backup the user dropped instead of an export, awaiting a decision */
      backup?: File;
      /** Back from another screen: the home heading takes the focus */
      returning?: boolean;
    }
  | { status: 'loading'; progress: number; saving: boolean }
  | { status: 'error'; error: ImportErrorInfo }
  | {
      status: 'ready';
      data: FollowLists;
      /** file: just imported, history: reopened from the device, demo: built-in data */
      source: 'file' | 'history' | 'demo';
      /** Export date (ms) of a snapshot; absent for the demo */
      exportedAt?: number;
      /** Id of the saved snapshot shown; absent for the demo or if saving failed */
      snapshotId?: string;
      /** Saving failed (storage full or blocked): kept in memory to offer a backup file */
      unsaved?: Snapshot;
    };

const showSnapshot = (snapshot: Snapshot, source: 'file' | 'history'): ImportPhase => ({
  status: 'ready',
  data: snapshot,
  source,
  exportedAt: snapshot.exportedAt,
  snapshotId: snapshot.id,
});

interface StartOptions {
  /** ?demo=1: open the built-in demo directly (screenshots, Lighthouse, sharing a preview) */
  demo?: boolean;
}

interface ImportStore {
  phase: ImportPhase;
  /** At launch: reopens the latest saved export, if any, instead of the home screen */
  start: (options?: StartOptions) => Promise<void>;
  /** Shows the latest saved export (after restoring a backup); stays put if there is none */
  openLatest: () => Promise<void>;
  importFiles: (files: File[]) => Promise<void>;
  /** Stops the analysis in progress and goes back to the home screen */
  cancelImport: () => void;
  loadDemo: () => void;
  reset: () => void;
}

export const useImportStore = create<ImportStore>()((set, get) => {
  // The analysis in progress, if any: aborting it terminates the worker
  let running: AbortController | undefined;

  return {
    phase: { status: 'starting' },

    start: async ({ demo = false } = {}) => {
      if (demo) {
        get().loadDemo();
        return;
      }
      try {
        const latest = await latestSnapshot();
        if (get().phase.status !== 'starting') return;
        set({ phase: latest ? showSnapshot(latest, 'history') : { status: 'idle' } });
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
      const controller = new AbortController();
      running = controller;

      // An Echo backup dropped by mistake: offer to restore it rather than failing as an export
      const [first] = files;
      if (files.length === 1 && first && (await isBackupFile(first))) {
        running = undefined;
        if (!controller.signal.aborted) set({ phase: { status: 'idle', backup: first } });
        return;
      }

      const outcome = await parseInWorker(files, {
        signal: controller.signal,
        onProgress: (progress) => {
          set({ phase: { status: 'loading', progress, saving: false } });
        },
      });
      running = undefined;
      if (!outcome.ok) {
        // A cancellation already took the user back home
        if ('error' in outcome) set({ phase: { status: 'error', error: outcome.error } });
        return;
      }

      const snapshot = createSnapshot(outcome.data, { id: crypto.randomUUID(), now: Date.now() });
      set({ phase: { status: 'loading', progress: 1, saving: true } });
      try {
        const saved = await saveSnapshot(snapshot);
        if (saved.first) void requestPersistentStorage();
        set({ phase: showSnapshot(saved.snapshot, 'file') });
      } catch {
        // The history could not be saved: the results are still shown, with a way to keep them
        set({
          phase: {
            status: 'ready',
            data: snapshot,
            source: 'file',
            exportedAt: snapshot.exportedAt,
            unsaved: snapshot,
          },
        });
      }
    },

    cancelImport: () => {
      running?.abort();
      running = undefined;
      set({ phase: { status: 'idle', returning: true } });
    },

    // The demo is never saved: it must not pollute the history
    loadDemo: () => {
      set({ phase: { status: 'ready', data: createDemoExport(), source: 'demo' } });
    },

    reset: () => {
      set({ phase: { status: 'idle', returning: true } });
    },
  };
});
