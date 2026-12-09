// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ExportParseError } from '../core/parser.ts';
import type { WorkerMessage } from './protocol.ts';
import { runParse, toErrorInfo } from './runParse.ts';

const zip = (name: string) =>
  new File(
    [readFileSync(join(import.meta.dirname, '../../tests/fixtures/zips', `${name}.zip`))],
    `${name}.zip`,
  );

async function collect(files: File[]): Promise<WorkerMessage[]> {
  const messages: WorkerMessage[] = [];
  await runParse(files, (message) => messages.push(message));
  return messages;
}

describe('runParse', () => {
  it('posts progress, then the parsed export', async () => {
    const messages = await collect([zip('nominal')]);
    const last = messages.at(-1);

    expect(messages.filter((m) => m.type === 'progress').map((m) => m.ratio)).toEqual([
      0, 0.25, 0.5, 0.75, 1,
    ]);
    expect(last?.type).toBe('done');
    if (last?.type === 'done') {
      expect(last.result.followers).toHaveLength(9);
      expect(last.result.following).toHaveLength(10);
    }
  });

  it('posts parse errors as plain data', async () => {
    expect((await collect([zip('missing-following')])).at(-1)).toEqual({
      type: 'error',
      error: { code: 'MISSING_FILE', missing: ['following'] },
    });
  });
});

describe('toErrorInfo', () => {
  it('keeps the offending file when there is one', () => {
    expect(
      toErrorInfo(new ExportParseError('INVALID_JSON', { file: 'a/followers_1.json' })),
    ).toEqual({
      code: 'INVALID_JSON',
      missing: [],
      file: 'a/followers_1.json',
    });
  });

  it('keeps the size of a file that is too large', () => {
    expect(
      toErrorInfo(new ExportParseError('TOO_LARGE', { file: 'all.zip', bytes: 2_000_000_000 })),
    ).toEqual({ code: 'TOO_LARGE', missing: [], file: 'all.zip', bytes: 2_000_000_000 });
  });

  it('maps anything else to UNEXPECTED', () => {
    expect(toErrorInfo(new TypeError('boom'))).toEqual({ code: 'UNEXPECTED', missing: [] });
  });
});
