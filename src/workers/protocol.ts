import type { MainList, ParseErrorCode } from '../core/parser.ts';
import type { ParsedExport } from '../core/types.ts';

// Messages exchanged with the parser worker. Everything is structured-clone friendly:
// errors travel as plain data, not as Error instances.

export interface ParseRequest {
  files: File[];
}

export interface ImportErrorInfo {
  /** TIMEOUT: the worker did not answer in time; UNEXPECTED: it crashed */
  code: ParseErrorCode | 'UNEXPECTED' | 'TIMEOUT';
  missing: MainList[];
  file?: string;
  bytes?: number;
}

export type WorkerMessage =
  | { type: 'progress'; ratio: number }
  | { type: 'done'; result: ParsedExport }
  | { type: 'error'; error: ImportErrorInfo };

export type ParseOutcome =
  | { ok: true; data: ParsedExport }
  | { ok: false; error: ImportErrorInfo }
  /** The user cancelled the analysis */
  | { ok: false; cancelled: true };

// The worker only accepts a well-formed request: a list of files, nothing else
export function isParseRequest(data: unknown): data is ParseRequest {
  if (typeof data !== 'object' || data === null || !('files' in data)) return false;
  const { files } = data;
  return Array.isArray(files) && files.every((file) => file instanceof File);
}
