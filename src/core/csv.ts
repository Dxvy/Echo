import { profileUrl } from './profile.ts';
import type { Account } from './types.ts';

// Byte order mark: tells Excel the file is UTF-8 (written as a code point, never as a literal)
const BOM = String.fromCharCode(0xfeff);

export const CSV_COLUMNS = ['username', 'profile_url', 'followed_since'] as const;

// Spreadsheets run cells starting with these characters as formulas (CSV injection):
// such values are prefixed with an apostrophe, which spreadsheets show as plain text
const FORMULA_START = /^[=+\-@\t\r]/;

function cell(value: string): string {
  const safe = FORMULA_START.test(value) ? `'${value}` : value;
  // RFC 4180: quote fields containing a comma, a quote or a line break; double inner quotes
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** ISO calendar date (YYYY-MM-DD, UTC) of a Unix timestamp in seconds; empty when unknown */
const isoDate = (timestamp: number | undefined) =>
  timestamp === undefined ? '' : new Date(timestamp * 1000).toISOString().slice(0, 10);

/**
 * CSV of a list of accounts, in the given order (the current view, filters applied).
 * CRLF line endings (RFC 4180) and a byte order mark so that Excel reads it as UTF-8.
 */
export function toCsv(accounts: readonly Account[]): string {
  const rows = accounts.map((account) =>
    [account.username, profileUrl(account.username), isoDate(account.timestamp)]
      .map(cell)
      .join(','),
  );
  return `${BOM}${[CSV_COLUMNS.join(','), ...rows].join('\r\n')}\r\n`;
}

/** echo-not-following-back-2026-12-04.csv */
export function csvFileName(view: string, date: number): string {
  const slug = view.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
  return `echo-${slug}-${new Date(date).toISOString().slice(0, 10)}.csv`;
}
