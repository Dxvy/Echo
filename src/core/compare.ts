import type { Account, Comparison } from './types.ts';

/**
 * Splits the two lists of one export into the three result sets.
 * Linear time thanks to Sets of usernames; input order is preserved (sorting is a UI concern).
 * Mutuals keep the entry from `following`, so their date is when I started following them.
 */
export function compare(followers: readonly Account[], following: readonly Account[]): Comparison {
  const followerNames = new Set(followers.map((account) => account.username));
  const followingNames = new Set(following.map((account) => account.username));

  const notFollowingBack: Account[] = [];
  const mutuals: Account[] = [];
  for (const account of following) {
    (followerNames.has(account.username) ? mutuals : notFollowingBack).push(account);
  }

  const fans = followers.filter((account) => !followingNames.has(account.username));

  return { notFollowingBack, fans, mutuals };
}
