// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import JSZip from 'jszip';
import { buildVirtualZip } from '../test/virtualZip.ts';
import { readZipEntries, readZipEntryText, ZipFormatError, type ZipSource } from './zip.ts';

const FIXTURES = join(import.meta.dirname, '../../tests/fixtures/zips');
const GIB = 1024 ** 3;
const MIB = 1024 ** 2;

const bytesSource = (bytes: Uint8Array): ZipSource => new Blob([bytes as BlobPart]);

function defined<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('Unexpected undefined');
  return value;
}

async function readAll(source: ZipSource): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const entry of await readZipEntries(source)) {
    if (!entry.dir) out[entry.path] = await readZipEntryText(source, entry);
  }
  return out;
}

describe('readZipEntries / readZipEntryText', () => {
  it('reads every file of a real fixture like JSZip does', async () => {
    const bytes = readFileSync(join(FIXTURES, 'nominal.zip'));
    const zip = await JSZip.loadAsync(bytes);
    const expected: Record<string, string> = {};
    for (const file of Object.values(zip.files)) {
      if (!file.dir) expected[file.name] = await file.async('string');
    }
    expect(await readAll(bytesSource(bytes))).toEqual(expected);
  });

  it('reads stored and deflated entries, folders and UTF-8 names', async () => {
    const zip = new JSZip();
    zip.file('a/stored.json', '["stored"]', { compression: 'STORE' });
    zip.file('a/deflated.json', '["é", "日本"]'.repeat(50), { compression: 'DEFLATE' });
    zip.folder('empty');
    const source = bytesSource(await zip.generateAsync({ type: 'uint8array' }));

    const entries = await readZipEntries(source);
    expect(entries.map((e) => [e.path, e.dir, e.method])).toEqual(
      expect.arrayContaining([
        ['a/stored.json', false, 0],
        ['a/deflated.json', false, 8],
        ['empty/', true, 0],
      ]),
    );
    expect(await readAll(source)).toMatchObject({
      'a/stored.json': '["stored"]',
      'a/deflated.json': '["é", "日本"]'.repeat(50),
    });
  });

  it('finds the end record behind an archive comment', async () => {
    const source = buildVirtualZip([{ path: 'x.json', content: '[1]' }], {
      comment: 'Instagram export',
    });
    expect(await readAll(source)).toEqual({ 'x.json': '[1]' });
  });

  it('reads ZIP64 records even for a small archive', async () => {
    const source = buildVirtualZip([{ path: 'x.json', content: '[2]' }], { zip64: true });
    const [entry] = await readZipEntries(source);
    expect(entry).toMatchObject({ path: 'x.json', compressedSize: expect.any(Number) as number });
    expect(await readAll(source)).toEqual({ 'x.json': '[2]' });
  });

  it('reads a 6 GB archive while loading only a few kilobytes of it', async () => {
    const source = buildVirtualZip([
      { path: 'media/videos/huge.mp4', zeros: 5 * GIB },
      { path: 'media/photos/big.jpg', zeros: GIB },
      { path: 'connections/followers_and_following/followers_1.json', content: '["ana"]' },
    ]);
    expect(source.size).toBeGreaterThan(6 * GIB);

    const entries = await readZipEntries(source);
    expect(entries.map((e) => e.uncompressedSize)).toEqual([5 * GIB, GIB, 7]);
    const followers = entries[2];
    expect(followers?.localHeaderOffset).toBeGreaterThan(6 * GIB);
    expect(await readZipEntryText(source, defined(followers))).toBe('["ana"]');

    // Only the tail, the central directory and the needed entry were read
    const read = source.reads.reduce((sum, [start, end]) => sum + end - start, 0);
    expect(read).toBeLessThan(MIB);
  });

  describe('errors', () => {
    const expectZipError = (promise: Promise<unknown>, message: RegExp) =>
      expect(promise).rejects.toThrow(
        expect.objectContaining({
          name: 'ZipFormatError',
          message: expect.stringMatching(message) as string,
        }),
      );

    it('rejects a file too small to be a ZIP', async () => {
      await expectZipError(readZipEntries(bytesSource(new Uint8Array(10))), /too small/);
    });

    it('rejects a file without end of central directory', async () => {
      await expectZipError(readZipEntries(bytesSource(new Uint8Array(100))), /not found/);
    });

    it('rejects a central directory out of bounds', async () => {
      const eocd = new Uint8Array(22);
      const view = new DataView(eocd.buffer);
      view.setUint32(0, 0x06054b50, true);
      view.setUint16(10, 1, true);
      view.setUint32(12, 46, true);
      view.setUint32(16, 1000, true);
      await expectZipError(readZipEntries(bytesSource(eocd)), /out of bounds/);
    });

    it('rejects a corrupt central directory entry', async () => {
      const bytes = await new JSZip().file('a.json', '[]').generateAsync({ type: 'uint8array' });
      const eocd = bytes.byteLength - 22;
      const directory = new DataView(bytes.buffer).getUint32(eocd + 16, true);
      bytes[directory] = 0;
      await expectZipError(readZipEntries(bytesSource(bytes)), /Invalid central directory/);
    });

    it('rejects a truncated central directory', async () => {
      const bytes = await new JSZip().file('a.json', '[]').generateAsync({ type: 'uint8array' });
      const view = new DataView(bytes.buffer);
      const directory = view.getUint32(bytes.byteLength - 22 + 16, true);
      view.setUint16(directory + 28, 500, true); // name longer than the directory
      await expectZipError(readZipEntries(bytesSource(bytes)), /Truncated central directory/);
    });

    it('rejects ZIP64 markers without their extra field', async () => {
      const bytes = await new JSZip().file('a.json', '[]').generateAsync({ type: 'uint8array' });
      const view = new DataView(bytes.buffer);
      const directory = view.getUint32(bytes.byteLength - 22 + 16, true);
      view.setUint32(directory + 24, 0xffffffff, true);
      await expectZipError(readZipEntries(bytesSource(bytes)), /Missing ZIP64 extra field/);
    });

    it('rejects a truncated ZIP64 extra field', async () => {
      const source = buildVirtualZip([{ path: 'a.json', content: '[]' }], { zip64: true });
      const bytes = new Uint8Array(await source.slice().arrayBuffer());
      const view = new DataView(bytes.buffer);
      // Find the central entry and shrink its ZIP64 field to 8 bytes
      const directory = bytes.findIndex(
        (_, i) => i + 4 <= bytes.byteLength && view.getUint32(i, true) === 0x02014b50,
      );
      view.setUint16(directory + 46 + 'a.json'.length + 2, 8, true);
      await expectZipError(readZipEntries(bytesSource(bytes)), /Truncated ZIP64 extra field/);
    });

    it('rejects a ZIP64 end record without its locator', async () => {
      const eocd = new Uint8Array(22);
      const view = new DataView(eocd.buffer);
      view.setUint32(0, 0x06054b50, true);
      view.setUint16(10, 0xffff, true);
      await expectZipError(readZipEntries(bytesSource(eocd)), /locator not found/);
    });

    it('rejects a ZIP64 locator pointing to garbage or out of bounds', async () => {
      const make = (recordOffset: number) => {
        const bytes = new Uint8Array(100 + 20 + 22);
        const view = new DataView(bytes.buffer);
        view.setUint32(100, 0x07064b50, true);
        view.setUint32(108, recordOffset, true);
        view.setUint32(120, 0x06054b50, true);
        view.setUint16(130, 0xffff, true);
        return bytesSource(bytes);
      };
      await expectZipError(readZipEntries(make(0)), /Invalid ZIP64/);
      await expectZipError(readZipEntries(make(5000)), /ZIP64 record out of bounds/);
    });

    it('refuses encrypted entries and unknown compression methods', async () => {
      const source = buildVirtualZip([
        { path: 'secret.json', content: '[]', flags: 1 },
        { path: 'lzma.json', content: '[]', method: 14 },
      ]);
      const [secret, lzma] = await readZipEntries(source);
      await expectZipError(readZipEntryText(source, defined(secret)), /Encrypted/);
      await expectZipError(
        readZipEntryText(source, defined(lzma)),
        /Unsupported compression method 14/,
      );
    });

    it('refuses entries whose header or data lie outside the file', async () => {
      const source = buildVirtualZip([{ path: 'a.json', content: '[]' }]);
      const [entry] = await readZipEntries(source);
      await expectZipError(
        readZipEntryText(source, { ...defined(entry), localHeaderOffset: source.size }),
        /out of bounds/,
      );
      await expectZipError(
        readZipEntryText(source, { ...defined(entry), compressedSize: source.size }),
        /out of bounds/,
      );
      await expectZipError(
        readZipEntryText(source, { ...defined(entry), localHeaderOffset: 1 }),
        /Invalid local header/,
      );
    });

    it('surfaces corrupt deflate data', async () => {
      const zip = buildVirtualZip([
        {
          path: 'a.json',
          content: JSON.stringify(
            Array.from({ length: 200 }, (_, i) => `user_${String(i * 7919)}`),
          ),
        },
      ]);
      const bytes = new Uint8Array(await zip.slice().arrayBuffer());
      bytes.fill(0xff, 40, 60); // inside the deflated data
      const broken = bytesSource(bytes);
      const [entry] = await readZipEntries(broken);
      await expect(readZipEntryText(broken, defined(entry))).rejects.toThrow();
    });
  });

  it('exposes a dedicated error class', () => {
    expect(new ZipFormatError('x')).toBeInstanceOf(Error);
  });
});
