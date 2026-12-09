// @vitest-environment node
import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { db } from './database.ts';
import { loadWhitelist } from './whitelistRepository.ts';

// A user who starred accounts with the phase 3 app (schema v1) upgrades to the phase 4 app
describe('schema migration v1 → v2', () => {
  afterAll(() => {
    db.close();
  });

  it('keeps the whitelist and adds the snapshots and settings tables', async () => {
    await Dexie.delete(db.name);
    const legacy = new Dexie(db.name);
    legacy.version(1).stores({ whitelist: 'username, addedAt' });
    await legacy.table('whitelist').bulkAdd([
      { username: 'studio.lumen', addedAt: 1 },
      { username: 'marine_rando', addedAt: 2 },
    ]);
    legacy.close();

    await db.open();

    expect(db.verno).toBe(2);
    expect(await loadWhitelist()).toEqual(['studio.lumen', 'marine_rando']);
    expect(await db.whitelist.get('marine_rando')).toEqual({
      username: 'marine_rando',
      addedAt: 2,
    });
    expect(await db.snapshots.count()).toBe(0);
    expect(await db.settings.count()).toBe(0);
  });
});
