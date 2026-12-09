// In-app preferences (spec 5 bis), stored on the device only

export const THEMES = ['system', 'light', 'dark', 'contrast'] as const;
export type Theme = (typeof THEMES)[number];

export const TEXT_SIZES = ['normal', 'large', 'x-large'] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

export const LANGUAGES = ['fr', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

export interface Settings {
  theme: Theme;
  textSize: TextSize;
  /** undefined: follow the browser language */
  language?: Language;
}

export const DEFAULT_SETTINGS: Settings = { theme: 'system', textSize: 'normal' };

const isOneOf = <T extends string>(values: readonly T[], value: unknown): value is T =>
  typeof value === 'string' && (values as readonly string[]).includes(value);

/** Keeps only valid stored values: a damaged or outdated entry falls back to the default */
export function sanitizeSettings(stored: Record<string, unknown>): Settings {
  const settings: Settings = {
    theme: isOneOf(THEMES, stored.theme) ? stored.theme : DEFAULT_SETTINGS.theme,
    textSize: isOneOf(TEXT_SIZES, stored.textSize) ? stored.textSize : DEFAULT_SETTINGS.textSize,
  };
  if (isOneOf(LANGUAGES, stored.language)) settings.language = stored.language;
  return settings;
}

/** First supported language in the browser preferences, French otherwise */
export function detectLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0];
    const match = LANGUAGES.find((language) => language === base);
    if (match) return match;
  }
  return 'fr';
}

/** Whole days elapsed since an export (ms), never negative */
export function daysSince(exportedAt: number, now: number): number {
  return Math.max(0, Math.floor((now - exportedAt) / 86_400_000));
}

/** Beyond this age, the results suggest a new export to catch recent unfollowers */
export const STALE_AFTER_DAYS = 30;

export const isStale = (exportedAt: number, now: number) =>
  daysSince(exportedAt, now) > STALE_AFTER_DAYS;
