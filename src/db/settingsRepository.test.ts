// @vitest-environment node
import 'fake-indexeddb/auto';
import { db } from './database.ts';
import { loadSettings, saveSetting } from './settingsRepository.ts';

beforeEach(async () => {
  await db.settings.clear();
});

afterAll(() => {
  db.close();
});

describe('settingsRepository', () => {
  it('returns the defaults on a new device', async () => {
    expect(await loadSettings()).toEqual({ theme: 'system', textSize: 'normal' });
  });

  it('stores each preference under its own key', async () => {
    await saveSetting('theme', 'contrast');
    await saveSetting('textSize', 'large');
    await saveSetting('language', 'en');

    expect(await loadSettings()).toEqual({ theme: 'contrast', textSize: 'large', language: 'en' });
    expect(await db.settings.get('theme')).toEqual({ key: 'theme', value: 'contrast' });
  });

  it('forgets the language to follow the browser again', async () => {
    await saveSetting('language', 'en');
    await saveSetting('language', undefined);
    expect(await db.settings.get('language')).toBeUndefined();
    expect((await loadSettings()).language).toBeUndefined();
  });

  it('ignores a damaged stored value', async () => {
    await db.settings.put({ key: 'theme', value: { broken: true } });
    expect((await loadSettings()).theme).toBe('system');
  });
});
