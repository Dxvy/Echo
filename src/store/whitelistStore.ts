import { create } from 'zustand';
import { addToWhitelist, loadWhitelist, removeFromWhitelist } from '../db/whitelistRepository.ts';

interface WhitelistStore {
  usernames: ReadonlySet<string>;
  load: () => Promise<void>;
  toggle: (username: string) => Promise<void>;
}

// The UI updates at once; IndexedDB is written in the background. If storage is unavailable
// (private browsing, blocked site data), the whitelist still works for the current session.
export const useWhitelistStore = create<WhitelistStore>()((set, get) => ({
  usernames: new Set(),

  load: async () => {
    try {
      const stored = await loadWhitelist();
      // Keep anything starred while the database was opening
      set({ usernames: new Set([...stored, ...get().usernames]) });
    } catch {
      // Storage unavailable: start from an empty, session-only whitelist
    }
  },

  toggle: async (username) => {
    const next = new Set(get().usernames);
    const adding = !next.has(username);
    if (adding) next.add(username);
    else next.delete(username);
    set({ usernames: next });

    try {
      await (adding ? addToWhitelist(username) : removeFromWhitelist(username));
    } catch {
      // Keep the in-memory change for this session
    }
  },
}));
