import type { Account, ExtraLists, Snapshot, WhitelistEntry } from './types.ts';

// Versioned backup file: every snapshot and the whitelist, to move or protect the history
export const BACKUP_FORMAT = 'echo-backup';
export const BACKUP_VERSION = 1;

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  createdAt: number;
  snapshots: Snapshot[];
  whitelist: WhitelistEntry[];
}

export type BackupErrorCode =
  | 'INVALID_JSON' // Not JSON at all
  | 'NOT_A_BACKUP' // JSON, but not an Echo backup
  | 'UNSUPPORTED_VERSION' // Made by a newer version of Echo
  | 'INVALID_DATA'; // An Echo backup whose content is damaged

export class BackupError extends Error {
  override readonly name = 'BackupError';
  readonly code: BackupErrorCode;

  constructor(code: BackupErrorCode, detail?: string) {
    super(detail ? `${code}: ${detail}` : code);
    this.code = code;
  }
}

export function createBackup(
  snapshots: readonly Snapshot[],
  whitelist: readonly WhitelistEntry[],
  now: number,
): Backup {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: now,
    snapshots: [...snapshots],
    whitelist: [...whitelist],
  };
}

export const backupFileName = (now: number) =>
  `echo-backup-${new Date(now).toISOString().slice(0, 10)}.json`;

// Echo writes "format" first, but a backup edited by hand may move it: look at the start only
const BACKUP_MARKER = /"format"\s*:\s*"echo-backup"/;
const SNIFF_BYTES = 4096;

/** Cheap check on the beginning of a file; parseBackup still validates everything */
export function looksLikeBackup(head: string): boolean {
  return head.trimStart().startsWith('{') && BACKUP_MARKER.test(head);
}

/** Tells an Echo backup from an Instagram export without reading the whole file */
export async function isBackupFile(file: Blob): Promise<boolean> {
  return looksLikeBackup(await file.slice(0, SNIFF_BYTES).text());
}

/** Parses and validates a backup file; every field is checked before anything is restored */
export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('INVALID_JSON');
  }
  if (!isRecord(data) || data.format !== BACKUP_FORMAT) throw new BackupError('NOT_A_BACKUP');
  if (data.version !== BACKUP_VERSION) {
    throw new BackupError('UNSUPPORTED_VERSION', String(data.version));
  }
  if (!isTime(data.createdAt)) throw new BackupError('INVALID_DATA', 'createdAt');
  if (!Array.isArray(data.snapshots) || !data.snapshots.every(isSnapshot)) {
    throw new BackupError('INVALID_DATA', 'snapshots');
  }
  if (!Array.isArray(data.whitelist) || !data.whitelist.every(isWhitelistEntry)) {
    throw new BackupError('INVALID_DATA', 'whitelist');
  }
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: data.createdAt,
    snapshots: data.snapshots,
    whitelist: data.whitelist,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const isTime = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

// Same shape as the parser output: normalized, no whitespace
const isUsername = (value: unknown): value is string =>
  typeof value === 'string' && /^\S{1,100}$/.test(value);

const isOptional = <T>(value: unknown, check: (v: unknown) => v is T) =>
  value === undefined || check(value);

const isString = (value: unknown): value is string => typeof value === 'string';

function isAccount(value: unknown): value is Account {
  return (
    isRecord(value) &&
    isUsername(value.username) &&
    isOptional(value.timestamp, isTime) &&
    isOptional(value.displayName, isString)
  );
}

const isAccountList = (value: unknown): value is Account[] =>
  Array.isArray(value) && value.every(isAccount);

function isExtras(value: unknown): value is ExtraLists {
  return (
    isRecord(value) &&
    isOptional(value.recentlyUnfollowed, isAccountList) &&
    isOptional(value.pendingRequests, isAccountList) &&
    isOptional(value.closeFriends, isAccountList)
  );
}

function isSnapshot(value: unknown): value is Snapshot {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    isTime(value.exportedAt) &&
    isTime(value.createdAt) &&
    isOptional(value.label, isString) &&
    isAccountList(value.followers) &&
    isAccountList(value.following) &&
    isExtras(value.extras)
  );
}

function isWhitelistEntry(value: unknown): value is WhitelistEntry {
  return isRecord(value) && isUsername(value.username) && isTime(value.addedAt);
}
