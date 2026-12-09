// @vitest-environment node
import { isParseRequest } from './protocol.ts';

describe('isParseRequest', () => {
  it('accepts a list of files, even an empty one', () => {
    expect(isParseRequest({ files: [new File(['{}'], 'following.json')] })).toBe(true);
    expect(isParseRequest({ files: [] })).toBe(true);
  });

  it.each([
    null,
    undefined,
    'files',
    42,
    {},
    { files: 'x' },
    { files: [new Blob(['x'])] },
    { files: [{}] },
  ])('rejects %o', (data) => {
    expect(isParseRequest(data)).toBe(false);
  });
});
