import JSZip from 'jszip';
import { fixMojibake } from './encoding.ts';
import { exportDateFromName } from './exportDate.ts';
import type { Account, ExtraLists, ParsedExport } from './types.ts';

// Pure, DOM-free parsing of the Instagram export: it runs as-is inside a Web Worker.

export type ParseErrorCode =
  | 'EMPTY_ARCHIVE' // ZIP without any file
  | 'HTML_EXPORT' // Export made in HTML instead of JSON
  | 'MISSING_FILE' // followers_N.json or following.json not found
  | 'INVALID_JSON' // A main file is not valid JSON
  | 'UNKNOWN_FORMAT' // Valid JSON with an unexpected structure: Meta probably changed the format
  | 'UNSUPPORTED_FILE' // Neither a readable ZIP nor JSON files
  | 'TOO_LARGE'; // Probably an "all your data" export: too heavy to open on a phone

export type MainList = 'followers' | 'following';

interface ExportParseErrorDetails {
  missing?: MainList[];
  file?: string;
  bytes?: number;
  cause?: unknown;
}

export class ExportParseError extends Error {
  override readonly name = 'ExportParseError';
  readonly code: ParseErrorCode;
  /** MISSING_FILE: which main lists were not found */
  readonly missing: MainList[];
  /** INVALID_JSON, UNKNOWN_FORMAT, TOO_LARGE: path of the offending file */
  readonly file: string | undefined;
  /** TOO_LARGE: size of the file, in bytes */
  readonly bytes: number | undefined;

  constructor(code: ParseErrorCode, details: ExportParseErrorDetails = {}) {
    const suffix = details.file ?? details.missing?.join(', ');
    super(suffix ? `${code}: ${suffix}` : code, { cause: details.cause });
    this.code = code;
    this.missing = details.missing ?? [];
    this.file = details.file;
    this.bytes = details.bytes;
  }
}

export interface ParseOptions {
  /** Called with a ratio from 0 to 1 as files are read */
  onProgress?: (ratio: number) => void;
  /** Largest file accepted, in bytes (MAX_EXPORT_BYTES by default) */
  maxBytes?: number;
}

/**
 * JSZip reads the whole archive into memory. A "followers and following" export weighs a few
 * MB; beyond this, it is most likely an "all your data" export that can crash a phone.
 * Reading the archive without loading it whole is tracked in issue #23.
 */
export const MAX_EXPORT_BYTES = 100 * 1024 * 1024;

// A file from the archive (or a JSON file dropped directly), read lazily
interface SourceEntry {
  path: string;
  read: () => Promise<string>;
}

const FOLLOWERS_FILE = /^followers(?:_(\d+))?\.json$/i;
const FOLLOWING_FILE = /^following\.json$/i;
const HTML_MAIN_FILE = /^(?:followers(?:_\d+)?|following)\.html$/i;
const MAIN_FOLDER = 'followers_and_following/';

const EXTRA_FILES: Record<keyof ExtraLists, string> = {
  recentlyUnfollowed: 'recently_unfollowed_profiles.json',
  pendingRequests: 'pending_follow_requests.json',
  closeFriends: 'close_friends.json',
};

/**
 * Reads an Instagram export (the ZIP, or the JSON files themselves) and extracts the
 * followers, the following and the optional secondary lists.
 * Throws an ExportParseError whose code tells the UI what to ask the user.
 */
export async function parseExport(
  input: File | readonly File[],
  options: ParseOptions = {},
): Promise<ParsedExport> {
  const files: readonly File[] = input instanceof File ? [input] : input;
  const maxBytes = options.maxBytes ?? MAX_EXPORT_BYTES;
  const tooLarge = files.find((file) => file.size > maxBytes);
  if (tooLarge)
    throw new ExportParseError('TOO_LARGE', { file: tooLarge.name, bytes: tooLarge.size });
  const entries = await collectEntries(files);

  const followerEntries = preferMainFolder(
    entries.filter((e) => FOLLOWERS_FILE.test(basename(e.path))),
  ).sort((a, b) => followersIndex(a.path) - followersIndex(b.path));
  const followingEntry = preferMainFolder(
    entries.filter((e) => FOLLOWING_FILE.test(basename(e.path))),
  )[0];

  if (followerEntries.length === 0 || !followingEntry) {
    if (entries.some((e) => HTML_MAIN_FILE.test(basename(e.path)))) {
      throw new ExportParseError('HTML_EXPORT');
    }
    const missing: MainList[] = [];
    if (followerEntries.length === 0) missing.push('followers');
    if (!followingEntry) missing.push('following');
    throw new ExportParseError('MISSING_FILE', { missing });
  }

  const extraEntries = (Object.keys(EXTRA_FILES) as (keyof ExtraLists)[]).flatMap((key) => {
    const entry = preferMainFolder(entries.filter((e) => basename(e.path) === EXTRA_FILES[key]))[0];
    return entry ? [{ key, entry }] : [];
  });

  const total = followerEntries.length + 1 + extraEntries.length;
  let done = 0;
  options.onProgress?.(0);
  const step = () => {
    done += 1;
    options.onProgress?.(done / total);
  };

  const followerItems: unknown[] = [];
  for (const entry of followerEntries) {
    followerItems.push(...listItems(await readJson(entry), entry.path));
    step();
  }
  const following = toAccounts(listItems(await readJson(followingEntry), followingEntry.path));
  step();

  // Secondary lists are a bonus: a missing or unreadable file only hides the related feature
  const extras: ExtraLists = {};
  for (const { key, entry } of extraEntries) {
    try {
      extras[key] = toAccounts(listItems(await readJson(entry), entry.path));
    } catch {
      // Leave the list undefined
    }
    step();
  }

  const result: ParsedExport = { followers: toAccounts(followerItems), following, extras };
  // The archive name ("instagram-<account>-2026-12-04-...") or its root folder carries the date
  const exportedAt = [...files.map((file) => file.name), ...entries.map((e) => e.path)]
    .map(exportDateFromName)
    .find((date) => date !== undefined);
  if (exportedAt !== undefined) result.exportedAt = exportedAt;
  return result;
}

async function collectEntries(files: readonly File[]): Promise<SourceEntry[]> {
  const entries: SourceEntry[] = [];
  let sawArchive = false;

  for (const file of files) {
    if (await isZip(file)) {
      sawArchive = true;
      entries.push(...(await zipEntries(file)));
    } else {
      entries.push({ path: file.name, read: () => file.text() });
    }
  }

  if (entries.length === 0 && sawArchive) throw new ExportParseError('EMPTY_ARCHIVE');
  if (!sawArchive && !entries.some((e) => /\.(?:json|html)$/i.test(e.path))) {
    throw new ExportParseError('UNSUPPORTED_FILE');
  }
  return entries;
}

// ZIP files start with "PK": a local file header (03 04) or, for an empty archive, the end record (05 06)
async function isZip(file: File): Promise<boolean> {
  const header = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  return header[0] === 0x50 && header[1] === 0x4b && (header[2] === 0x03 || header[2] === 0x05);
}

async function zipEntries(file: File): Promise<SourceEntry[]> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(await file.arrayBuffer());
  } catch (cause) {
    throw new ExportParseError('UNSUPPORTED_FILE', { file: file.name, cause });
  }
  // Only the central directory is read here; each file is decompressed on demand
  return Object.values(zip.files)
    .filter((f) => !f.dir && !f.name.includes('__MACOSX/') && !basename(f.name).startsWith('._'))
    .map((f) => ({ path: f.name, read: () => f.async('string') }));
}

// A full "all your data" export may contain homonyms elsewhere: prefer the expected folder
function preferMainFolder(entries: SourceEntry[]): SourceEntry[] {
  const inFolder = entries.filter((e) => e.path.includes(MAIN_FOLDER));
  return inFolder.length > 0 ? inFolder : entries;
}

async function readJson(entry: SourceEntry): Promise<unknown> {
  const text = await entry.read();
  try {
    return JSON.parse(text);
  } catch (cause) {
    throw new ExportParseError('INVALID_JSON', { file: entry.path, cause });
  }
}

// Followers files are top-level arrays; following is wrapped in { relationships_following: [...] }
function listItems(data: unknown, file: string): unknown[] {
  if (Array.isArray(data)) return data;
  if (isRecord(data)) {
    const list = Object.entries(data).find(
      ([key, value]) => key.startsWith('relationships_') && Array.isArray(value),
    );
    if (list) return list[1] as unknown[];
  }
  throw new ExportParseError('UNKNOWN_FORMAT', { file });
}

// Normalizes and deduplicates, keeping the earliest timestamp of a repeated account
function toAccounts(items: readonly unknown[]): Account[] {
  const accounts = new Map<string, Account>();
  for (const item of items) {
    const account = toAccount(item);
    if (!account) continue;
    const existing = accounts.get(account.username);
    if (!existing) {
      accounts.set(account.username, account);
      continue;
    }
    if (
      account.timestamp !== undefined &&
      (existing.timestamp === undefined || account.timestamp < existing.timestamp)
    ) {
      existing.timestamp = account.timestamp;
    }
    existing.displayName ??= account.displayName;
  }
  return [...accounts.values()];
}

function toAccount(item: unknown): Account | null {
  if (!isRecord(item)) return null;

  // Format C (secondary lists): labels are localized, so read by position:
  // 0 = bio website, 1 = display name, 2 = username
  if (Array.isArray(item.label_values)) {
    const values = item.label_values.map((entry) => (isRecord(entry) ? asString(entry.value) : ''));
    const username = normalizeUsername(values[2] ?? '');
    if (!username) return null;
    return buildAccount(username, toTimestamp(item.timestamp), fixMojibake(values[1] ?? '').trim());
  }

  // Formats A and B: username in value (followers), else title (following), else the href
  const first: unknown = Array.isArray(item.string_list_data)
    ? item.string_list_data[0]
    : undefined;
  const data = isRecord(first) ? first : {};
  const username = normalizeUsername(
    asString(data.value) || asString(item.title) || usernameFromHref(asString(data.href)),
  );
  if (!username) return null;
  return buildAccount(username, toTimestamp(data.timestamp) ?? toTimestamp(item.timestamp), '');
}

function buildAccount(
  username: string,
  timestamp: number | undefined,
  displayName: string,
): Account {
  const account: Account = { username };
  if (timestamp !== undefined) account.timestamp = timestamp;
  if (displayName) account.displayName = displayName;
  return account;
}

function normalizeUsername(raw: string): string {
  return raw.replace(/\s+/g, '').replace(/^@/, '').toLowerCase();
}

// https://www.instagram.com/<username> or https://www.instagram.com/_u/<username>
function usernameFromHref(href: string): string {
  if (!href) return '';
  try {
    const segments = new URL(href).pathname.split('/').filter((s) => s && s !== '_u');
    return decodeURIComponent(segments.at(-1) ?? '');
  } catch {
    return '';
  }
}

function toTimestamp(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function basename(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}

function followersIndex(path: string): number {
  return Number(FOLLOWERS_FILE.exec(basename(path))?.[1] ?? 0);
}
