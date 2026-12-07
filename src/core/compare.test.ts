// @vitest-environment node
import { compare } from './compare.ts';
import type { Account } from './types.ts';

const accounts = (...names: string[]): Account[] => names.map((username) => ({ username }));

describe('compare', () => {
  it('splits accounts into not following back, fans and mutuals', () => {
    const result = compare(accounts('ana', 'ben', 'cleo'), accounts('ben', 'cleo', 'dan', 'eve'));

    expect(result.notFollowingBack.map((a) => a.username)).toEqual(['dan', 'eve']);
    expect(result.fans.map((a) => a.username)).toEqual(['ana']);
    expect(result.mutuals.map((a) => a.username)).toEqual(['ben', 'cleo']);
  });

  it('keeps the following entry for mutuals, so the date is when I followed them', () => {
    const followers: Account[] = [{ username: 'ben', timestamp: 100 }];
    const following: Account[] = [{ username: 'ben', timestamp: 200 }];

    expect(compare(followers, following).mutuals).toEqual([{ username: 'ben', timestamp: 200 }]);
  });

  it('preserves the input order', () => {
    const result = compare([], accounts('zoe', 'adam', 'mia'));
    expect(result.notFollowingBack.map((a) => a.username)).toEqual(['zoe', 'adam', 'mia']);
  });

  it('handles empty lists', () => {
    expect(compare([], [])).toEqual({ notFollowingBack: [], fans: [], mutuals: [] });
    expect(compare(accounts('ana'), []).fans).toHaveLength(1);
  });

  it('stays fast on large exports', () => {
    const big = Array.from({ length: 10_000 }, (_, i) => ({ username: `user_${String(i)}` }));
    const start = performance.now();
    const result = compare(big.slice(0, 7_500), big.slice(2_500));
    expect(performance.now() - start).toBeLessThan(100);
    expect(result.mutuals).toHaveLength(5_000);
  });
});
