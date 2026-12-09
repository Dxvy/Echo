import { expect, test, type Page } from '@playwright/test';
import { importZip, tab } from './helpers.ts';

const openDemo = async (page: Page) => {
  await page.getByRole('button', { name: 'Essayer avec des données de démo' }).click();
  await expect(tab(page, 'Sens unique')).toBeVisible();
};

const star = (page: Page, username: string) =>
  page.getByRole('button', { name: `Mettre ${username} en liste blanche`, exact: true });

test('searches the demo instantly', async ({ page }) => {
  await page.goto('./');
  await openDemo(page);

  await page.getByRole('searchbox', { name: 'Rechercher un compte' }).fill('studio.lu');
  await expect(page.getByRole('tabpanel').getByRole('listitem')).toHaveCount(1);
  await expect(page.getByText('studio.lumen', { exact: true })).toBeVisible();
  await expect(tab(page, 'Sens unique')).toHaveText(/1\s*Sens unique/);
});

test('keeps the whitelist in IndexedDB across reloads and new imports', async ({ page }) => {
  await page.goto('./');
  await openDemo(page);
  await page.getByRole('searchbox').fill('studio.lumen');
  await star(page, 'studio.lumen').click();
  await expect(star(page, 'studio.lumen')).toHaveAttribute('aria-pressed', 'true');

  // The entry really reached IndexedDB (read without the app, straight from the browser)
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<string[]>((resolve) => {
            const open = indexedDB.open('echo');
            open.onsuccess = () => {
              const request = open.result
                .transaction('whitelist')
                .objectStore('whitelist')
                .getAllKeys();
              request.onsuccess = () => {
                resolve(request.result.map(String));
                open.result.close();
              };
            };
          }),
      ),
    )
    .toEqual(['studio.lumen']);

  // A full reload, then another import in between: the star is still there
  await page.reload();
  await importZip(page, 'nominal');
  await expect(tab(page, 'Mutuels')).toHaveText(/6\s*Mutuels/);
  await page.getByRole('button', { name: 'Nouvel import' }).locator('visible=true').click();
  await openDemo(page);
  await page.getByRole('searchbox').fill('studio.lumen');
  await expect(star(page, 'studio.lumen')).toHaveAttribute('aria-pressed', 'true');

  // The filter starts on "show all" and hides the account only on demand
  await page.getByRole('button', { name: 'Liste blanche : tout afficher' }).click();
  await expect(page.getByText('Aucun compte ne correspond à « studio.lumen ».')).toBeVisible();
  await expect(tab(page, 'Sens unique')).toHaveText(/0\s*Sens unique/);
});
