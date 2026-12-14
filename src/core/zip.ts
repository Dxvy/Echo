// Minimal ZIP reader that never loads the whole archive: it reads the central directory from
// the end of the file, then decompresses only the entries asked for, straight from Blob slices.
// Decompression uses the native DecompressionStream ('deflate-raw'), available in every browser
// targeted by the build and in Web Workers. ZIP64 is supported, since "all your data" exports
// can exceed 4 GB.

/** The part of Blob the reader needs: lets tests feed a virtual multi-GB archive */
export interface ZipSource {
  readonly size: number;
  slice(start?: number, end?: number): Blob;
}

export interface ZipEntry {
  /** Full path inside the archive, '/' separated */
  path: string;
  /** True for folder entries */
  dir: boolean;
  /** 0 = stored, 8 = deflate */
  method: number;
  /** Bit 0 of the general purpose flag */
  encrypted: boolean;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
}

export class ZipFormatError extends Error {
  override readonly name = 'ZipFormatError';
}

const EOCD_SIGNATURE = 0x06054b50;
const EOCD_SIZE = 22;
const ZIP64_LOCATOR_SIGNATURE = 0x07064b50;
const ZIP64_LOCATOR_SIZE = 20;
const ZIP64_EOCD_SIGNATURE = 0x06064b50;
const CENTRAL_HEADER_SIGNATURE = 0x02014b50;
const CENTRAL_HEADER_SIZE = 46;
const LOCAL_HEADER_SIGNATURE = 0x04034b50;
const LOCAL_HEADER_SIZE = 30;
const ZIP64_EXTRA_ID = 0x0001;
const MAX_COMMENT_SIZE = 0xffff;
const UINT16_MAX = 0xffff;
const UINT32_MAX = 0xffffffff;

const utf8 = new TextDecoder();

/** Lists the entries of the archive by reading its central directory only */
export async function readZipEntries(source: ZipSource): Promise<ZipEntry[]> {
  const { offset, size, count } = await findCentralDirectory(source);
  if (offset + size > source.size) throw new ZipFormatError('Central directory out of bounds');
  const view = await readView(source, offset, offset + size);

  const entries: ZipEntry[] = [];
  let pos = 0;
  for (let i = 0; i < count; i += 1) {
    if (
      pos + CENTRAL_HEADER_SIZE > view.byteLength ||
      view.getUint32(pos, true) !== CENTRAL_HEADER_SIGNATURE
    ) {
      throw new ZipFormatError('Invalid central directory entry');
    }
    const flags = view.getUint16(pos + 8, true);
    const method = view.getUint16(pos + 10, true);
    let compressedSize = view.getUint32(pos + 20, true);
    let uncompressedSize = view.getUint32(pos + 24, true);
    const nameLength = view.getUint16(pos + 28, true);
    const extraLength = view.getUint16(pos + 30, true);
    const commentLength = view.getUint16(pos + 32, true);
    let localHeaderOffset = view.getUint32(pos + 42, true);

    const nameStart = pos + CENTRAL_HEADER_SIZE;
    const extraStart = nameStart + nameLength;
    const next = extraStart + extraLength + commentLength;
    if (next > view.byteLength) throw new ZipFormatError('Truncated central directory');
    const path = utf8.decode(bytesOf(view, nameStart, nameLength));

    // ZIP64: values set to 0xFFFFFFFF are stored, in this order, in the 0x0001 extra field
    if (
      uncompressedSize === UINT32_MAX ||
      compressedSize === UINT32_MAX ||
      localHeaderOffset === UINT32_MAX
    ) {
      const extra = findExtraField(view, extraStart, extraLength, ZIP64_EXTRA_ID);
      if (!extra) throw new ZipFormatError('Missing ZIP64 extra field');
      let field = extra.start;
      const take = (): number => {
        if (field + 8 > extra.end) throw new ZipFormatError('Truncated ZIP64 extra field');
        const value = readUint64(view, field);
        field += 8;
        return value;
      };
      if (uncompressedSize === UINT32_MAX) uncompressedSize = take();
      if (compressedSize === UINT32_MAX) compressedSize = take();
      if (localHeaderOffset === UINT32_MAX) localHeaderOffset = take();
    }

    entries.push({
      path,
      dir: path.endsWith('/'),
      method,
      encrypted: (flags & 1) === 1,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
    });
    pos = next;
  }
  return entries;
}

/** Decompresses one entry and decodes it as UTF-8 text */
export async function readZipEntryText(source: ZipSource, entry: ZipEntry): Promise<string> {
  if (entry.encrypted) throw new ZipFormatError(`Encrypted entry: ${entry.path}`);
  if (entry.method !== 0 && entry.method !== 8) {
    throw new ZipFormatError(
      `Unsupported compression method ${String(entry.method)}: ${entry.path}`,
    );
  }

  // The local header repeats the name and may carry a different extra field: read its lengths
  const headerEnd = entry.localHeaderOffset + LOCAL_HEADER_SIZE;
  if (headerEnd > source.size) throw new ZipFormatError(`Entry out of bounds: ${entry.path}`);
  const header = await readView(source, entry.localHeaderOffset, headerEnd);
  if (header.getUint32(0, true) !== LOCAL_HEADER_SIGNATURE) {
    throw new ZipFormatError(`Invalid local header: ${entry.path}`);
  }
  const dataStart = headerEnd + header.getUint16(26, true) + header.getUint16(28, true);
  const dataEnd = dataStart + entry.compressedSize;
  if (dataEnd > source.size) throw new ZipFormatError(`Entry out of bounds: ${entry.path}`);

  const data = source.slice(dataStart, dataEnd);
  if (entry.method === 0) return data.text();
  const inflated = data.stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(inflated).text();
}

interface CentralDirectoryLocation {
  offset: number;
  size: number;
  count: number;
}

async function findCentralDirectory(source: ZipSource): Promise<CentralDirectoryLocation> {
  if (source.size < EOCD_SIZE) throw new ZipFormatError('File too small to be a ZIP');

  // The end of central directory record sits at the very end, followed only by a comment
  const tailStart = Math.max(0, source.size - EOCD_SIZE - MAX_COMMENT_SIZE);
  const tail = await readView(source, tailStart, source.size);
  let eocd = -1;
  for (let pos = tail.byteLength - EOCD_SIZE; pos >= 0; pos -= 1) {
    if (tail.getUint32(pos, true) === EOCD_SIGNATURE) {
      eocd = pos;
      break;
    }
  }
  if (eocd < 0) throw new ZipFormatError('End of central directory not found');

  const count = tail.getUint16(eocd + 10, true);
  const size = tail.getUint32(eocd + 12, true);
  const offset = tail.getUint32(eocd + 16, true);
  if (count !== UINT16_MAX && size !== UINT32_MAX && offset !== UINT32_MAX) {
    return { offset, size, count };
  }

  // ZIP64: a locator right before the record points to the ZIP64 end of central directory
  const locator = eocd - ZIP64_LOCATOR_SIZE;
  if (locator < 0 || tail.getUint32(locator, true) !== ZIP64_LOCATOR_SIGNATURE) {
    throw new ZipFormatError('ZIP64 locator not found');
  }
  const recordOffset = readUint64(tail, locator + 8);
  if (recordOffset + 56 > source.size) throw new ZipFormatError('ZIP64 record out of bounds');
  const record = await readView(source, recordOffset, recordOffset + 56);
  if (record.getUint32(0, true) !== ZIP64_EOCD_SIGNATURE) {
    throw new ZipFormatError('Invalid ZIP64 end of central directory');
  }
  return {
    count: readUint64(record, 32),
    size: readUint64(record, 40),
    offset: readUint64(record, 48),
  };
}

function findExtraField(
  view: DataView,
  start: number,
  length: number,
  id: number,
): { start: number; end: number } | undefined {
  const end = start + length;
  let pos = start;
  while (pos + 4 <= end) {
    const fieldId = view.getUint16(pos, true);
    const fieldSize = view.getUint16(pos + 2, true);
    const fieldEnd = Math.min(pos + 4 + fieldSize, end);
    if (fieldId === id) return { start: pos + 4, end: fieldEnd };
    pos = fieldEnd;
  }
  return undefined;
}

// Offsets above 2^53 cannot exist in a Blob, so a plain number is enough
function readUint64(view: DataView, pos: number): number {
  return view.getUint32(pos, true) + view.getUint32(pos + 4, true) * 0x1_0000_0000;
}

function bytesOf(view: DataView, start: number, length: number): Uint8Array {
  return new Uint8Array(view.buffer, view.byteOffset + start, length);
}

async function readView(source: ZipSource, start: number, end: number): Promise<DataView> {
  return new DataView(await source.slice(start, end).arrayBuffer());
}
