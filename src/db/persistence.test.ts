// @vitest-environment node
import { requestPersistentStorage } from './persistence.ts';

const stubStorage = (storage: Partial<StorageManager> | undefined) => {
  vi.stubGlobal('navigator', storage === undefined ? {} : { storage });
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('requestPersistentStorage', () => {
  it('asks the browser to keep the data', async () => {
    const persist = vi.fn(() => Promise.resolve(true));
    stubStorage({ persisted: () => Promise.resolve(false), persist });
    expect(await requestPersistentStorage()).toBe(true);
    expect(persist).toHaveBeenCalledOnce();
  });

  it('does not ask again when storage is already persistent', async () => {
    const persist = vi.fn(() => Promise.resolve(true));
    stubStorage({ persisted: () => Promise.resolve(true), persist });
    expect(await requestPersistentStorage()).toBe(true);
    expect(persist).not.toHaveBeenCalled();
  });

  it('reports a refusal', async () => {
    stubStorage({ persisted: () => Promise.resolve(false), persist: () => Promise.resolve(false) });
    expect(await requestPersistentStorage()).toBe(false);
  });

  it('does nothing where the API is missing or fails', async () => {
    stubStorage(undefined);
    expect(await requestPersistentStorage()).toBe(false);
    stubStorage({});
    expect(await requestPersistentStorage()).toBe(false);
    stubStorage({
      persisted: () => Promise.reject(new Error('denied')),
      persist: () => Promise.resolve(true),
    });
    expect(await requestPersistentStorage()).toBe(false);
  });
});
