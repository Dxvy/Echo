// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import JSZip from 'jszip';
import { buildVirtualZip, VirtualFile } from '../test/virtualZip.ts';
import { compare } from './compare.ts';
import { ExportParseError, MAX_EXPORT_BYTES, parseExport, type ParseErrorCode } from './parser.ts';

const FIXTURES = join(import.meta.dirname, '../../tests/fixtures');

interface ExpectedCounts {
  mutuals: number;
  notFollowingBack: number;
  fans: number;
  followers: number;
  following: number;
}

const expected = JSON.parse(readFileSync(join(FIXTURES, 'expected.json'), 'utf8')) as Record<
  string,
  ExpectedCounts
>;

const fixtureZip = (name: string) =>
  new File([readFileSync(join(FIXTURES, 'zips', `${name}.zip`))], `${name}.zip`);

const jsonFile = (name: string, data: unknown) => new File([JSON.stringify(data)], name);

async function makeZip(files: Record<string, string>): Promise<File> {
  const zip = new JSZip();
  for (const [path, content] of Object.entries(files)) zip.file(path, content);
  return new File([await zip.generateAsync({ type: 'arraybuffer' })], 'export.zip');
}

const follower = (value: string, timestamp = 1_700_000_000) => ({
  title: '',
  media_list_data: [],
  string_list_data: [{ href: `https://www.instagram.com/${value}`, value, timestamp }],
});

const followed = (title: string, timestamp = 1_700_000_000) => ({
  title,
  string_list_data: [{ href: `https://www.instagram.com/_u/${title}`, timestamp }],
});

const following = (...items: unknown[]) => ({ relationships_following: items });

const labeled = (
  username: string,
  displayName: string,
  labels = ['URL', 'Nom', 'Nom de profil'],
) => ({
  timestamp: 1_700_000_000,
  media: [],
  label_values: [
    { label: labels[0], value: '' },
    { label: labels[1], value: displayName },
    { label: labels[2], value: username },
  ],
});

async function expectParseError(
  input: File | File[],
  code: ParseErrorCode,
): Promise<ExportParseError> {
  const error: unknown = await parseExport(input).catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ExportParseError);
  expect((error as ExportParseError).code).toBe(code);
  return error as ExportParseError;
}

describe('parseExport on the fixture archives', () => {
  it.each(Object.entries(expected))('%s.zip matches expected.json', async (name, counts) => {
    const { followers, following: followingList } = await parseExport(fixtureZip(name));
    const result = compare(followers, followingList);

    expect({
      followers: followers.length,
      following: followingList.length,
      mutuals: result.mutuals.length,
      notFollowingBack: result.notFollowingBack.length,
      fans: result.fans.length,
    }).toEqual(counts);
  });

  it('reads usernames and timestamps from the followers and following formats', async () => {
    const { followers, following: followingList } = await parseExport(fixtureZip('nominal'));

    expect(followers).toContainEqual({ username: 'mutual_003', timestamp: 1_700_010_800 });
    expect(followingList).toContainEqual({ username: 'mutual_003', timestamp: 1_700_010_800 });
    expect(followingList.every((a) => /^(mutual|notback)_\d{3}$/.test(a.username))).toBe(true);
  });

  it('merges every followers_N.json file', async () => {
    const { followers } = await parseExport(fixtureZip('multi-file'));
    expect(new Set(followers.map((a) => a.username)).size).toBe(17);
  });

  it('reads secondary lists by position and repairs display names', async () => {
    const { extras } = await parseExport(fixtureZip('nominal'));

    expect(extras.pendingRequests).toEqual([
      { username: 'pending_00', timestamp: 1_700_000_000, displayName: 'Léa Martin' },
      { username: 'pending_01', timestamp: 1_700_000_001, displayName: 'Chloé' },
      { username: 'pending_02', timestamp: 1_700_000_002, displayName: 'José Núñez' },
    ]);
    // The bio website (position 0) is never mistaken for the profile
    expect(extras.recentlyUnfollowed?.[0]).toEqual({
      username: 'gone_00',
      timestamp: 1_700_000_000,
      displayName: 'José Núñez',
    });
    // An empty display name is dropped
    expect(extras.recentlyUnfollowed?.[2]).toEqual({
      username: 'gone_02',
      timestamp: 1_700_000_002,
    });
  });

  it('ignores label text, so English exports work the same way', async () => {
    const { extras } = await parseExport(fixtureZip('english-labels'));
    expect(extras.pendingRequests).toEqual([
      { username: 'pending_en', timestamp: 1_700_000_000, displayName: 'Renée' },
    ]);
  });

  it('leaves missing secondary lists undefined', async () => {
    const { extras } = await parseExport(fixtureZip('english-labels'));
    expect(extras.recentlyUnfollowed).toBeUndefined();
    expect(extras.closeFriends).toBeUndefined();
  });
});

describe('parseExport errors', () => {
  it('rejects an HTML export', async () => {
    await expectParseError(fixtureZip('html-export'), 'HTML_EXPORT');
  });

  it('reports which main file is missing', async () => {
    const error = await expectParseError(fixtureZip('missing-following'), 'MISSING_FILE');
    expect(error.missing).toEqual(['following']);
  });

  it('reports both main files when an archive holds neither', async () => {
    const error = await expectParseError(await makeZip({ 'notes.txt': 'hi' }), 'MISSING_FILE');
    expect(error.missing).toEqual(['followers', 'following']);
  });

  it('reports the followers files when only following.json is present', async () => {
    const error = await expectParseError(
      jsonFile('following.json', following(followed('ana'))),
      'MISSING_FILE',
    );
    expect(error.missing).toEqual(['followers']);
  });

  it('rejects corrupt JSON and names the file', async () => {
    const error = await expectParseError(fixtureZip('invalid-json'), 'INVALID_JSON');
    expect(error.file).toMatch(/followers_1\.json$/);
    expect(error.message).toContain('followers_1.json');
  });

  it('rejects an empty archive', async () => {
    await expectParseError(fixtureZip('empty'), 'EMPTY_ARCHIVE');
  });

  it('rejects an archive that only contains folders', async () => {
    const zip = new JSZip();
    zip.folder('instagram-user-2026-12-04/connections');
    const file = new File([await zip.generateAsync({ type: 'arraybuffer' })], 'export.zip');
    await expectParseError(file, 'EMPTY_ARCHIVE');
  });

  it('flags valid JSON with an unexpected structure as an unknown format', async () => {
    const error = await expectParseError(
      [jsonFile('followers_1.json', [follower('ana')]), jsonFile('following.json', {})],
      'UNKNOWN_FORMAT',
    );
    expect(error.file).toBe('following.json');
  });

  it('flags a JSON scalar where a list is expected as an unknown format', async () => {
    await expectParseError(
      [jsonFile('followers_1.json', 42), jsonFile('following.json', following())],
      'UNKNOWN_FORMAT',
    );
  });

  it('refuses a main list too heavy to hold in memory, before reading it', async () => {
    const error: unknown = await parseExport(fixtureZip('nominal'), { maxBytes: 100 }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ExportParseError);
    expect(error).toMatchObject({ code: 'TOO_LARGE' });
    expect((error as ExportParseError).file).toMatch(/followers_1\.json$/);
    expect((error as ExportParseError).bytes).toBeGreaterThan(100);
  });

  it('applies the limit to JSON files dropped directly', async () => {
    const error = await parseExport(
      [jsonFile('followers_1.json', [follower('ana')]), jsonFile('following.json', following())],
      { maxBytes: 50 },
    ).catch((e: unknown) => e);
    expect(error).toMatchObject({ code: 'TOO_LARGE', file: 'followers_1.json' });
  });

  it('skips a secondary list too heavy to read', async () => {
    const file = await makeZip({
      'followers_1.json': JSON.stringify([follower('ana')]),
      'following.json': JSON.stringify(following(followed('ana'))),
      'close_friends.json': JSON.stringify({
        relationships_close_friends: Array(50).fill(follower('bob')),
      }),
    });
    const result = await parseExport(file, { maxBytes: 1000 });
    expect(result.followers).toHaveLength(1);
    expect(result.extras.closeFriends).toBeUndefined();
  });

  it('keeps the default limit at 100 MB per list file', () => {
    expect(MAX_EXPORT_BYTES).toBe(100 * 1024 * 1024);
  });

  it('parses a multi-GB "all your data" export without loading it', async () => {
    const folder = 'instagram-user-2026-12-04/connections/followers_and_following/';
    const source = buildVirtualZip([
      { path: 'instagram-user-2026-12-04/media/posts/video.mp4', zeros: 3 * 1024 ** 3 },
      {
        path: `${folder}followers_1.json`,
        content: JSON.stringify([follower('ana'), follower('bob')]),
      },
      { path: 'instagram-user-2026-12-04/media/reels/reel.mp4', zeros: 2 * 1024 ** 3 },
      { path: `${folder}following.json`, content: JSON.stringify(following(followed('ana'))) },
    ]);
    const file = new VirtualFile(source, 'instagram-user-2026-12-04-abc.zip');
    expect(file.size).toBeGreaterThan(5 * 1024 ** 3);

    const result = await parseExport(file);
    expect(result.followers.map((a) => a.username)).toEqual(['ana', 'bob']);
    expect(result.following.map((a) => a.username)).toEqual(['ana']);
    const read = source.reads.reduce((sum, [start, end]) => sum + end - start, 0);
    expect(read).toBeLessThan(1024 ** 2);
  });

  it('rejects a file that is neither a ZIP nor JSON', async () => {
    await expectParseError(new File(['just a picture'], 'photo.png'), 'UNSUPPORTED_FILE');
  });

  it('rejects a corrupt ZIP', async () => {
    const bytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00, 0x01, 0x02]);
    await expectParseError(new File([bytes], 'broken.zip'), 'UNSUPPORTED_FILE');
  });
});

describe('parseExport normalization', () => {
  it('lowercases, trims, strips spaces and @, then deduplicates', async () => {
    const zip = await makeZip({
      'followers_1.json': JSON.stringify([
        follower(' Ana '),
        follower('ANA', 1_600_000_000),
        follower('@ben'),
        follower('Cl eo'),
      ]),
      'following.json': JSON.stringify(following(followed('Ben'), followed('ben'))),
    });
    const { followers, following: followingList } = await parseExport(zip);

    // The earliest timestamp of a duplicate wins: the relationship started then
    expect(followers).toEqual([
      { username: 'ana', timestamp: 1_600_000_000 },
      { username: 'ben', timestamp: 1_700_000_000 },
      { username: 'cleo', timestamp: 1_700_000_000 },
    ]);
    expect(followingList).toEqual([{ username: 'ben', timestamp: 1_700_000_000 }]);
  });

  it('falls back to the last segment of href, ignoring _u', async () => {
    const zip = await makeZip({
      'followers_1.json': JSON.stringify([
        { title: '', string_list_data: [{ href: 'https://www.instagram.com/From_Href' }] },
      ]),
      'following.json': JSON.stringify(
        following({
          title: '',
          string_list_data: [{ href: 'https://www.instagram.com/_u/other.user/' }],
        }),
      ),
    });
    const { followers, following: followingList } = await parseExport(zip);

    expect(followers).toEqual([{ username: 'from_href' }]);
    expect(followingList).toEqual([{ username: 'other.user' }]);
  });

  it('skips entries without any usable username', async () => {
    const zip = await makeZip({
      'followers_1.json': JSON.stringify([
        null,
        'text',
        { title: '' },
        { title: '', string_list_data: [{ href: 'not a url' }] },
        { title: '', string_list_data: [{ href: '' }] },
        { title: '', string_list_data: [{ href: 'https://www.instagram.com/' }] },
        follower('ana'),
      ]),
      'following.json': JSON.stringify(following({ title: '   ' }, followed('ben'))),
      'pending_follow_requests.json': JSON.stringify([
        { timestamp: 1, label_values: [{ value: '' }, { value: 'No username' }] },
        { label_values: ['bad', 42, { value: 'zoe' }] },
      ]),
    });
    const result = await parseExport(zip);

    expect(result.followers).toEqual([{ username: 'ana', timestamp: 1_700_000_000 }]);
    expect(result.following).toEqual([{ username: 'ben', timestamp: 1_700_000_000 }]);
    expect(result.extras.pendingRequests).toEqual([{ username: 'zoe' }]);
  });

  it('ignores invalid timestamps and falls back to the entry timestamp', async () => {
    const zip = await makeZip({
      'followers_1.json': JSON.stringify([
        { title: '', string_list_data: [{ value: 'ana', timestamp: 'soon' }] },
        { title: '', timestamp: 1_650_000_000, string_list_data: [{ value: 'ben' }] },
        { title: '', string_list_data: [{ value: 'cleo', timestamp: -5 }] },
      ]),
      'following.json': JSON.stringify(following(followed('ana'))),
    });
    const { followers } = await parseExport(zip);

    expect(followers).toEqual([
      { username: 'ana' },
      { username: 'ben', timestamp: 1_650_000_000 },
      { username: 'cleo' },
    ]);
  });

  it('keeps the first display name and the earliest date of a repeated secondary entry', async () => {
    const zip = await makeZip({
      'followers_1.json': JSON.stringify([follower('ana')]),
      'following.json': JSON.stringify(following(followed('ana'))),
      'close_friends.json': JSON.stringify([
        { ...labeled('ana', ''), timestamp: 30 },
        { ...labeled('ana', 'Ana B'), timestamp: 10 },
        { ...labeled('ana', 'Other'), timestamp: 20 },
      ]),
    });
    const { extras } = await parseExport(zip);
    expect(extras.closeFriends).toEqual([{ username: 'ana', timestamp: 10, displayName: 'Ana B' }]);
  });
});

describe('parseExport export date', () => {
  it('reads the export date from the archive name', async () => {
    const zip = await makeZip({
      'followers_1.json': JSON.stringify([follower('ana')]),
      'following.json': JSON.stringify(following(followed('ana'))),
    });
    const named = new File([await zip.arrayBuffer()], 'instagram-davy-2026-12-04-Ab12.zip');
    expect((await parseExport(named)).exportedAt).toBe(Date.UTC(2026, 11, 4, 12));
  });

  it('falls back to the root folder name inside the archive', async () => {
    const zip = await makeZip({
      'instagram-davy-2026-11-02-x/connections/followers_and_following/followers_1.json':
        JSON.stringify([follower('ana')]),
      'instagram-davy-2026-11-02-x/connections/followers_and_following/following.json':
        JSON.stringify(following(followed('ana'))),
    });
    expect((await parseExport(zip)).exportedAt).toBe(Date.UTC(2026, 10, 2, 12));
  });

  it('leaves the date out when no name carries one', async () => {
    expect((await parseExport(fixtureZip('nominal'))).exportedAt).toBeUndefined();
  });
});

describe('parseExport file discovery', () => {
  it('finds files anywhere in the archive and skips macOS metadata', async () => {
    const zip = await makeZip({
      'deep/nested/path/followers_1.json': JSON.stringify([follower('ana')]),
      'deep/following.json': JSON.stringify(following(followed('ana'))),
      '__MACOSX/deep/._followers_1.json': 'binary junk',
      'deep/._following.json': 'binary junk',
    });
    const result = await parseExport(zip);
    expect(compare(result.followers, result.following).mutuals).toHaveLength(1);
  });

  it('prefers the followers_and_following folder over homonyms elsewhere', async () => {
    const zip = await makeZip({
      'other/following.json': JSON.stringify(following(followed('wrong'))),
      'connections/followers_and_following/following.json': JSON.stringify(
        following(followed('right')),
      ),
      'connections/followers_and_following/followers_1.json': JSON.stringify([follower('ana')]),
    });
    const { following: followingList } = await parseExport(zip);
    expect(followingList).toEqual([{ username: 'right', timestamp: 1_700_000_000 }]);
  });

  it('accepts the JSON files dropped directly, in any order', async () => {
    const result = await parseExport([
      jsonFile('following.json', following(followed('ana'), followed('ben'))),
      jsonFile('followers_2.json', [follower('ben')]),
      jsonFile('followers_1.json', [follower('ana')]),
    ]);

    expect(result.followers.map((a) => a.username)).toEqual(['ana', 'ben']);
    expect(compare(result.followers, result.following).mutuals).toHaveLength(2);
  });

  it('accepts a followers.json without a number and older relationships_* wrappers', async () => {
    const result = await parseExport([
      jsonFile('followers.json', { relationships_followers: [follower('ana')] }),
      jsonFile('following.json', following(followed('ana'))),
    ]);
    expect(result.followers).toEqual([{ username: 'ana', timestamp: 1_700_000_000 }]);
  });

  it('accepts a single JSON file and reports the missing one', async () => {
    const error = await expectParseError(
      jsonFile('followers_1.json', [follower('ana')]),
      'MISSING_FILE',
    );
    expect(error.missing).toEqual(['following']);
  });

  it('does not block on a corrupt or unexpected secondary file', async () => {
    const zip = await makeZip({
      'followers_1.json': JSON.stringify([follower('ana')]),
      'following.json': JSON.stringify(following(followed('ana'))),
      'pending_follow_requests.json': '{ broken',
      'recently_unfollowed_profiles.json': JSON.stringify({ unexpected: true }),
    });
    const { extras } = await parseExport(zip);
    expect(extras).toEqual({});
  });

  it('reports progress from 0 to 1, once per file read', async () => {
    const ratios: number[] = [];
    await parseExport(fixtureZip('multi-file'), { onProgress: (ratio) => ratios.push(ratio) });

    // 2 followers files + following + 2 secondary lists
    expect(ratios).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
  });
});
