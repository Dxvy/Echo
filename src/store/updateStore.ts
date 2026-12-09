import { create } from 'zustand';

interface UpdateStore {
  /** A new service worker is waiting: the user decides when to switch */
  needRefresh: boolean;
  /** A file of the running version is gone (new deployment): a reload is required */
  chunkFailed: boolean;
  /** Activates the waiting service worker, then reloads (set by the PWA registration) */
  applyUpdate: (() => void) | undefined;
  offerUpdate: (applyUpdate: () => void) => void;
  reportChunkFailure: () => void;
  dismiss: () => void;
}

export const useUpdateStore = create<UpdateStore>()((set) => ({
  needRefresh: false,
  chunkFailed: false,
  applyUpdate: undefined,
  offerUpdate: (applyUpdate) => {
    set({ needRefresh: true, applyUpdate });
  },
  reportChunkFailure: () => {
    set({ chunkFailed: true });
  },
  dismiss: () => {
    set({ needRefresh: false });
  },
}));

/** Reloads with the new version: through the waiting service worker when there is one */
export function reloadApp(): void {
  const { applyUpdate } = useUpdateStore.getState();
  if (applyUpdate) applyUpdate();
  else window.location.reload();
}
