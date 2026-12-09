import { ExportParseError, parseExport } from '../core/parser.ts';
import type { ImportErrorInfo, WorkerMessage } from './protocol.ts';

// Worker-side logic, kept apart from the worker entry point so it can be unit tested
export async function runParse(
  files: File[],
  post: (message: WorkerMessage) => void,
): Promise<void> {
  try {
    const result = await parseExport(files, {
      onProgress: (ratio) => {
        post({ type: 'progress', ratio });
      },
    });
    post({ type: 'done', result });
  } catch (error) {
    post({ type: 'error', error: toErrorInfo(error) });
  }
}

export function toErrorInfo(error: unknown): ImportErrorInfo {
  if (error instanceof ExportParseError) {
    const info: ImportErrorInfo = { code: error.code, missing: error.missing };
    if (error.file !== undefined) info.file = error.file;
    if (error.bytes !== undefined) info.bytes = error.bytes;
    return info;
  }
  return { code: 'UNEXPECTED', missing: [] };
}
