import Dexie, { type EntityTable } from 'dexie';
import type { Snapshot, WhitelistEntry } from '../core/types.ts';

// Free-form key/value settings (text size, language… in phase 6)
export interface Setting {
  key: string;
  value: unknown;
}

// Everything stays on the device, in IndexedDB
export const db = new Dexie('echo') as Dexie & {
  whitelist: EntityTable<WhitelistEntry, 'username'>;
  snapshots: EntityTable<Snapshot, 'id'>;
  settings: EntityTable<Setting, 'key'>;
};

// Each version lists its stores: primary key first, then indexed fields.
// Older versions stay declared so Dexie can upgrade any existing database step by step.
db.version(1).stores({
  whitelist: 'username, addedAt',
});

// v2 (phase 4): snapshots ordered by export date, and settings. The whitelist is unchanged.
db.version(2).stores({
  whitelist: 'username, addedAt',
  snapshots: 'id, exportedAt',
  settings: 'key',
});

// v3 (v1 launch): snapshots no longer keep the secondary lists ("extras") nor a "label", which
// nothing used. Same tables and indexes; existing snapshots are slimmed down in place.
db.version(3)
  .stores({
    whitelist: 'username, addedAt',
    snapshots: 'id, exportedAt',
    settings: 'key',
  })
  .upgrade((transaction) =>
    transaction
      .table('snapshots')
      .toCollection()
      .modify((snapshot: Record<string, unknown>) => {
        delete snapshot.extras;
        delete snapshot.label;
      }),
  );
