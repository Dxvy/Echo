import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { fixtureZip, tab } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});

test('keeps the chosen theme and text size after a reload', async ({ page }) => {
  await page.getByRole('button', { name: 'Réglages' }).click();
  const dialog = page.getByRole('dialog', { name: 'Réglages' });
  await dialog.getByRole('radio', { name: 'Sombre' }).check();
  await dialog.getByRole('radio', { name: 'Très grand' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-text-size', 'x-large');
});

test('switches to English in one click and remembers it', async ({ page }) => {
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: "Who doesn't follow you back?" }),
  ).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  await page.reload();
  await expect(
    page.getByRole('heading', { level: 1, name: "Who doesn't follow you back?" }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Passer en français' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
});

test('offers the export tutorial on the home screen', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Obtenir ton export en 4 étapes' })).toBeVisible();
  await expect(
    page.getByRole('link', { name: /Ouvrir la page d'export Instagram/ }),
  ).toHaveAttribute('href', 'https://accountscenter.instagram.com/info_and_permissions/dyi/');
});

test('suggests a new export when the latest one is more than 30 days old', async ({ page }) => {
  // A real archive name carries the export date: here, January 2025
  await page.getByTestId('file-input').setInputFiles({
    name: 'instagram-davy-2025-01-02-AbC.zip',
    mimeType: 'application/zip',
    buffer: readFileSync(fixtureZip('nominal')),
  });
  await expect(tab(page, 'Mutuels')).toHaveText(/6\s*Mutuels/);
  await expect(page.getByText(/Ton dernier export date de \d+ jours/)).toBeVisible();

  await page.getByRole('button', { name: 'Voir le tutoriel' }).click();
  await expect(page.getByRole('dialog', { name: "Tutoriel d'export" })).toBeVisible();
});
