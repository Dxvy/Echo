import { expect, test } from '@playwright/test';

test('home page loads with the app heading', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1, name: 'Echo' })).toBeVisible();
});

test('the font is self-hosted: no request leaves the origin', async ({ page, baseURL }) => {
  const external: string[] = [];
  page.on('request', (request) => {
    if (baseURL && !request.url().startsWith(baseURL)) external.push(request.url());
  });
  await page.goto('./');
  await page.evaluate(() => document.fonts.ready);
  expect(external).toEqual([]);
});
