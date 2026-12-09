import { expect, test, type Page } from '@playwright/test';
import { tab } from './helpers.ts';

// WCAG 2.2, 2.4.11 Focus Not Obscured: walking through the list with Tab and Shift+Tab, the
// focused control must never be entirely hidden by the sticky search bar or the action bar
async function hiddenFocusSteps(page: Page) {
  await page
    .getByRole('button', { name: /en liste blanche/ })
    .first()
    .focus();
  let hidden = 0;
  for (const key of [...Array<string>(60).fill('Tab'), ...Array<string>(60).fill('Shift+Tab')]) {
    await page.keyboard.press(key);
    const entirelyHidden = await page.evaluate(() => {
      const focused = document.activeElement;
      if (!focused?.closest('li[aria-posinset]')) return false;
      const box = focused.getBoundingClientRect();
      const bars = [document.querySelector('nav[aria-label]'), document.querySelector('.sticky')]
        .flatMap((bar) => (bar ? [bar.getBoundingClientRect()] : []))
        .filter((bar) => bar.height > 0);
      return bars.some((bar) => box.top >= bar.top && box.bottom <= bar.bottom);
    });
    if (entirelyHidden) hidden++;
  }
  return hidden;
}

for (const textSize of ['normal', 'x-large'] as const) {
  test(`keyboard focus is never hidden by the sticky bars (${textSize} text)`, async ({ page }) => {
    await page.goto('./?demo=1');
    await expect(tab(page, 'Sens unique')).toBeVisible();
    await page.evaluate((size) => {
      if (size !== 'normal') document.documentElement.dataset.textSize = size;
    }, textSize);

    expect(await hiddenFocusSteps(page)).toBe(0);
  });
}

test('?demo=1 opens the demo results directly', async ({ page }) => {
  await page.goto('./?demo=1');
  await expect(tab(page, 'Sens unique')).toHaveText(/310\s*Sens unique/);
  await expect(page.getByText('Données de démo')).toBeVisible();
});

test('a file removed by a new deployment never blanks the page', async ({ page }) => {
  await page.goto('./?demo=1');
  await expect(tab(page, 'Mutuels')).toBeVisible();
  // The running version asks for a lazy file that the new deployment no longer serves
  await page.route(/SettingsPanel-.*\.js$/, (route) =>
    route.fulfill({ status: 404, body: 'Not found' }),
  );

  await page.getByRole('button', { name: 'Réglages' }).click();

  await expect(
    page.getByText(/Une nouvelle version d'Echo est disponible\. Tes résultats sont conservés/),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Recharger' })).toBeVisible();
  await expect(tab(page, 'Mutuels')).toHaveText(/420\s*Mutuels/);
});

test('describes the page for search engines and link previews', async ({ page }) => {
  await page.goto('./');
  await expect(page).toHaveTitle('Echo · Qui ne te suit pas en retour ?');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    'https://dxvy.github.io/Echo/og-image.png',
  );
  const preview = await page.request.get('./og-image.png');
  expect(preview.headers()['content-type']).toBe('image/png');
});
