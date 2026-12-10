import { deflateRawSync } from 'node:zlib';
import type { ZipSource } from '../core/zip.ts';

// Builds ZIP archives in memory for tests, where big entries are "virtual" runs of zeros that
// are never allocated: a multi-GB export can be simulated without using any disk or memory.
// Every slice the reader asks for is recorded, so a test can check what was actually read.

export interface VirtualEntry {
  path: string;
  /** Real content of the entry */
  content?: string;
  /** Size of a virtual entry made of zeros, stored without compression */
  zeros?: number;
  /** 0 = stored, 8 = deflate (default for content) */
  method?: number;
  /** General purpose flag (bit 0 = encrypted) */
  flags?: number;
}

export interface VirtualZipOptions {
  /** Write ZIP64 records even when sizes and offsets fit in 32 bits */
  zip64?: boolean;
  /** Archive comment, after the end of central directory record */
  comment?: string;
}

export interface VirtualZip extends ZipSource {
  /** [start, end) ranges passed to slice, in call order */
  readonly reads: [number, number][];
}

interface Segment {
  start: number;
  length: number;
  data?: Uint8Array;
}

const UINT32_MAX = 0xffffffff;
const encoder = new TextEncoder();

class Writer {
  readonly segments: Segment[] = [];
  size = 0;

  bytes(data: Uint8Array): void {
    this.segments.push({ start: this.size, length: data.byteLength, data });
    this.size += data.byteLength;
  }

  zeros(length: number): void {
    this.segments.push({ start: this.size, length });
    this.size += length;
  }
}

function record(length: number, fill: (view: DataView) => void): Uint8Array {
  const bytes = new Uint8Array(length);
  fill(new DataView(bytes.buffer));
  return bytes;
}

function setUint64(view: DataView, pos: number, value: number): void {
  view.setUint32(pos, value % 0x1_0000_0000, true);
  view.setUint32(pos + 4, Math.floor(value / 0x1_0000_0000), true);
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.byteLength, 0));
  let pos = 0;
  for (const part of parts) {
    out.set(part, pos);
    pos += part.byteLength;
  }
  return out;
}

export function buildVirtualZip(
  entries: readonly VirtualEntry[],
  options: VirtualZipOptions = {},
): VirtualZip {
  const writer = new Writer();
  const central: Uint8Array[] = [];

  for (const entry of entries) {
    const name = encoder.encode(entry.path);
    const method = entry.method ?? (entry.content === undefined ? 0 : 8);
    const raw = encoder.encode(entry.content ?? '');
    const data = method === 8 ? new Uint8Array(deflateRawSync(raw)) : raw;
    const uncompressed = entry.zeros ?? raw.byteLength;
    const compressed = entry.zeros ?? data.byteLength;
    const offset = writer.size;
    const flags = entry.flags ?? 0x0800; // UTF-8 names

    writer.bytes(
      concat(
        record(30, (v) => {
          v.setUint32(0, 0x04034b50, true);
          v.setUint16(4, 45, true);
          v.setUint16(6, flags, true);
          v.setUint16(8, method, true);
          v.setUint32(18, Math.min(compressed, UINT32_MAX), true);
          v.setUint32(22, Math.min(uncompressed, UINT32_MAX), true);
          v.setUint16(26, name.byteLength, true);
        }),
        name,
      ),
    );
    if (entry.zeros === undefined) writer.bytes(data);
    else writer.zeros(entry.zeros);

    const zip64 =
      options.zip64 === true || Math.max(compressed, uncompressed, offset) >= UINT32_MAX;
    const extra = zip64
      ? record(28, (v) => {
          v.setUint16(0, 0x0001, true);
          v.setUint16(2, 24, true);
          setUint64(v, 4, uncompressed);
          setUint64(v, 12, compressed);
          setUint64(v, 20, offset);
        })
      : new Uint8Array(0);
    central.push(
      concat(
        record(46, (v) => {
          v.setUint32(0, 0x02014b50, true);
          v.setUint16(4, 45, true);
          v.setUint16(6, 45, true);
          v.setUint16(8, flags, true);
          v.setUint16(10, method, true);
          v.setUint32(20, zip64 ? UINT32_MAX : compressed, true);
          v.setUint32(24, zip64 ? UINT32_MAX : uncompressed, true);
          v.setUint16(28, name.byteLength, true);
          v.setUint16(30, extra.byteLength, true);
          v.setUint32(42, zip64 ? UINT32_MAX : offset, true);
        }),
        name,
        extra,
      ),
    );
  }

  const directory = concat(...central);
  const directoryOffset = writer.size;
  writer.bytes(directory);

  const zip64 = options.zip64 === true || directoryOffset >= UINT32_MAX;
  if (zip64) {
    const recordOffset = writer.size;
    writer.bytes(
      record(56, (v) => {
        v.setUint32(0, 0x06064b50, true);
        setUint64(v, 4, 44);
        v.setUint16(12, 45, true);
        v.setUint16(14, 45, true);
        setUint64(v, 24, entries.length);
        setUint64(v, 32, entries.length);
        setUint64(v, 40, directory.byteLength);
        setUint64(v, 48, directoryOffset);
      }),
    );
    writer.bytes(
      record(20, (v) => {
        v.setUint32(0, 0x07064b50, true);
        setUint64(v, 8, recordOffset);
        v.setUint32(16, 1, true);
      }),
    );
  }

  const comment = encoder.encode(options.comment ?? '');
  writer.bytes(
    concat(
      record(22, (v) => {
        v.setUint32(0, 0x06054b50, true);
        v.setUint16(8, zip64 ? 0xffff : entries.length, true);
        v.setUint16(10, zip64 ? 0xffff : entries.length, true);
        v.setUint32(12, zip64 ? UINT32_MAX : directory.byteLength, true);
        v.setUint32(16, zip64 ? UINT32_MAX : directoryOffset, true);
        v.setUint16(20, comment.byteLength, true);
      }),
      comment,
    ),
  );

  return virtualSource(writer.segments, writer.size);
}

/** Exposes segments as a Blob-like source, materializing only the requested range */
export function virtualSource(segments: readonly Segment[], size: number): VirtualZip {
  const reads: [number, number][] = [];
  return {
    size,
    reads,
    slice(start = 0, end = size) {
      const from = Math.max(0, Math.min(start, size));
      const to = Math.max(from, Math.min(end, size));
      reads.push([from, to]);
      const parts: Uint8Array[] = [];
      for (const segment of segments) {
        const a = Math.max(from, segment.start);
        const b = Math.min(to, segment.start + segment.length);
        if (a >= b) continue;
        parts.push(
          segment.data
            ? segment.data.subarray(a - segment.start, b - segment.start)
            : new Uint8Array(b - a),
        );
      }
      return new Blob(parts as BlobPart[]);
    },
  };
}

/** A File backed by a virtual archive, for parseExport */
export class VirtualFile extends File {
  readonly source: VirtualZip;

  constructor(source: VirtualZip, name: string) {
    super([], name);
    this.source = source;
  }

  override get size(): number {
    return this.source.size;
  }

  override slice(start?: number, end?: number): Blob {
    return this.source.slice(start, end);
  }
}
