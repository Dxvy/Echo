import 'fake-indexeddb/auto';
import { act } from '@testing-library/react';
import { db } from '../db/database.ts';
import i18n from '../i18n/index.ts';
import { useSettingsStore } from './settingsStore.ts';

const root = document.documentElement;

beforeEach(async () => {
  await db.settings.clear();
  act(() => {
    useSettingsStore.getState().reset();
  });
  await i18n.changeLanguage('fr');
});

afterAll(() => {
  db.close();
});

describe('settingsStore', () => {
  it('applies the theme and text size to <html>, and removes them for the defaults', async () => {
    await useSettingsStore.getState().update('theme', 'dark');
    await useSettingsStore.getState().update('textSize', 'x-large');
    expect(root.dataset.theme).toBe('dark');
    expect(root.dataset.textSize).toBe('x-large');

    await useSettingsStore.getState().update('theme', 'system');
    await useSettingsStore.getState().update('textSize', 'normal');
    expect(root.dataset.theme).toBeUndefined();
    expect(root.dataset.textSize).toBeUndefined();
  });

  it('switches the language, and the lang attribute with it', async () => {
    await useSettingsStore.getState().update('language', 'en');
    expect(i18n.language).toBe('en');
    expect(root.lang).toBe('en');
  });

  it('saves every change and reapplies it at the next launch', async () => {
    await useSettingsStore.getState().update('theme', 'contrast');
    await useSettingsStore.getState().update('language', 'en');
    act(() => {
      useSettingsStore.setState({ theme: 'system', language: undefined });
    });
    delete root.dataset.theme;

    await useSettingsStore.getState().load();

    expect(useSettingsStore.getState()).toMatchObject({ theme: 'contrast', language: 'en' });
    expect(root.dataset.theme).toBe('contrast');
    expect(i18n.language).toBe('en');
  });

  it('follows the browser language when none is chosen', async () => {
    await useSettingsStore.getState().update('language', 'fr');
    await useSettingsStore.getState().update('language', undefined);
    // jsdom reports an English browser
    expect(i18n.language).toBe('en');
  });

  it('goes back to the defaults after "clear everything"', async () => {
    await useSettingsStore.getState().update('theme', 'dark');
    act(() => {
      useSettingsStore.getState().reset();
    });
    expect(useSettingsStore.getState()).toMatchObject({ theme: 'system', textSize: 'normal' });
    expect(root.dataset.theme).toBeUndefined();
  });

  it('keeps working for the session when storage fails', async () => {
    const write = vi.spyOn(db.settings, 'put').mockRejectedValue(new Error('quota'));
    const read = vi.spyOn(db.settings, 'toArray').mockRejectedValue(new Error('blocked'));

    await useSettingsStore.getState().update('theme', 'dark');
    expect(root.dataset.theme).toBe('dark');
    await useSettingsStore.getState().load();
    expect(useSettingsStore.getState().theme).toBe('dark');

    write.mockRestore();
    read.mockRestore();
  });
});
