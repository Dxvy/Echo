// @vitest-environment node
import { addToWhitelist, loadWhitelist, removeFromWhitelist } from './whitelistRepository.ts';

// Node has no IndexedDB: the Dexie table is replaced by a stub. Real persistence is covered
// by the end-to-end tests, which run in real browsers.
const table = vi.hoisted(() => {
  const toArray = vi.fn();
  return { toArray, orderBy: vi.fn(() => ({ toArray })), put: vi.fn(), delete: vi.fn() };
});

vi.mock('./database.ts', () => ({ db: { whitelist: table } }));

describe('whitelistRepository', () => {
  it('lists usernames in the order they were added', async () => {
    table.toArray.mockResolvedValue([
      { username: 'ana', addedAt: 1 },
      { username: 'ben', addedAt: 2 },
    ]);
    expect(await loadWhitelist()).toEqual(['ana', 'ben']);
    expect(table.orderBy).toHaveBeenCalledWith('addedAt');
  });

  it('stores the date an account was added', async () => {
    await addToWhitelist('ana', 1_700_000_000_000);
    expect(table.put).toHaveBeenCalledWith({ username: 'ana', addedAt: 1_700_000_000_000 });
  });

  it('removes an account by username', async () => {
    await removeFromWhitelist('ana');
    expect(table.delete).toHaveBeenCalledWith('ana');
  });
});
