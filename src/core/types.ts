// Domain types shared by the parser, the comparison, the storage and the UI (spec section 4)

// One Instagram account as found in the export
export interface Account {
  username: string; // Normalized: lowercase, no whitespace
  timestamp?: number; // Unix seconds: when the relationship started
  displayName?: string; // Only in label_values files, mojibake already fixed
}

// Optional lists found next to the main files; missing files stay undefined
export interface ExtraLists {
  recentlyUnfollowed?: Account[];
  pendingRequests?: Account[];
  closeFriends?: Account[];
}

// The two lists every screen works with
export interface FollowLists {
  followers: Account[];
  following: Account[];
}

// What the parser extracts from one export
export interface ParsedExport extends FollowLists {
  // Read and tested, but not stored nor shown yet (ideas for after v1)
  extras: ExtraLists;
  exportedAt?: number; // Export date read from the archive name (ms), when it has one
}

// One imported export, stored locally: only what the app uses
export interface Snapshot extends FollowLists {
  id: string; // UUID
  exportedAt: number; // Export date read from the archive name (ms), orders the history
  createdAt: number; // Import date (ms)
}

// Result of comparing the two lists of one snapshot
export interface Comparison {
  notFollowingBack: Account[]; // I follow them, they do not follow me
  fans: Account[]; // They follow me, I do not follow them
  mutuals: Account[];
}

// Difference between two snapshots
export interface SnapshotDiff {
  newFollowers: Account[];
  lostFollowers: Account[]; // Unfollowed me, or account deleted/disabled
  newFollowing: Account[];
  removedFollowing: Account[];
}

// Whitelist entry: used by a UI filter, never applied silently
export interface WhitelistEntry {
  username: string;
  addedAt: number;
}
