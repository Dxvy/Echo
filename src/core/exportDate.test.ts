// @vitest-environment node
import { exportDateFromName, resolveExportedAt } from './exportDate.ts';
import type { ParsedExport } from './types.ts';

const noonUtc = (year: number, month: number, day: number) => Date.UTC(year, month - 1, day, 12);

describe('exportDateFromName', () => {
  it.each([
    ['instagram-davy.m-2026-12-04-AbC123.zip', noonUtc(2026, 12, 4)],
    ['instagram-le_petit.atelier-2026-01-31-x9', noonUtc(2026, 1, 31)],
    ['instagram-user-2025-06-01.zip', noonUtc(2025, 6, 1)],
    [
      'instagram-user-2025-06-01/connections/followers_and_following/following.json',
      noonUtc(2025, 6, 1),
    ],
    ['Downloads/INSTAGRAM-User-2024-02-29-abc.zip', noonUtc(2024, 2, 29)],
  ])('reads the date in %s', (name, expected) => {
    expect(exportDateFromName(name)).toBe(expected);
  });

  it.each([
    'export.zip',
    'nominal.zip',
    'instagram-fixture-nominal/connections/followers_and_following/following.json',
    'instagram-user-2026-13-01.zip',
    'instagram-user-2026-02-31.zip',
    'instagram-user-20261204.zip',
    'my-instagram-user-2026-12-04.zip',
    'instagram-user-2026-12-045.zip',
  ])('finds no date in %s', (name) => {
    expect(exportDateFromName(name)).toBeUndefined();
  });

  it('keeps the same calendar day in every time zone', () => {
    const date = new Date(exportDateFromName('instagram-u-2026-12-04-x.zip') ?? 0);
    expect(date.toISOString()).toBe('2026-12-04T12:00:00.000Z');
  });
});

describe('resolveExportedAt', () => {
  const parsed = (overrides: Partial<ParsedExport>): ParsedExport => ({
    followers: [],
    following: [],
    extras: {},
    ...overrides,
  });

  it('prefers the date read from the archive name', () => {
    expect(
      resolveExportedAt(
        parsed({ exportedAt: 42, followers: [{ username: 'a', timestamp: 99 }] }),
        1,
      ),
    ).toBe(42);
  });

  it('falls back to the most recent relationship, in ms', () => {
    const data = parsed({
      followers: [{ username: 'a', timestamp: 100 }, { username: 'b' }],
      following: [{ username: 'c', timestamp: 300 }],
    });
    expect(resolveExportedAt(data, 1)).toBe(300_000);
  });

  it('falls back to the import time when nothing is dated', () => {
    expect(resolveExportedAt(parsed({ followers: [{ username: 'a' }] }), 1234)).toBe(1234);
  });
});
