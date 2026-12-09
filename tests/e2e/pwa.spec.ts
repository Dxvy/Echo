import { expect, test } from '@playwright/test';
import { importZip, tab } from './helpers.ts';

test('forbids any connection with a Content Security Policy', async ({ page }) => {
  await page.goto('./');
  const csp = await page
    .locator('meta[http-equiv="Content-Security-Policy"]')
    .getAttribute('content');
  expect(csp).toContain("connect-src 'none'");

  // Even a request to the app's own origin is refused
  const blocked = await page.evaluate(async () => {
    try {
      await fetch('./manifest.webmanifest');
      return false;
    } catch {
      return true;
    }
  });
  expect(blocked).toBe(true);
});

test('is installable: manifest with icons', async ({ page, request, baseURL }) => {
  await page.goto('./');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = (await (await request.get(new URL(href ?? '', baseURL).href)).json()) as {
    name: string;
    display: string;
    icons: { sizes: string; purpose?: string }[];
  };
  expect(manifest).toMatchObject({ name: 'Echo', display: 'standalone' });
  expect(manifest.icons.map((icon) => icon.sizes)).toEqual(['192x192', '512x512', '512x512']);
  expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
});

test('works offline once loaded, imports included', async ({ page, context, browserName }) => {
  // Playwright's WebKit does not run service workers reliably
  test.skip(browserName === 'webkit', 'Service workers are only exercised in Chromium');

  await page.goto('./');
  await page.evaluate(async () => navigator.serviceWorker.ready);
  // The service worker takes control on the next load
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
    .toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Qui ne te suit pas en retour ?' }),
  ).toBeVisible();

  // The parser worker and JSZip come from the cache too
  await importZip(page, 'nominal');
  await expect(tab(page, 'Mutuels')).toHaveText(/6\s*Mutuels/);
  await context.setOffline(false);
});
