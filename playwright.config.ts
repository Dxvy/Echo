import { defineConfig, devices } from '@playwright/test';

const PORT = '4173';
// Must match `base` in vite.config.ts; specs navigate relative to it with page.goto('./')
const BASE_URL = `http://localhost:${PORT}/Echo/`;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  ...(process.env.CI ? { workers: 1 } : {}),
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: BASE_URL,
    // Specs assert the French copy (the app follows the browser language)
    locale: 'fr-FR',
    trace: 'on-first-retry',
  },
  // Chromium covers Chrome/Android, WebKit covers Safari/iOS; each on desktop and mobile
  projects: [
    { name: 'chromium-desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'chromium-mobile', use: { ...devices['Pixel 7'] } },
    { name: 'webkit-desktop', use: { ...devices['Desktop Safari'] } },
    { name: 'webkit-mobile', use: { ...devices['iPhone 15'] } },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
