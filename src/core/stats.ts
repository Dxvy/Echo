import { compare } from './compare.ts';
import type { Comparison, Snapshot } from './types.ts';

// One point of the evolution chart: the three totals of one export
export interface EvolutionPoint {
  exportedAt: number;
  followers: number;
  following: number;
  notFollowingBack: number;
}

/** Totals per export, oldest first */
export function evolution(snapshots: readonly Snapshot[]): EvolutionPoint[] {
  return [...snapshots]
    .sort((a, b) => a.exportedAt - b.exportedAt)
    .map((snapshot) => ({
      exportedAt: snapshot.exportedAt,
      followers: snapshot.followers.length,
      following: snapshot.following.length,
      notFollowingBack: compare(snapshot.followers, snapshot.following).notFollowingBack.length,
    }));
}

export interface Reciprocity {
  /** Share of the accounts I follow that follow me back, from 0 to 1 */
  rate: number;
  mutuals: number;
  following: number;
}

/** Reciprocity rate of one export; undefined when I follow nobody */
export function reciprocity(comparison: Comparison): Reciprocity | undefined {
  const mutuals = comparison.mutuals.length;
  const following = mutuals + comparison.notFollowingBack.length;
  return following === 0 ? undefined : { rate: mutuals / following, mutuals, following };
}
