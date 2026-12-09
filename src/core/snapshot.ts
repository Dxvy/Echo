import { resolveExportedAt } from './exportDate.ts';
import type { Account, ParsedExport, Snapshot } from './types.ts';

interface SnapshotOptions {
  id: string;
  now: number;
}

// The secondary lists are not kept: nothing uses them yet, and they would only take space
export function createSnapshot(parsed: ParsedExport, { id, now }: SnapshotOptions): Snapshot {
  return {
    id,
    exportedAt: resolveExportedAt(parsed, now),
    createdAt: now,
    followers: parsed.followers,
    following: parsed.following,
  };
}

const sameUsernames = (a: readonly Account[], b: readonly Account[]) => {
  if (a.length !== b.length) return false;
  const names = new Set(a.map((account) => account.username));
  return b.every((account) => names.has(account.username));
};

// Two imports of the same export (same date, same lists) must create a single snapshot
export function isSameExport(a: Snapshot, b: Snapshot): boolean {
  return (
    a.exportedAt === b.exportedAt &&
    sameUsernames(a.followers, b.followers) &&
    sameUsernames(a.following, b.following)
  );
}
