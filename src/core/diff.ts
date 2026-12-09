import type { Account, Snapshot, SnapshotDiff } from './types.ts';

// Accounts of `next` missing from `previous`, in the order of `next`
function missingFrom(previous: readonly Account[], next: readonly Account[]): Account[] {
  const known = new Set(previous.map((account) => account.username));
  return next.filter((account) => !known.has(account.username));
}

/**
 * What changed between two exports. Recomputed on demand, never stored.
 * A renamed account shows up as one lost and one new account (known limitation).
 */
export function diffSnapshots(before: Snapshot, after: Snapshot): SnapshotDiff {
  return {
    newFollowers: missingFrom(before.followers, after.followers),
    lostFollowers: missingFrom(after.followers, before.followers),
    newFollowing: missingFrom(before.following, after.following),
    removedFollowing: missingFrom(after.following, before.following),
  };
}
