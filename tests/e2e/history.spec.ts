import { expect, test, type Page } from '@playwright/test';
import { importZip, tab } from './helpers.ts';

const HOME_TITLE = 'Qui ne te suit pas en retour ?';

const newImport = (page: Page) =>
  page.getByRole('button', { name: 'Nouvel import' }).locator('visible=true').click();

const openHistory = async (page: Page) => {
  await page.getByRole('button', { name: 'Historique' }).locator('visible=true').click();
  const dialog = page.getByRole('dialog', { name: 'Historique' });
  await expect(dialog).toBeVisible();
  return dialog;
};

// nominal: 9 followers; multi-file: 17 followers, a superset (8 new, nobody lost)
async function importTwoExports(page: Page) {
  await importZip(page, 'nominal');
  await expect(tab(page, 'Mutuels')).toHaveText(/6\s*Mutuels/);
  await newImport(page);
  await importZip(page, 'multi-file');
  await expect(tab(page, 'Mutuels')).toHaveText(/10\s*Mutuels/);
}

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});

test('reopens the latest saved export at launch', async ({ page }) => {
  await importZip(page, 'nominal');
  await expect(tab(page, 'Sens unique')).toHaveText(/4\s*Sens unique/);

  await page.reload();
  await expect(tab(page, 'Sens unique')).toHaveText(/4\s*Sens unique/);
  await expect(page.getByText(/^Export du /)).toBeVisible();
  await expect(page.getByRole('heading', { name: HOME_TITLE })).toHaveCount(0);
});

test('compares two exports in the history panel, then closes with Escape', async ({ page }) => {
  await importTwoExports(page);
  const dialog = await openHistory(page);

  await expect(dialog.getByRole('button', { name: /Nouveaux abonnés\s*8/ })).toBeVisible();
  await expect(dialog.getByRole('button', { name: /Ne te suivent plus\s*0/ })).toBeVisible();
  // Evolution chart over both exports, described for screen readers
  await expect(dialog.getByRole('heading', { name: 'Évolution sur 2 exports' })).toBeVisible();
  await expect(
    dialog.getByRole('img', { name: /^Du .+ au .+ : abonnements de 10 à 15/ }),
  ).toBeVisible();
  await expect(dialog.getByRole('region', { name: 'Taux de réciprocité' })).toBeVisible();
  await dialog.getByRole('button', { name: /Nouveaux abonnés/ }).click();
  await expect(dialog.getByRole('heading', { name: 'Nouveaux abonnés (8)' })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  // Results are still there: the panel never left the screen
  await expect(tab(page, 'Mutuels')).toHaveText(/10\s*Mutuels/);
});

test('keeps a single snapshot when the same export is imported twice', async ({ page }) => {
  await importZip(page, 'nominal');
  await expect(tab(page, 'Mutuels')).toBeVisible();
  await newImport(page);
  await importZip(page, 'nominal');
  await expect(tab(page, 'Mutuels')).toBeVisible();

  const dialog = await openHistory(page);
  await expect(dialog.getByText(/Il faut au moins deux exports/)).toBeVisible();
  await expect(dialog.getByRole('button', { name: /^Supprimer l'export du/ })).toHaveCount(1);
});

test('deletes an export, then clears everything back to the home screen', async ({ page }) => {
  await importTwoExports(page);
  const dialog = await openHistory(page);

  await dialog
    .getByRole('button', { name: /^Supprimer l'export du/ })
    .first()
    .click();
  await dialog.getByRole('button', { name: 'Confirmer la suppression' }).click();
  await expect(dialog.getByRole('button', { name: /^Supprimer l'export du/ })).toHaveCount(1);

  await dialog.getByRole('button', { name: 'Tout effacer' }).click();
  await dialog.getByRole('button', { name: 'Oui, tout effacer' }).click();
  await expect(page.getByRole('heading', { name: HOME_TITLE })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: HOME_TITLE })).toBeVisible();
});

test('recognizes a backup dropped in the export zone and offers to restore it', async ({
  page,
}) => {
  await importTwoExports(page);
  const dialog = await openHistory(page);
  const downloading = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Sauvegarder' }).click();
  const backupPath = test.info().outputPath('backup.json');
  await (await downloading).saveAs(backupPath);
  await dialog.getByRole('button', { name: 'Tout effacer' }).click();
  await dialog.getByRole('button', { name: 'Oui, tout effacer' }).click();

  // The backup goes through the export picker by mistake
  await page.getByTestId('file-input').setInputFiles(backupPath);
  await expect(page.getByRole('heading', { name: 'Sauvegarde Echo détectée' })).toBeFocused();
  await page.getByRole('button', { name: 'Restaurer la sauvegarde' }).click();
  await expect(tab(page, 'Mutuels')).toHaveText(/10\s*Mutuels/);
});

test('downloads a backup and restores it on an empty device', async ({ page }) => {
  await importTwoExports(page);
  const dialog = await openHistory(page);

  const downloading = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Sauvegarder' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^echo-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const backupPath = test.info().outputPath('backup.json');
  await download.saveAs(backupPath);

  await dialog.getByRole('button', { name: 'Tout effacer' }).click();
  await dialog.getByRole('button', { name: 'Oui, tout effacer' }).click();
  await expect(page.getByRole('heading', { name: HOME_TITLE })).toBeVisible();

  // Restored from the home screen, as on a new device
  await page.getByTestId('backup-input').setInputFiles(backupPath);
  await expect(tab(page, 'Mutuels')).toHaveText(/10\s*Mutuels/);
  const restored = await openHistory(page);
  await expect(restored.getByRole('button', { name: /^Supprimer l'export du/ })).toHaveCount(2);
});
