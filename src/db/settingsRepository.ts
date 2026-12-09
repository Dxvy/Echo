import { sanitizeSettings, type Settings } from '../core/settings.ts';
import { db } from './database.ts';

export async function loadSettings(): Promise<Settings> {
  const rows = await db.settings.toArray();
  return sanitizeSettings(Object.fromEntries(rows.map((row) => [row.key, row.value])));
}

export async function saveSetting<K extends keyof Settings>(
  key: K,
  value: Settings[K],
): Promise<void> {
  // "Follow the browser" is stored as the absence of a value
  if (value === undefined) await db.settings.delete(key);
  else await db.settings.put({ key, value });
}
