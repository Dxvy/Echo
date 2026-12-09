// jsdom: clearing everything also resets the settings, which apply to <html>
import 'fake-indexeddb/auto';
import { createBackup } from '../core/backup.ts';
import type { Snapshot } from '../core/types.ts';
import { db } from '../db/database.ts';
import { clearAllData, saveSnapshot } from '../db/snapshotRepository.ts';
import { addToWhitelist } from '../db/whitelistRepository.ts';
import { useHistoryStore } from './historyStore.ts';
import { useImportStore } from './importStore.ts';
import { useWhitelistStore } from './whitelistStore.ts';

// Runs against a real (in-memory) IndexedDB, like the browser
const snapshot = (id: string, exportedAt: number): Snapshot => ({
  id,
  exportedAt,
  createdAt: exportedAt,
  followers: [{ username: `follower_${id}` }],
  following: [],
});

const ids = () => (useHistoryStore.getState().snapshots ?? []).map((s) => s.id);
const jsonFile = (data: unknown) => new File([JSON.stringify(data)], 'echo-backup.json');

beforeEach(async () => {
  await clearAllData();
  useHistoryStore.setState({ snapshots: undefined, failed: false });
  useWhitelistStore.setState({ usernames: new Set() });
});

afterAll(() => {
  db.close();
});

describe('historyStore', () => {
  it('loads the saved exports, oldest first', async () => {
    await saveSnapshot(snapshot('dec', 300));
    await saveSnapshot(snapshot('nov', 200));
    await useHistoryStore.getState().load();
    expect(ids()).toEqual(['nov', 'dec']);
  });

  it('reports a storage failure as an empty history', async () => {
    const spy = vi.spyOn(db.snapshots, 'orderBy').mockImplementation(() => {
      throw new Error('blocked');
    });
    await useHistoryStore.getState().load();
    expect(useHistoryStore.getState()).toMatchObject({ snapshots: [], failed: true });
    spy.mockRestore();
  });

  it('deletes one export', async () => {
    await saveSnapshot(snapshot('a', 100));
    await saveSnapshot(snapshot('b', 200));
    await useHistoryStore.getState().load();
    await useHistoryStore.getState().remove('a');
    expect(ids()).toEqual(['b']);
    expect(await db.snapshots.count()).toBe(1);
  });

  it('clears everything and goes back to the home screen', async () => {
    await saveSnapshot(snapshot('a', 100));
    await addToWhitelist('ana', 1);
    await db.settings.put({ key: 'textSize', value: 'large' });
    useWhitelistStore.setState({ usernames: new Set(['ana']) });
    useImportStore.getState().loadDemo();

    await useHistoryStore.getState().clearAll();

    expect(ids()).toEqual([]);
    expect(await db.snapshots.count()).toBe(0);
    expect(await db.whitelist.count()).toBe(0);
    expect(await db.settings.count()).toBe(0);
    expect(useWhitelistStore.getState().usernames.size).toBe(0);
    expect(useImportStore.getState().phase).toEqual({ status: 'idle', returning: true });
  });

  it('creates a dated backup file with every export and the whitelist', async () => {
    await saveSnapshot(snapshot('a', 100));
    await addToWhitelist('ana', 1);

    const { name, blob } = await useHistoryStore.getState().createBackupFile();
    const backup = JSON.parse(await blob.text()) as Record<string, unknown>;

    expect(name).toMatch(/^echo-backup-\d{4}-\d{2}-\d{2}\.json$/);
    expect(blob.type).toBe('application/json');
    expect(backup).toMatchObject({
      format: 'echo-backup',
      version: 1,
      snapshots: [snapshot('a', 100)],
      whitelist: [{ username: 'ana', addedAt: 1 }],
    });
  });

  it('restores a backup and refreshes the history and the whitelist', async () => {
    const file = jsonFile(createBackup([snapshot('a', 100)], [{ username: 'zoe', addedAt: 1 }], 0));

    expect(await useHistoryStore.getState().restore(file)).toEqual({
      ok: true,
      restored: { snapshots: 1, whitelist: 1 },
    });
    expect(ids()).toEqual(['a']);
    expect([...useWhitelistStore.getState().usernames]).toEqual(['zoe']);
  });

  it('explains why a file cannot be restored', async () => {
    expect(await useHistoryStore.getState().restore(new File(['{'], 'x.json'))).toEqual({
      ok: false,
      code: 'INVALID_JSON',
    });
    expect(await useHistoryStore.getState().restore(jsonFile({ hello: 1 }))).toEqual({
      ok: false,
      code: 'NOT_A_BACKUP',
    });
  });

  it('reports a storage failure during a restore', async () => {
    const spy = vi.spyOn(db, 'transaction').mockImplementation(() => {
      throw new Error('quota');
    });
    const file = jsonFile(createBackup([snapshot('a', 100)], [], 0));
    expect(await useHistoryStore.getState().restore(file)).toEqual({ ok: false, code: 'STORAGE' });
    spy.mockRestore();
  });
});
