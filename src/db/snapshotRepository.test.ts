// @vitest-environment node
import 'fake-indexeddb/auto';
import { createBackup } from '../core/backup.ts';
import type { Snapshot } from '../core/types.ts';
import { db } from './database.ts';
import {
  clearAllData,
  deleteSnapshot,
  exportAllData,
  latestSnapshot,
  listSnapshots,
  restoreBackup,
  saveSnapshot,
} from './snapshotRepository.ts';
import { addToWhitelist, loadWhitelist } from './whitelistRepository.ts';

const snapshot = (id: string, exportedAt: number, followers = ['ana', 'ben']): Snapshot => ({
  id,
  exportedAt,
  createdAt: exportedAt + 1,
  followers: followers.map((username) => ({ username })),
  following: [{ username: 'ben' }],
  extras: {},
});

beforeEach(async () => {
  await clearAllData();
});

afterAll(() => {
  db.close();
});

describe('saveSnapshot', () => {
  it('stores a snapshot and flags the first one on this device', async () => {
    expect(await saveSnapshot(snapshot('a', 100))).toMatchObject({ created: true, first: true });
    expect(await saveSnapshot(snapshot('b', 200))).toMatchObject({ created: true, first: false });
    expect((await listSnapshots()).map((s) => s.id)).toEqual(['a', 'b']);
  });

  it('keeps a single snapshot when the same export is imported twice', async () => {
    await saveSnapshot(snapshot('a', 100));
    const again = await saveSnapshot(snapshot('b', 100, ['ben', 'ana']));

    expect(again).toEqual({ snapshot: snapshot('a', 100), created: false, first: false });
    expect(await db.snapshots.count()).toBe(1);
  });

  it('keeps two exports from the same day when their lists differ', async () => {
    await saveSnapshot(snapshot('a', 100));
    await saveSnapshot(snapshot('b', 100, ['ana']));
    expect(await db.snapshots.count()).toBe(2);
  });
});

describe('listing and deleting', () => {
  it('orders the history by export date, not by import date', async () => {
    await saveSnapshot(snapshot('dec', 300));
    await saveSnapshot(snapshot('oct', 100));
    await saveSnapshot(snapshot('nov', 200));

    expect((await listSnapshots()).map((s) => s.id)).toEqual(['oct', 'nov', 'dec']);
    expect((await latestSnapshot())?.id).toBe('dec');
  });

  it('has no latest snapshot when the history is empty', async () => {
    expect(await latestSnapshot()).toBeUndefined();
  });

  it('deletes one snapshot', async () => {
    await saveSnapshot(snapshot('a', 100));
    await saveSnapshot(snapshot('b', 200));
    await deleteSnapshot('a');
    expect((await listSnapshots()).map((s) => s.id)).toEqual(['b']);
  });

  it('clears the three tables', async () => {
    await saveSnapshot(snapshot('a', 100));
    await addToWhitelist('ana', 1);
    await db.settings.put({ key: 'textSize', value: 'large' });

    await clearAllData();

    expect(await db.snapshots.count()).toBe(0);
    expect(await db.whitelist.count()).toBe(0);
    expect(await db.settings.count()).toBe(0);
  });
});

describe('backup and restore', () => {
  it('exports every snapshot and the whitelist', async () => {
    await saveSnapshot(snapshot('b', 200));
    await saveSnapshot(snapshot('a', 100));
    await addToWhitelist('zoe', 2);
    await addToWhitelist('ana', 1);

    const data = await exportAllData();
    expect(data.snapshots.map((s) => s.id)).toEqual(['a', 'b']);
    expect(data.whitelist).toEqual([
      { username: 'ana', addedAt: 1 },
      { username: 'zoe', addedAt: 2 },
    ]);
  });

  it('merges a backup without deleting or duplicating anything', async () => {
    await saveSnapshot(snapshot('local', 100));
    await addToWhitelist('ana', 1);
    const backup = createBackup(
      [
        snapshot('local', 100), // same id
        snapshot('copy', 100), // same export under another id
        snapshot('new', 200),
        snapshot('new', 200), // repeated inside the backup
      ],
      [
        { username: 'ana', addedAt: 50 },
        { username: 'zoe', addedAt: 60 },
      ],
      0,
    );

    expect(await restoreBackup(backup)).toEqual({ snapshots: 1, whitelist: 1 });
    expect((await listSnapshots()).map((s) => s.id)).toEqual(['local', 'new']);
    expect(await loadWhitelist()).toEqual(['ana', 'zoe']);
    // The local entry keeps its own date
    expect(await db.whitelist.get('ana')).toEqual({ username: 'ana', addedAt: 1 });
  });

  it('restores everything on an empty device', async () => {
    const backup = createBackup(
      [snapshot('a', 100), snapshot('b', 200)],
      [{ username: 'ana', addedAt: 1 }],
      0,
    );
    expect(await restoreBackup(backup)).toEqual({ snapshots: 2, whitelist: 1 });
    expect((await latestSnapshot())?.id).toBe('b');
  });
});
