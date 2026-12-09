// @vitest-environment node
import { evolution, reciprocity } from './stats.ts';
import type { Snapshot } from './types.ts';

const snapshot = (exportedAt: number, followers: string[], following: string[]): Snapshot => ({
  id: String(exportedAt),
  exportedAt,
  createdAt: 0,
  followers: followers.map((username) => ({ username })),
  following: following.map((username) => ({ username })),
  extras: {},
});

describe('evolution', () => {
  it('gives the three totals of each export, oldest first', () => {
    const points = evolution([
      snapshot(300, ['a', 'b', 'c'], ['a', 'd']),
      snapshot(100, ['a'], ['a', 'b', 'c']),
    ]);
    expect(points).toEqual([
      { exportedAt: 100, followers: 1, following: 3, notFollowingBack: 2 },
      { exportedAt: 300, followers: 3, following: 2, notFollowingBack: 1 },
    ]);
  });

  it('is empty without snapshots', () => {
    expect(evolution([])).toEqual([]);
  });
});

describe('reciprocity', () => {
  it('is the share of followed accounts that follow back', () => {
    const accounts = (n: number) =>
      Array.from({ length: n }, (_, i) => ({ username: `u${String(i)}` }));
    expect(
      reciprocity({ mutuals: accounts(420), notFollowingBack: accounts(310), fans: accounts(270) }),
    ).toEqual({
      rate: 420 / 730,
      mutuals: 420,
      following: 730,
    });
  });

  it('is undefined when nobody is followed', () => {
    expect(
      reciprocity({ mutuals: [], notFollowingBack: [], fans: [{ username: 'a' }] }),
    ).toBeUndefined();
  });
});
