import type { Account } from './types.ts';

// Whitelist filter: a UI choice with three states, never applied silently (default: 'all')
export type WhitelistFilter = 'all' | 'hide' | 'only';

export type SortOrder = 'oldest' | 'newest' | 'alphabetical';

export interface ListFilters {
  query: string;
  whitelist: WhitelistFilter;
}

// Same normalization as usernames in the export: lowercase, no whitespace, no leading @
export function normalizeQuery(query: string): string {
  return query.replace(/\s+/g, '').replace(/^@/, '').toLowerCase();
}

export function filterAccounts(
  accounts: readonly Account[],
  { query, whitelist }: ListFilters,
  whitelisted: ReadonlySet<string>,
): Account[] {
  const needle = normalizeQuery(query);
  return accounts.filter((account) => {
    if (needle && !account.username.includes(needle)) return false;
    if (whitelist === 'hide') return !whitelisted.has(account.username);
    if (whitelist === 'only') return whitelisted.has(account.username);
    return true;
  });
}

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

// Returns a new array. Accounts without a date always come last; ties keep their export order.
export function sortAccounts(accounts: readonly Account[], order: SortOrder): Account[] {
  if (order === 'alphabetical') {
    return [...accounts].sort((a, b) => collator.compare(a.username, b.username));
  }
  const direction = order === 'oldest' ? 1 : -1;
  return [...accounts].sort((a, b) => {
    if (a.timestamp === undefined || b.timestamp === undefined) {
      return Number(a.timestamp === undefined) - Number(b.timestamp === undefined);
    }
    return (a.timestamp - b.timestamp) * direction;
  });
}
