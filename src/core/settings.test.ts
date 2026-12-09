// @vitest-environment node
import {
  daysSince,
  DEFAULT_SETTINGS,
  detectLanguage,
  isStale,
  sanitizeSettings,
} from './settings.ts';

describe('sanitizeSettings', () => {
  it('keeps valid stored values', () => {
    expect(sanitizeSettings({ theme: 'dark', textSize: 'x-large', language: 'en' })).toEqual({
      theme: 'dark',
      textSize: 'x-large',
      language: 'en',
    });
  });

  it('falls back to the defaults for missing, damaged or outdated values', () => {
    expect(sanitizeSettings({})).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings({ theme: 'neon', textSize: 3, language: 'de' })).toEqual(
      DEFAULT_SETTINGS,
    );
  });
});

describe('detectLanguage', () => {
  it('picks the first supported browser language', () => {
    expect(detectLanguage(['de-DE', 'en-GB', 'fr'])).toBe('en');
    expect(detectLanguage(['fr-CA'])).toBe('fr');
  });

  it('falls back to French', () => {
    expect(detectLanguage(['de', 'es'])).toBe('fr');
    expect(detectLanguage([])).toBe('fr');
  });
});

describe('export age', () => {
  const day = 86_400_000;
  const now = Date.UTC(2026, 11, 9, 12);

  it('counts whole days, never negative', () => {
    expect(daysSince(now - 34 * day - 5, now)).toBe(34);
    expect(daysSince(now - day + 1, now)).toBe(0);
    expect(daysSince(now + day, now)).toBe(0);
  });

  it('suggests a new export after 30 days', () => {
    expect(isStale(now - 30 * day, now)).toBe(false);
    expect(isStale(now - 31 * day, now)).toBe(true);
  });
});
