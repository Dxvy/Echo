// @vitest-environment node
import { addToWhitelist, loadWhitelist, removeFromWhitelist } from '../db/whitelistRepository.ts';
import { useWhitelistStore } from './whitelistStore.ts';

vi.mock('../db/whitelistRepository.ts', () => ({
  loadWhitelist: vi.fn(),
  addToWhitelist: vi.fn(),
  removeFromWhitelist: vi.fn(),
}));

const names = () => [...useWhitelistStore.getState().usernames];

beforeEach(() => {
  vi.mocked(loadWhitelist).mockReset().mockResolvedValue([]);
  vi.mocked(addToWhitelist).mockReset().mockResolvedValue();
  vi.mocked(removeFromWhitelist).mockReset().mockResolvedValue();
  useWhitelistStore.setState({ usernames: new Set() });
});

describe('whitelistStore', () => {
  it('loads the stored whitelist', async () => {
    vi.mocked(loadWhitelist).mockResolvedValue(['ana', 'ben']);
    await useWhitelistStore.getState().load();
    expect(names()).toEqual(['ana', 'ben']);
  });

  it('keeps accounts starred while the database was opening', async () => {
    vi.mocked(loadWhitelist).mockResolvedValue(['ana']);
    useWhitelistStore.setState({ usernames: new Set(['zoe']) });
    await useWhitelistStore.getState().load();
    expect(names()).toEqual(['ana', 'zoe']);
  });

  it('starts empty when storage is unavailable', async () => {
    vi.mocked(loadWhitelist).mockRejectedValue(new Error('IndexedDB blocked'));
    await useWhitelistStore.getState().load();
    expect(names()).toEqual([]);
  });

  it('adds then removes an account, updating storage each time', async () => {
    const toggle = useWhitelistStore.getState().toggle;

    await toggle('ana');
    expect(names()).toEqual(['ana']);
    expect(addToWhitelist).toHaveBeenCalledWith('ana');

    await toggle('ana');
    expect(names()).toEqual([]);
    expect(removeFromWhitelist).toHaveBeenCalledWith('ana');
  });

  it('updates the screen before storage answers, and keeps the change if storage fails', async () => {
    vi.mocked(addToWhitelist).mockRejectedValue(new Error('quota'));
    const pending = useWhitelistStore.getState().toggle('ana');
    expect(names()).toEqual(['ana']);
    await pending;
    expect(names()).toEqual(['ana']);
  });
});
