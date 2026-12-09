// @vitest-environment node
import { diffSnapshots } from './diff.ts';
import type { Account, Snapshot } from './types.ts';

const accounts = (...names: string[]): Account[] => names.map((username) => ({ username }));
const snapshot = (followers: Account[], following: Account[]): Snapshot => ({
  id: 'x',
  exportedAt: 0,
  createdAt: 0,
  followers,
  following,
  extras: {},
});

describe('diffSnapshots', () => {
  const before = snapshot(accounts('ana', 'ben', 'cleo'), accounts('ben', 'dan'));
  const after = snapshot(accounts('ben', 'cleo', 'eve', 'fay'), accounts('dan', 'gus'));

  it('lists new and lost followers', () => {
    const diff = diffSnapshots(before, after);
    expect(diff.newFollowers.map((a) => a.username)).toEqual(['eve', 'fay']);
    expect(diff.lostFollowers.map((a) => a.username)).toEqual(['ana']);
  });

  it('lists accounts I started and stopped following', () => {
    const diff = diffSnapshots(before, after);
    expect(diff.newFollowing.map((a) => a.username)).toEqual(['gus']);
    expect(diff.removedFollowing.map((a) => a.username)).toEqual(['ben']);
  });

  it('keeps the entry of the export where the account appears (with its date)', () => {
    const diff = diffSnapshots(
      snapshot([{ username: 'ana', timestamp: 10 }], []),
      snapshot([{ username: 'eve', timestamp: 20 }], []),
    );
    expect(diff.lostFollowers).toEqual([{ username: 'ana', timestamp: 10 }]);
    expect(diff.newFollowers).toEqual([{ username: 'eve', timestamp: 20 }]);
  });

  it('is empty for identical exports, and symmetric when swapped', () => {
    expect(diffSnapshots(before, before)).toEqual({
      newFollowers: [],
      lostFollowers: [],
      newFollowing: [],
      removedFollowing: [],
    });
    const reversed = diffSnapshots(after, before);
    expect(reversed.newFollowers.map((a) => a.username)).toEqual(['ana']);
    expect(reversed.lostFollowers.map((a) => a.username)).toEqual(['eve', 'fay']);
  });

  it('shows a renamed account as one lost and one new follower', () => {
    const diff = diffSnapshots(
      snapshot(accounts('old_name'), []),
      snapshot(accounts('new_name'), []),
    );
    expect(diff.lostFollowers).toEqual([{ username: 'old_name' }]);
    expect(diff.newFollowers).toEqual([{ username: 'new_name' }]);
  });
});
