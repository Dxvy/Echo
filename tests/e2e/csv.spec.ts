import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { importZip, tab } from './helpers.ts';

async function downloadCsv(page: Page) {
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter CSV' }).locator('visible=true').click();
  const download = await downloading;
  const path = test.info().outputPath(download.suggestedFilename());
  await download.saveAs(path);
  return { name: download.suggestedFilename(), bytes: readFileSync(path) };
}

test('exports the current view as CSV, generated in the browser', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Essayer avec des données de démo' }).click();
  await expect(tab(page, 'Sens unique')).toHaveText(/310\s*Sens unique/);

  const csv = await downloadCsv(page);
  // The first 3 bytes are the byte order mark, checked below
  const lines = csv.bytes.subarray(3).toString('utf8').split('\r\n');

  expect(csv.name).toMatch(/^echo-not-following-back-\d{4}-\d{2}-\d{2}\.csv$/);
  expect([...csv.bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  expect(lines[0]).toBe('username,profile_url,followed_since');
  // Header, 310 accounts, final empty line after the last CRLF
  expect(lines).toHaveLength(312);
  expect(lines[1]).toMatch(
    /^[a-z0-9._]+,https:\/\/www\.instagram\.com\/[a-z0-9._]+,\d{4}-\d{2}-\d{2}$/,
  );
});

test('exports only what the filters leave on screen', async ({ page }) => {
  await page.goto('./');
  await importZip(page, 'nominal');
  await tab(page, 'Fans').click();
  await page.getByRole('searchbox').fill('fan_001');
  await expect(tab(page, 'Fans')).toHaveText(/1\s*Fans/);

  const csv = await downloadCsv(page);
  expect(csv.name).toMatch(/^echo-fans-\d{4}-\d{2}-\d{2}\.csv$/);
  expect(csv.bytes.toString('utf8')).toContain('\r\nfan_001,https://www.instagram.com/fan_001,');
  expect(csv.bytes.toString('utf8').split('\r\n')).toHaveLength(3);
});
