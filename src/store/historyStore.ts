import { create } from 'zustand';
import {
  backupFileName,
  BackupError,
  createBackup,
  parseBackup,
  type BackupErrorCode,
} from '../core/backup.ts';
import type { Snapshot } from '../core/types.ts';
import {
  clearAllData,
  deleteSnapshot,
  exportAllData,
  listSnapshots,
  restoreBackup,
  type RestoreResult,
} from '../db/snapshotRepository.ts';
import { useImportStore } from './importStore.ts';
import { useSettingsStore } from './settingsStore.ts';
import { useWhitelistStore } from './whitelistStore.ts';

export type RestoreOutcome =
  { ok: true; restored: RestoreResult } | { ok: false; code: BackupErrorCode | 'STORAGE' };

interface HistoryStore {
  /** Oldest export first; undefined until loaded */
  snapshots: Snapshot[] | undefined;
  failed: boolean;
  load: () => Promise<void>;
  remove: (id: string) => Promise<void>;
  /** Empties every table and goes back to the home screen */
  clearAll: () => Promise<void>;
  createBackupFile: () => Promise<{ name: string; blob: Blob }>;
  restore: (file: File) => Promise<RestoreOutcome>;
}

export const useHistoryStore = create<HistoryStore>()((set, get) => ({
  snapshots: undefined,
  failed: false,

  load: async () => {
    try {
      set({ snapshots: await listSnapshots(), failed: false });
    } catch {
      set({ snapshots: [], failed: true });
    }
  },

  remove: async (id) => {
    await deleteSnapshot(id);
    set({ snapshots: (get().snapshots ?? []).filter((snapshot) => snapshot.id !== id) });
  },

  clearAll: async () => {
    await clearAllData();
    set({ snapshots: [] });
    useWhitelistStore.setState({ usernames: new Set() });
    useSettingsStore.getState().reset();
    useImportStore.getState().reset();
  },

  createBackupFile: async () => {
    const now = Date.now();
    const { snapshots, whitelist } = await exportAllData();
    const backup = createBackup(snapshots, whitelist, now);
    return {
      name: backupFileName(now),
      blob: new Blob([JSON.stringify(backup)], { type: 'application/json' }),
    };
  },

  restore: async (file) => {
    let restored: RestoreResult;
    try {
      const backup = parseBackup(await file.text());
      restored = await restoreBackup(backup);
    } catch (error) {
      return { ok: false, code: error instanceof BackupError ? error.code : 'STORAGE' };
    }
    await Promise.all([get().load(), useWhitelistStore.getState().load()]);
    return { ok: true, restored };
  },
}));
