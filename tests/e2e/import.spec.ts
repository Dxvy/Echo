import { expect, test } from '@playwright/test';
import { importZip, leavesApp, tab } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});

test('imports a real export ZIP in the worker and shows the counters', async ({ page }) => {
  await importZip(page, 'nominal');

  await expect(tab(page, 'Sens unique')).toHaveText(/4\s*Sens unique/);
  await expect(tab(page, 'Mutuels')).toHaveText(/6\s*Mutuels/);
  await expect(tab(page, 'Fans')).toHaveText(/3\s*Fans/);
  await expect(tab(page, 'Sens unique')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel').getByRole('listitem')).toHaveCount(4);

  await tab(page, 'Fans').click();
  await expect(page.getByRole('tabpanel').getByRole('listitem')).toHaveCount(3);
  await expect(page.getByRole('link', { name: /Ouvrir le profil de fan_000/ })).toHaveAttribute(
    'href',
    'https://www.instagram.com/fan_000',
  );
});

test('merges split followers files', async ({ page }) => {
  await importZip(page, 'multi-file');
  await expect(tab(page, 'Mutuels')).toHaveText(/10\s*Mutuels/);
  await expect(tab(page, 'Fans')).toHaveText(/7\s*Fans/);
});

test('sends no request outside the app during an import', async ({ page, baseURL }) => {
  const external: string[] = [];
  page.on('request', (request) => {
    if (leavesApp(request.url(), baseURL)) external.push(request.url());
  });

  await importZip(page, 'demo');
  await expect(tab(page, 'Mutuels')).toHaveText(/420\s*Mutuels/);
  expect(external).toEqual([]);
});

test('explains what to do with an HTML export', async ({ page }) => {
  await importZip(page, 'html-export');

  await expect(
    page.getByRole('heading', { level: 1, name: 'Export au format HTML' }),
  ).toBeFocused();
  await page.getByRole('button', { name: "Retour à l'accueil" }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Qui ne te suit pas en retour ?' }),
  ).toBeVisible();
});

test('virtualizes long lists and still reaches the last account', async ({ page }) => {
  await page.getByRole('button', { name: 'Essayer avec des données de démo' }).click();
  await expect(tab(page, 'Sens unique')).toHaveText(/310\s*Sens unique/);

  const rows = page.getByRole('tabpanel').getByRole('listitem');
  expect(await rows.count()).toBeLessThan(60);

  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
  });
  await expect(page.locator('li[aria-posinset="310"]')).toBeInViewport();
});

test('starts a new import from the results', async ({ page }) => {
  await page.getByRole('button', { name: 'Essayer avec des données de démo' }).click();
  await page.getByRole('button', { name: 'Nouvel import' }).locator('visible=true').click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Qui ne te suit pas en retour ?' }),
  ).toBeVisible();
});
