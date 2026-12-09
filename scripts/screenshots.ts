// Captures the README screenshots from a running production build (npm run build && npm run
// preview). Results come from the built-in demo (?demo=1): no real data is ever shown.
// The history needs saved exports: it imports generated archives with synthetic usernames.
// Usage: node scripts/screenshots.ts [baseUrl]   (outputs to docs/screenshots/)
import { mkdirSync } from 'node:fs';
import { chromium, devices, type Page } from '@playwright/test';
import JSZip from 'jszip';

const base = process.argv[2] ?? 'http://localhost:4173/Echo/';
const out = 'docs/screenshots';
mkdirSync(out, { recursive: true });

const mobile = { ...devices['iPhone 15'], locale: 'fr-FR' };
const desktop = { viewport: { width: 1280, height: 800 }, locale: 'fr-FR' };

// A small export for a given month: the account count drifts so the chart has a shape
async function syntheticExport(
  month: number,
): Promise<{ name: string; mimeType: string; buffer: Buffer }> {
  const followers = Array.from(
    { length: 400 + month * 12 },
    (_, i) => `compte_${String(i + month * 5)}`,
  );
  const following = Array.from({ length: 520 + month * 6 }, (_, i) => `compte_${String(i)}`);
  const at = Date.UTC(2026, month - 1, 3) / 1000;
  const zip = new JSZip();
  const folder = `instagram-demo-2026-${String(month).padStart(2, '0')}-03-x/connections/followers_and_following/`;
  zip.file(
    `${folder}followers_1.json`,
    JSON.stringify(
      followers.map((value) => ({ title: '', string_list_data: [{ value, timestamp: at }] })),
    ),
  );
  zip.file(
    `${folder}following.json`,
    JSON.stringify({
      relationships_following: following.map((title) => ({
        title,
        string_list_data: [{ timestamp: at }],
      })),
    }),
  );
  return {
    name: `instagram-demo-2026-${String(month).padStart(2, '0')}-03-x.zip`,
    mimeType: 'application/zip',
    buffer: await zip.generateAsync({ type: 'nodebuffer' }),
  };
}

async function shoot(page: Page, name: string, fullPage = false) {
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage });
  console.log(`${out}/${name}.png`);
}

const browser = await chromium.launch();

let context = await browser.newContext(mobile);
let page = await context.newPage();
await page.goto(base);
await shoot(page, 'home-mobile');
await page.goto(`${base}?demo=1`);
await page.getByRole('tab').first().waitFor();
await shoot(page, 'results-mobile');
await page.evaluate(() => {
  document.documentElement.dataset.theme = 'dark';
});
await shoot(page, 'results-mobile-dark');
await context.close();

context = await browser.newContext(desktop);
page = await context.newPage();
await page.goto(`${base}?demo=1`);
await page.getByRole('tab').first().waitFor();
await shoot(page, 'results-desktop');
await context.close();

context = await browser.newContext(mobile);
page = await context.newPage();
await page.goto(base);
for (const month of [6, 7, 8, 9, 10, 11]) {
  await page.getByTestId('file-input').setInputFiles(await syntheticExport(month));
  await page.getByRole('tab').first().waitFor();
  if (month < 11)
    await page.getByRole('button', { name: 'Nouvel import' }).locator('visible=true').click();
}
await page.getByRole('button', { name: 'Historique' }).locator('visible=true').click();
await page.getByRole('img').waitFor();
await page.getByRole('dialog').evaluate((dialog) => {
  dialog.scrollTop = 0;
});
await shoot(page, 'history-mobile');
await context.close();

await browser.close();
