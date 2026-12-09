// @vitest-environment node
import { compare } from './compare.ts';
import { createDemoExport, DEMO_COUNTS } from './demo.ts';

const START = Date.UTC(2019, 0, 1) / 1000;
const END = Date.UTC(2026, 10, 1) / 1000;

describe('createDemoExport', () => {
  const demo = createDemoExport();
  const result = compare(demo.followers, demo.following);

  it('matches the demo split shown in the mockups', () => {
    expect(result.notFollowingBack).toHaveLength(DEMO_COUNTS.notFollowingBack);
    expect(result.mutuals).toHaveLength(DEMO_COUNTS.mutuals);
    expect(result.fans).toHaveLength(DEMO_COUNTS.fans);
    expect(demo.extras).toEqual({});
  });

  it('is deterministic for a given seed', () => {
    expect(createDemoExport()).toEqual(demo);
    expect(createDemoExport(7)).not.toEqual(demo);
  });

  it('only produces unique, valid Instagram usernames', () => {
    const names = [...demo.followers, ...demo.following].map((a) => a.username);
    expect(new Set(names).size).toBe(1000);
    expect(names.every((name) => /^[a-z0-9._]{1,30}$/.test(name))).toBe(true);
  });

  it('starts the one-way list with the accounts from the mockups', () => {
    expect(result.notFollowingBack.slice(0, 3).map((a) => a.username)).toEqual([
      'studio.lumen',
      'marine_rando',
      'le.petit.atelier',
    ]);
  });

  it('dates every relationship between 2019 and late 2026', () => {
    const timestamps = [...demo.followers, ...demo.following].map((a) => a.timestamp ?? 0);
    expect(timestamps.every((ts) => ts >= START && ts < END)).toBe(true);
  });
});
