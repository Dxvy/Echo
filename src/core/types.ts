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

// What the parser extracts from one export
export interface ParsedExport {
  followers: Account[];
  following: Account[];
  extras: ExtraLists;
  exportedAt?: number; // Export date read from the archive name (ms), when it has one
}

// One imported export, stored locally
export interface Snapshot extends ParsedExport {
  id: string; // UUID
  exportedAt: number; // Export date read from the archive name (ms), orders the history
  createdAt: number; // Import date (ms)
  label?: string; // Optional user label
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
