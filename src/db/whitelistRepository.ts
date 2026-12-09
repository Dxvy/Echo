import { db } from './database.ts';

// The whitelist is independent from imports: it survives every new export
export async function loadWhitelist(): Promise<string[]> {
  const entries = await db.whitelist.orderBy('addedAt').toArray();
  return entries.map((entry) => entry.username);
}

export async function addToWhitelist(username: string, addedAt = Date.now()): Promise<void> {
  await db.whitelist.put({ username, addedAt });
}

export async function removeFromWhitelist(username: string): Promise<void> {
  await db.whitelist.delete(username);
}
