# 0002. Read the export ZIP with a native, streaming reader

- Status: accepted
- Date: 2026-12-10
- Amends: [0001](0001-client-side-only.md) ("the ZIP is read with JSZip")

## Context

JSZip needs the whole archive as one `ArrayBuffer`. An "all your data" Instagram export can
weigh several GB, which crashes a phone, so imports were capped at 100 MB (issue #23). Echo
only needs a handful of small JSON files from that archive.

Options considered: `@zip.js/zip.js` (turnkey, ZIP64, but the heaviest), `fflate` (small
inflate, but the ZIP container still has to be read by hand), and no dependency at all.

## Decision

`src/core/zip.ts` reads the end of central directory record and the central directory with
`Blob.slice`, then decompresses only the needed entries with the native
`DecompressionStream('deflate-raw')`. ZIP64 is supported. JSZip stays as a development
dependency, to build archives in tests and scripts.

`DecompressionStream` with `deflate-raw` is available in every browser of Vite's default build
target (Chrome 111+, Firefox 114+, Safari 16.4+), inside Web Workers too.

## Consequences

- The archive size no longer matters: memory holds the central directory and the list files,
  a few MB even for a multi-GB export. `MAX_EXPORT_BYTES` now limits each list file once
  decompressed.
- One runtime dependency less, and a lighter parser worker.
- Encrypted entries and compression methods other than stored and deflate are refused;
  Instagram uses neither.
- The ZIP container code is ours to maintain; it is covered by unit tests, including a
  virtual multi-GB ZIP64 archive that is never allocated.
