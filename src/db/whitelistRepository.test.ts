// @vitest-environment node
// A real IndexedDB implementation in memory: Dexie runs exactly as in the browser
import 'fake-indexeddb/auto';
import { db } from './database.ts';
import { addToWhitelist, loadWhitelist, removeFromWhitelist } from './whitelistRepository.ts';

beforeEach(async () => {
  await db.whitelist.clear();
});

afterAll(() => {
  db.close();
});

describe('database schema', () => {
  it('is version 1 with a whitelist keyed by username and indexed by date', () => {
    expect(db.verno).toBe(1);
    const schema = db.whitelist.schema;
    expect(schema.primKey.name).toBe('username');
    expect(schema.indexes.map((index) => index.name)).toEqual(['addedAt']);
  });
});

describe('whitelistRepository', () => {
  it('lists usernames in the order they were added, not alphabetically', async () => {
    await addToWhitelist('zoe', 1);
    await addToWhitelist('ana', 2);
    await addToWhitelist('max', 3);
    expect(await loadWhitelist()).toEqual(['zoe', 'ana', 'max']);
  });

  it('stores one entry per account, keeping the latest date when added twice', async () => {
    await addToWhitelist('ana', 1);
    await addToWhitelist('ana', 5);
    expect(await db.whitelist.toArray()).toEqual([{ username: 'ana', addedAt: 5 }]);
  });

  it('dates new entries with the current time by default', async () => {
    const before = Date.now();
    await addToWhitelist('ana');
    const entry = await db.whitelist.get('ana');
    expect(entry?.addedAt).toBeGreaterThanOrEqual(before);
  });

  it('removes an account, and ignores one that is not there', async () => {
    await addToWhitelist('ana', 1);
    await addToWhitelist('ben', 2);
    await removeFromWhitelist('ana');
    await removeFromWhitelist('nobody');
    expect(await loadWhitelist()).toEqual(['ben']);
  });

  it('keeps the whitelist when the database is closed and opened again', async () => {
    await addToWhitelist('ana', 1);
    db.close();
    await db.open();
    expect(await loadWhitelist()).toEqual(['ana']);
  });
});
