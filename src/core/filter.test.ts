// @vitest-environment node
import { filterAccounts, normalizeQuery, sortAccounts } from './filter.ts';
import type { Account } from './types.ts';

const accounts: Account[] = [
  { username: 'zoe.art', timestamp: 300 },
  { username: 'ana_b', timestamp: 100 },
  { username: 'max10', timestamp: 200 },
  { username: 'max9' },
  { username: 'ben', timestamp: 100 },
];
const names = (list: Account[]) => list.map((a) => a.username);
const whitelisted = new Set(['ana_b', 'max9']);

describe('normalizeQuery', () => {
  it('matches the username normalization of the parser', () => {
    expect(normalizeQuery('  @Ana B ')).toBe('anab');
    expect(normalizeQuery('')).toBe('');
  });
});

describe('filterAccounts', () => {
  it('keeps everything with an empty query and the whitelist shown', () => {
    expect(filterAccounts(accounts, { query: '', whitelist: 'all' }, whitelisted)).toEqual(
      accounts,
    );
  });

  it('searches within usernames, whatever the case, spaces or @', () => {
    expect(
      names(filterAccounts(accounts, { query: '@MAX', whitelist: 'all' }, whitelisted)),
    ).toEqual(['max10', 'max9']);
    expect(
      names(filterAccounts(accounts, { query: 'e.a', whitelist: 'all' }, whitelisted)),
    ).toEqual(['zoe.art']);
    expect(filterAccounts(accounts, { query: 'nobody', whitelist: 'all' }, whitelisted)).toEqual(
      [],
    );
  });

  it('hides whitelisted accounts or shows only them', () => {
    expect(names(filterAccounts(accounts, { query: '', whitelist: 'hide' }, whitelisted))).toEqual([
      'zoe.art',
      'max10',
      'ben',
    ]);
    expect(names(filterAccounts(accounts, { query: '', whitelist: 'only' }, whitelisted))).toEqual([
      'ana_b',
      'max9',
    ]);
  });

  it('combines the search with the whitelist filter', () => {
    expect(
      names(filterAccounts(accounts, { query: 'max', whitelist: 'hide' }, whitelisted)),
    ).toEqual(['max10']);
  });
});

describe('sortAccounts', () => {
  it('sorts from the oldest relationship, undated accounts last, ties in export order', () => {
    expect(names(sortAccounts(accounts, 'oldest'))).toEqual([
      'ana_b',
      'ben',
      'max10',
      'zoe.art',
      'max9',
    ]);
  });

  it('sorts from the newest relationship, undated accounts still last', () => {
    expect(names(sortAccounts(accounts, 'newest'))).toEqual([
      'zoe.art',
      'max10',
      'ana_b',
      'ben',
      'max9',
    ]);
  });

  it('sorts alphabetically with natural number order', () => {
    expect(names(sortAccounts(accounts, 'alphabetical'))).toEqual([
      'ana_b',
      'ben',
      'max9',
      'max10',
      'zoe.art',
    ]);
  });

  it('never mutates its input', () => {
    const copy = [...accounts];
    sortAccounts(accounts, 'newest');
    expect(accounts).toEqual(copy);
  });
});
