import Dexie, { type EntityTable } from 'dexie';
import type { WhitelistEntry } from '../core/types.ts';

// Everything stays on the device, in IndexedDB. Snapshots and settings tables arrive in
// phase 4 with a version 2 of the schema; Dexie migrates existing databases automatically.
export const db = new Dexie('echo') as Dexie & {
  whitelist: EntityTable<WhitelistEntry, 'username'>;
};

db.version(1).stores({
  // Primary key first, then indexed fields
  whitelist: 'username, addedAt',
});
