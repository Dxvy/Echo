import type { ParsedExport } from './types.ts';

// Instagram names the archive and its root folder "instagram-<account>-YYYY-MM-DD-<id>".
// Usernames never contain a hyphen, so the first date after the account is the export date.
const ARCHIVE_NAME = /(?:^|[/\\])instagram-[^-/\\]+-(\d{4})-(\d{2})-(\d{2})(?=$|[-./\\])/i;

/**
 * Export date read from an archive or folder name, in ms. Noon UTC keeps the same calendar
 * day in every time zone from UTC-11 to UTC+11.
 */
export function exportDateFromName(name: string): number | undefined {
  const match = ARCHIVE_NAME.exec(name);
  if (!match) return undefined;
  const [year, month, day] = match.slice(1).map(Number) as [number, number, number];
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  // Reject impossible dates such as 2026-02-31, which Date would roll over
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return undefined;
  return date.getTime();
}

/**
 * The date that orders the history: from the archive name when available, otherwise the most
 * recent relationship in the export, otherwise the import time.
 */
export function resolveExportedAt(parsed: ParsedExport, now: number): number {
  if (parsed.exportedAt !== undefined) return parsed.exportedAt;
  let latest = 0;
  for (const account of [...parsed.followers, ...parsed.following]) {
    if (account.timestamp !== undefined && account.timestamp > latest) latest = account.timestamp;
  }
  return latest > 0 ? latest * 1000 : now;
}
