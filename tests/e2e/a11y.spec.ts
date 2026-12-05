import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// Every screen is audited in each theme (spec section 5 bis); any violation fails the build
const THEMES = ['light', 'dark', 'contrast'] as const;
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

for (const theme of THEMES) {
  test(`home screen has no axe violations in ${theme} theme`, async ({ page }) => {
    await page.goto('./');
    await page.evaluate((value) => {
      document.documentElement.dataset.theme = value;
    }, theme);

    const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(results.violations).toEqual([]);
  });
}
