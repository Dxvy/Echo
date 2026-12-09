import { expect, test } from '@playwright/test';
import { leavesApp } from './helpers.ts';

test('home page loads with its heading', async ({ page }) => {
  await page.goto('./');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Qui ne te suit pas en retour ?' }),
  ).toBeVisible();
});

test('the font is self-hosted: no request leaves the origin', async ({ page, baseURL }) => {
  const external: string[] = [];
  page.on('request', (request) => {
    if (leavesApp(request.url(), baseURL)) external.push(request.url());
  });
  await page.goto('./');
  await page.evaluate(() => document.fonts.ready);
  expect(external).toEqual([]);
});
