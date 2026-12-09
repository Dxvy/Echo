// @vitest-environment node
import {
  BackupError,
  backupFileName,
  createBackup,
  isBackupFile,
  looksLikeBackup,
  parseBackup,
  type BackupErrorCode,
} from './backup.ts';
import type { Snapshot } from './types.ts';

const snapshot: Snapshot = {
  id: 'snap-1',
  exportedAt: 1_764_849_600_000,
  createdAt: 1_764_900_000_000,
  followers: [{ username: 'ana', timestamp: 1_700_000_000 }],
  following: [{ username: 'ben' }],
};
const whitelist = [{ username: 'ben', addedAt: 1_764_000_000_000 }];

const backupText = (overrides: Record<string, unknown> = {}) =>
  JSON.stringify({ ...createBackup([snapshot], whitelist, 1_765_000_000_000), ...overrides });

function expectError(text: string, code: BackupErrorCode) {
  try {
    parseBackup(text);
  } catch (error) {
    expect(error).toBeInstanceOf(BackupError);
    expect((error as BackupError).code).toBe(code);
    return;
  }
  throw new Error(`Expected ${code}`);
}

describe('createBackup / parseBackup', () => {
  it('round-trips every snapshot and the whitelist', () => {
    const backup = createBackup([snapshot], whitelist, 1_765_000_000_000);
    expect(backup).toEqual({
      format: 'echo-backup',
      version: 1,
      createdAt: 1_765_000_000_000,
      snapshots: [snapshot],
      whitelist,
    });
    expect(parseBackup(JSON.stringify(backup))).toEqual(backup);
  });

  it('accepts an empty backup', () => {
    expect(parseBackup(JSON.stringify(createBackup([], [], 0))).snapshots).toEqual([]);
  });

  it('names the file after the day it was made', () => {
    expect(backupFileName(Date.UTC(2026, 11, 9, 15))).toBe('echo-backup-2026-12-09.json');
  });
});

describe('backups made before v1', () => {
  it('are still accepted, without the secondary lists and label they used to hold', () => {
    const legacy = JSON.parse(backupText()) as { snapshots: Record<string, unknown>[] };
    const [first] = legacy.snapshots;
    if (first)
      Object.assign(first, { label: 'Décembre', extras: { closeFriends: [{ username: 'a' }] } });

    expect(parseBackup(JSON.stringify(legacy)).snapshots).toEqual([snapshot]);
  });
});

describe('parseBackup validation', () => {
  it('rejects a file that is not JSON', () => {
    expectError('{ nope', 'INVALID_JSON');
  });

  it.each([
    ['[]'],
    ['null'],
    [JSON.stringify({ format: 'other' })],
    [JSON.stringify({ snapshots: [] })],
  ])('rejects JSON that is not an Echo backup: %s', (text) => {
    expectError(text, 'NOT_A_BACKUP');
  });

  it('rejects a backup from a newer version', () => {
    expectError(backupText({ version: 2 }), 'UNSUPPORTED_VERSION');
  });

  it.each<[string, Record<string, unknown>]>([
    ['createdAt', { createdAt: 'yesterday' }],
    ['snapshots list', { snapshots: {} }],
    ['snapshot id', { snapshots: [{ ...snapshot, id: '' }] }],
    ['export date', { snapshots: [{ ...snapshot, exportedAt: -1 }] }],
    ['import date', { snapshots: [{ ...snapshot, createdAt: null }] }],
    ['followers', { snapshots: [{ ...snapshot, followers: [{ username: 'has space' }] }] }],
    ['following', { snapshots: [{ ...snapshot, following: 'ben' }] }],
    [
      'account date',
      { snapshots: [{ ...snapshot, followers: [{ username: 'a', timestamp: 'x' }] }] },
    ],
    [
      'display name',
      { snapshots: [{ ...snapshot, following: [{ username: 'a', displayName: 1 }] }] },
    ],
    ['whitelist list', { whitelist: 'ben' }],
    ['whitelist entry', { whitelist: [{ username: 'ben' }] }],
    ['snapshot type', { snapshots: ['snap'] }],
  ])('rejects damaged data (%s) before restoring anything', (_field, overrides) => {
    expectError(backupText(overrides), 'INVALID_DATA');
  });

  it('describes the error in its message', () => {
    expect(() => parseBackup(backupText({ version: 9 }))).toThrow('UNSUPPORTED_VERSION: 9');
  });
});

describe('backup detection', () => {
  const backup = JSON.stringify(createBackup([snapshot], whitelist, 0));

  it.each([
    ['a backup written by Echo', backup],
    ['a pretty-printed backup', JSON.stringify(createBackup([], [], 0), null, 2)],
    ['a backup with reordered keys', '{ "version": 1,\n  "format" : "echo-backup" }'],
  ])('recognizes %s', (_case, text) => {
    expect(looksLikeBackup(text)).toBe(true);
  });

  it.each([
    ['an Instagram followers file', '[{"title":"","string_list_data":[]}]'],
    ['an Instagram following file', '{"relationships_following":[]}'],
    ['another JSON with the word', '{"note":"echo-backup"}'],
    ['plain text', 'format: echo-backup'],
  ])('ignores %s', (_case, text) => {
    expect(looksLikeBackup(text)).toBe(false);
  });

  it('only reads the beginning of a file', async () => {
    expect(await isBackupFile(new File([backup], 'echo-backup.json'))).toBe(true);
    expect(
      await isBackupFile(new File([new Uint8Array([0x50, 0x4b, 0x03, 0x04])], 'export.zip')),
    ).toBe(false);
    const late = `{"padding":"${'x'.repeat(5000)}","format":"echo-backup"}`;
    expect(await isBackupFile(new File([late], 'odd.json'))).toBe(false);
  });
});
