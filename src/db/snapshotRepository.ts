import type { Backup } from '../core/backup.ts';
import { isSameExport } from '../core/snapshot.ts';
import type { Snapshot, WhitelistEntry } from '../core/types.ts';
import { db } from './database.ts';

export interface SaveResult {
  /** The stored snapshot: the new one, or the existing copy of the same export */
  snapshot: Snapshot;
  created: boolean;
  /** True for the very first snapshot on this device */
  first: boolean;
}

// Two imports of the same export (same date, same lists) keep a single snapshot
export function saveSnapshot(snapshot: Snapshot): Promise<SaveResult> {
  return db.transaction('rw', db.snapshots, async () => {
    const total = await db.snapshots.count();
    const sameDate = await db.snapshots.where('exportedAt').equals(snapshot.exportedAt).toArray();
    const existing = sameDate.find((stored) => isSameExport(stored, snapshot));
    if (existing) return { snapshot: existing, created: false, first: false };
    await db.snapshots.add(snapshot);
    return { snapshot, created: true, first: total === 0 };
  });
}

/** Oldest export first */
export function listSnapshots(): Promise<Snapshot[]> {
  return db.snapshots.orderBy('exportedAt').toArray();
}

export function latestSnapshot(): Promise<Snapshot | undefined> {
  return db.snapshots.orderBy('exportedAt').last();
}

export async function deleteSnapshot(id: string): Promise<void> {
  await db.snapshots.delete(id);
}

export async function exportAllData(): Promise<{
  snapshots: Snapshot[];
  whitelist: WhitelistEntry[];
}> {
  return db.transaction('r', db.snapshots, db.whitelist, async () => ({
    snapshots: await listSnapshots(),
    whitelist: await db.whitelist.orderBy('addedAt').toArray(),
  }));
}

export interface RestoreResult {
  snapshots: number;
  whitelist: number;
}

/**
 * Merges a backup into the local data, never deleting anything: snapshots already present
 * (same id or same export) and accounts already whitelisted are skipped.
 */
export function restoreBackup(backup: Backup): Promise<RestoreResult> {
  return db.transaction('rw', db.snapshots, db.whitelist, async () => {
    const stored = await db.snapshots.toArray();
    const added: Snapshot[] = [];
    for (const snapshot of backup.snapshots) {
      const known = [...stored, ...added].some(
        (existing) => existing.id === snapshot.id || isSameExport(existing, snapshot),
      );
      if (!known) added.push(snapshot);
    }
    await db.snapshots.bulkAdd(added);

    const whitelisted = new Set(await db.whitelist.toCollection().primaryKeys());
    const newEntries = backup.whitelist.filter((entry) => !whitelisted.has(entry.username));
    await db.whitelist.bulkPut(newEntries);

    return { snapshots: added.length, whitelist: new Set(newEntries.map((e) => e.username)).size };
  });
}

// "Clear everything" empties the three tables
export function clearAllData(): Promise<void> {
  return db.transaction('rw', db.snapshots, db.whitelist, db.settings, async () => {
    await Promise.all([db.snapshots.clear(), db.whitelist.clear(), db.settings.clear()]);
  });
}
