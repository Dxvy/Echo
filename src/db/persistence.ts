/**
 * Asks the browser not to evict our IndexedDB data under storage pressure (Safari is the most
 * eager to clear it). Called once, at the first import. Returns whether storage is persistent.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  // Not available in every browser (and not in older WebViews): best effort only
  if (typeof navigator === 'undefined' || !('storage' in navigator)) return false;
  const { storage } = navigator;
  if (typeof storage.persist !== 'function') return false;
  try {
    if (await storage.persisted()) return true;
    return await storage.persist();
  } catch {
    return false;
  }
}

/** Whether the browser already protects our data from eviction; false when unknown */
export async function isStoragePersisted(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('storage' in navigator)) return false;
  const { storage } = navigator;
  if (typeof storage.persisted !== 'function') return false;
  try {
    return await storage.persisted();
  } catch {
    return false;
  }
}
