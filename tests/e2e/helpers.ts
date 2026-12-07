import { join } from 'node:path';
import type { Page } from '@playwright/test';

export const fixtureZip = (name: string) =>
  join(import.meta.dirname, '../fixtures/zips', `${name}.zip`);

// A real network request leaving the app. blob: and data: URLs are in-memory reads
// (WebKit reports them when the selected file is read), not network traffic.
export const leavesApp = (url: string, baseURL: string | undefined) =>
  /^(?:https?|wss?):/.test(url) && !(baseURL && url.startsWith(baseURL));

export async function importZip(page: Page, name: string) {
  await page.getByTestId('file-input').setInputFiles(fixtureZip(name));
}

export const tab = (page: Page, label: string) =>
  page.getByRole('tab', { name: new RegExp(label) });
