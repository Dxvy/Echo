import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { importZip } from './helpers.ts';

// Every screen is audited in each theme (spec section 5 bis); any violation fails the build
const THEMES = ['light', 'dark', 'contrast'] as const;
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const SCREENS: Record<string, (page: Page) => Promise<void>> = {
  home: async (page) => {
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  },
  results: async (page) => {
    await page.getByRole('button', { name: 'Essayer avec des données de démo' }).click();
    await expect(page.getByRole('tablist')).toBeVisible();
  },
  history: async (page) => {
    await importZip(page, 'nominal');
    await expect(page.getByRole('tablist')).toBeVisible();
    await page.getByRole('button', { name: 'Nouvel import' }).locator('visible=true').click();
    await importZip(page, 'multi-file');
    await expect(page.getByRole('tab', { name: /10\s*Mutuels/ })).toBeVisible();
    await page.getByRole('button', { name: 'Historique' }).locator('visible=true').click();
    await expect(page.getByRole('dialog', { name: 'Historique' })).toBeVisible();
  },
  settings: async (page) => {
    await page.getByRole('button', { name: 'Réglages' }).click();
    await expect(page.getByRole('dialog', { name: 'Réglages' })).toBeVisible();
  },
  tutorial: async (page) => {
    await importZip(page, 'html-export');
    await page.getByRole('button', { name: 'Revoir le tutoriel' }).click();
    await expect(page.getByRole('dialog', { name: "Tutoriel d'export" })).toBeVisible();
  },
  error: async (page) => {
    await importZip(page, 'html-export');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Export au format HTML' }),
    ).toBeVisible();
  },
};

for (const theme of THEMES) {
  for (const [screen, open] of Object.entries(SCREENS)) {
    test(`${screen} screen has no axe violations in ${theme} theme`, async ({ page }) => {
      await page.goto('./');
      await page.evaluate((value) => {
        document.documentElement.dataset.theme = value;
      }, theme);
      await open(page);

      const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
      expect(results.violations).toEqual([]);
    });
  }
}
