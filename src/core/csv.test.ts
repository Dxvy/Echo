// @vitest-environment node
import { csvFileName, toCsv } from './csv.ts';

const BOM = String.fromCharCode(0xfeff);

describe('toCsv', () => {
  it('writes the three columns, one row per account in the given order', () => {
    const csv = toCsv([{ username: 'zoe.art', timestamp: 1_700_000_000 }, { username: 'ana_b' }]);
    expect(csv).toBe(
      `${BOM}username,profile_url,followed_since\r\n` +
        'zoe.art,https://www.instagram.com/zoe.art,2023-11-14\r\n' +
        'ana_b,https://www.instagram.com/ana_b,\r\n',
    );
  });

  it('starts with a byte order mark and uses CRLF line endings', () => {
    const csv = toCsv([{ username: 'a' }]);
    expect(csv.startsWith(BOM)).toBe(true);
    expect(csv.split('\r\n')).toHaveLength(3);
    expect(csv.replaceAll('\r\n', '')).not.toContain('\n');
  });

  it('writes only the header for an empty view', () => {
    expect(toCsv([])).toBe(`${BOM}username,profile_url,followed_since\r\n`);
  });

  it('quotes fields with a comma, a quote or a line break (RFC 4180)', () => {
    const csv = toCsv([{ username: 'a,b' }, { username: 'say"hi' }, { username: 'line\nbreak' }]);
    expect(csv).toContain('"a,b",https://www.instagram.com/a%2Cb,');
    expect(csv).toContain('"say""hi"');
    expect(csv).toContain('"line\nbreak"');
  });

  it.each(['=HYPERLINK("x")', '+1', '-1', '@SUM(A1)', '\tcmd'])(
    'neutralizes a value a spreadsheet would run as a formula: %s',
    (username) => {
      const row = toCsv([{ username }]).split('\r\n')[1] ?? '';
      expect(row.replace(/^"/, '').startsWith("'")).toBe(true);
    },
  );

  it('dates relationships in UTC, whatever the time zone', () => {
    // 2023-12-31T23:30:00Z
    expect(toCsv([{ username: 'a', timestamp: 1_704_065_400 }])).toContain(',2023-12-31\r\n');
  });
});

describe('csvFileName', () => {
  it('names the file after the view and the export date', () => {
    expect(csvFileName('notFollowingBack', Date.UTC(2026, 11, 4, 12))).toBe(
      'echo-not-following-back-2026-12-04.csv',
    );
    expect(csvFileName('mutuals', Date.UTC(2026, 0, 2))).toBe('echo-mutuals-2026-01-02.csv');
  });
});
