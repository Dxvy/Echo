// @vitest-environment node
import { createSnapshot, isSameExport } from './snapshot.ts';
import type { Snapshot } from './types.ts';

const snapshot = (overrides: Partial<Snapshot> = {}): Snapshot => ({
  id: 'a',
  exportedAt: 1000,
  createdAt: 1,
  followers: [{ username: 'ana' }, { username: 'ben' }],
  following: [{ username: 'ben' }],
  extras: {},
  ...overrides,
});

describe('createSnapshot', () => {
  it('stores the lists with the export date and the import date', () => {
    const parsed = {
      followers: [{ username: 'ana', timestamp: 50 }],
      following: [],
      extras: { pendingRequests: [] },
      exportedAt: 7000,
    };
    expect(createSnapshot(parsed, { id: 'id-1', now: 9000 })).toEqual({
      id: 'id-1',
      exportedAt: 7000,
      createdAt: 9000,
      followers: [{ username: 'ana', timestamp: 50 }],
      following: [],
      extras: { pendingRequests: [] },
    });
  });

  it('dates an export without archive name by its latest relationship', () => {
    const parsed = { followers: [{ username: 'ana', timestamp: 50 }], following: [], extras: {} };
    expect(createSnapshot(parsed, { id: 'x', now: 9000 }).exportedAt).toBe(50_000);
  });
});

describe('isSameExport', () => {
  it('recognizes the same export, whatever the list order or the snapshot id', () => {
    const reordered = snapshot({
      id: 'b',
      createdAt: 2,
      followers: [{ username: 'ben' }, { username: 'ana', timestamp: 5 }],
    });
    expect(isSameExport(snapshot(), reordered)).toBe(true);
  });

  it('tells apart exports with another date or other accounts', () => {
    expect(isSameExport(snapshot(), snapshot({ exportedAt: 2000 }))).toBe(false);
    expect(isSameExport(snapshot(), snapshot({ followers: [{ username: 'ana' }] }))).toBe(false);
    expect(
      isSameExport(snapshot(), snapshot({ followers: [{ username: 'ana' }, { username: 'zoe' }] })),
    ).toBe(false);
    expect(isSameExport(snapshot(), snapshot({ following: [{ username: 'zoe' }] }))).toBe(false);
  });
});
