import type { MainList, ParseErrorCode } from '../core/parser.ts';
import type { ParsedExport } from '../core/types.ts';

// Messages exchanged with the parser worker. Everything is structured-clone friendly:
// errors travel as plain data, not as Error instances.

export interface ParseRequest {
  files: File[];
}

export interface ImportErrorInfo {
  code: ParseErrorCode | 'UNEXPECTED';
  missing: MainList[];
  file?: string;
}

export type WorkerMessage =
  | { type: 'progress'; ratio: number }
  | { type: 'done'; result: ParsedExport }
  | { type: 'error'; error: ImportErrorInfo };

export type ParseOutcome = { ok: true; data: ParsedExport } | { ok: false; error: ImportErrorInfo };
