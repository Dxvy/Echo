import { create } from 'zustand';
import { DEFAULT_SETTINGS, detectLanguage, type Settings } from '../core/settings.ts';
import { loadSettings, saveSetting } from '../db/settingsRepository.ts';
import i18n from '../i18n/index.ts';

// The theme and text size are CSS hooks on <html> (src/theme/theme.css); no attribute means
// "follow the system" and "normal size"
function applySettings({ theme, textSize, language }: Settings) {
  const root = document.documentElement;
  if (theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = theme;
  if (textSize === 'normal') delete root.dataset.textSize;
  else root.dataset.textSize = textSize;
  void i18n.changeLanguage(language ?? detectLanguage(navigator.languages));
}

interface SettingsStore extends Settings {
  /** Reads the stored preferences once at startup */
  load: () => Promise<void>;
  update: <K extends keyof Settings>(key: K, value: Settings[K]) => Promise<void>;
  /** Back to the defaults, after "clear everything" */
  reset: () => void;
}

export const useSettingsStore = create<SettingsStore>()((set, get) => {
  const current = (): Settings => {
    const { theme, textSize, language } = get();
    return language === undefined ? { theme, textSize } : { theme, textSize, language };
  };

  return {
    ...DEFAULT_SETTINGS,

    load: async () => {
      try {
        const stored = await loadSettings();
        set({ ...stored, language: stored.language });
      } catch {
        // Storage unavailable: keep the defaults for this session
      }
      applySettings(current());
    },

    update: async (key, value) => {
      set({ [key]: value } as Partial<Settings>);
      applySettings(current());
      try {
        await saveSetting(key, value);
      } catch {
        // Kept for this session only
      }
    },

    reset: () => {
      set({ ...DEFAULT_SETTINGS, language: undefined });
      applySettings(current());
    },
  };
});
