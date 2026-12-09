// Renders the PWA icons from the logo (same shapes as src/components/Logo.tsx) with the
// Chromium that Playwright already installs: no image tool or extra dependency needed.
// Usage: node scripts/generate-icons.ts   (outputs to public/icons/ and public/og-image.png;
// commit the PNGs)
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const PRIMARY = '#3b34b8';

// The logo drawn in its own 32-unit space, centered on (13.5, 16)
const mark = (dotted: boolean) => `
  <circle cx="8" cy="16" r="2.6" fill="#fff"/>
  <g fill="none" stroke="#fff" stroke-linecap="round" stroke-width="2.4">
    <path d="M11.89 12.11a5.5 5.5 0 0 1 0 7.78"/>
    <path d="M14.36 9.64a9 9 0 0 1 0 12.72"/>
    ${dotted ? '<path d="M16.03 6.42a12.5 12.5 0 0 1 0 19.16" stroke-dasharray="0.01 3.4"/>' : ''}
  </g>`;

interface Icon {
  file: string;
  size: number;
  /** Corner radius as a share of the size; 0 for full-bleed icons (maskable, Apple) */
  radius: number;
  /** Logo height as a share of the size: maskable icons keep it inside the 80% safe zone */
  scale: number;
  dotted: boolean;
}

const ICONS: Icon[] = [
  { file: 'icon-192.png', size: 192, radius: 0.22, scale: 0.55, dotted: true },
  { file: 'icon-512.png', size: 512, radius: 0.22, scale: 0.55, dotted: true },
  { file: 'maskable-512.png', size: 512, radius: 0, scale: 0.42, dotted: true },
  { file: 'apple-touch-icon-180.png', size: 180, radius: 0, scale: 0.5, dotted: true },
];

function svg({ size, radius, scale, dotted }: Icon): string {
  // The mark is 25.2 units tall (y 3.4 to 28.6)
  const factor = (size * scale) / 25.2;
  const x = size / 2 - 13.5 * factor;
  const y = size / 2 - 16 * factor;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${String(size)}" height="${String(size)}" viewBox="0 0 ${String(size)} ${String(size)}">
    <rect width="${String(size)}" height="${String(size)}" rx="${String(size * radius)}" fill="${PRIMARY}"/>
    <g transform="translate(${String(x)} ${String(y)}) scale(${String(factor)})">${mark(dotted)}</g>
  </svg>`;
}

const outDir = 'public/icons';
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
for (const icon of ICONS) {
  await page.setViewportSize({ width: icon.size, height: icon.size });
  await page.setContent(`<body style="margin:0">${svg(icon)}</body>`);
  await page.locator('svg').screenshot({ path: `${outDir}/${icon.file}`, omitBackground: true });
  console.log(`${outDir}/${icon.file}`);
}

// Link preview image (Open Graph): logo, name and promise, in the app's own font
const font = readFileSync(
  'node_modules/@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff2',
).toString('base64');
await page.setViewportSize({ width: 1200, height: 630 });
await page.setContent(`<!doctype html><html><head><style>
  @font-face { font-family: Atkinson; src: url(data:font/woff2;base64,${font}) format('woff2'); font-weight: 700; }
  body { margin: 0; width: 1200px; height: 630px; display: flex; align-items: center; gap: 64px;
    padding: 0 96px; box-sizing: border-box; background: #ffffff; font-family: Atkinson, sans-serif; color: #14161f; }
  h1 { font-size: 112px; margin: 0; } p { font-size: 52px; margin: 16px 0 0; color: #3b34b8; }
</style></head><body>
  ${svg({ file: '', size: 300, radius: 0.22, scale: 0.55, dotted: true })}
  <div><h1>Echo</h1><p>Qui ne te suit pas en retour&nbsp;?</p></div>
</body></html>`);
await page.screenshot({ path: 'public/og-image.png' });
console.log('public/og-image.png');

await browser.close();
