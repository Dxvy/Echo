// @vitest-environment node
import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { db } from './database.ts';
import { loadWhitelist } from './whitelistRepository.ts';

// Each test builds a real database at an older schema version, then opens it with the app
describe('schema migrations', () => {
  beforeEach(async () => {
    db.close();
    await Dexie.delete(db.name);
  });

  afterAll(() => {
    db.close();
  });

  it('v1 → v3: keeps the whitelist and adds the snapshots and settings tables', async () => {
    // A user who starred accounts with the phase 3 app (whitelist only)
    const legacy = new Dexie(db.name);
    legacy.version(1).stores({ whitelist: 'username, addedAt' });
    await legacy.table('whitelist').bulkAdd([
      { username: 'studio.lumen', addedAt: 1 },
      { username: 'marine_rando', addedAt: 2 },
    ]);
    legacy.close();

    await db.open();

    expect(db.verno).toBe(3);
    expect(await loadWhitelist()).toEqual(['studio.lumen', 'marine_rando']);
    expect(await db.whitelist.get('marine_rando')).toEqual({
      username: 'marine_rando',
      addedAt: 2,
    });
    expect(await db.snapshots.count()).toBe(0);
    expect(await db.settings.count()).toBe(0);
  });

  it('v2 → v3: slims stored snapshots down, keeping their lists and the whitelist', async () => {
    // A user of the phase 4-6 app, whose snapshots still hold the secondary lists
    const legacy = new Dexie(db.name);
    legacy.version(2).stores({
      whitelist: 'username, addedAt',
      snapshots: 'id, exportedAt',
      settings: 'key',
    });
    await legacy.table('snapshots').add({
      id: 'dec',
      exportedAt: 300,
      createdAt: 400,
      label: 'Décembre',
      followers: [{ username: 'ana', timestamp: 10 }],
      following: [{ username: 'ben' }],
      extras: { pendingRequests: [{ username: 'zoe', displayName: 'Zoë' }] },
    });
    await legacy.table('whitelist').add({ username: 'ana', addedAt: 1 });
    await legacy.table('settings').add({ key: 'theme', value: 'dark' });
    legacy.close();

    await db.open();

    expect(await db.snapshots.get('dec')).toEqual({
      id: 'dec',
      exportedAt: 300,
      createdAt: 400,
      followers: [{ username: 'ana', timestamp: 10 }],
      following: [{ username: 'ben' }],
    });
    expect(await loadWhitelist()).toEqual(['ana']);
    expect(await db.settings.get('theme')).toEqual({ key: 'theme', value: 'dark' });
  });
});
