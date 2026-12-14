# Echo

[![CI](https://github.com/Dxvy/Echo/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Dxvy/Echo/actions/workflows/ci.yml)
[![Coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Fdxvy.github.io%2FEcho%2Fbadges%2Fcoverage.json)](https://github.com/Dxvy/Echo/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/github/license/Dxvy/Echo)](LICENSE)
[![Version](https://img.shields.io/github/v/release/Dxvy/Echo?sort=semver)](https://github.com/Dxvy/Echo/releases)

**See who doesn't follow you back on Instagram, from your official data export, without it
ever leaving your device.** No login, no password, no server, no tracking: Echo runs entirely in
your browser.

**[Open Echo](https://dxvy.github.io/Echo/)** · **[Try it with demo data](https://dxvy.github.io/Echo/?demo=1)** · French and English

<p align="center">
  <img src="docs/screenshots/results-mobile.png" alt="Results on a phone: 310 one-way, 420 mutuals and 270 fans, then the list of accounts" width="250" />
  <img src="docs/screenshots/history-mobile.png" alt="History panel: new followers and unfollowers between two exports, and the evolution chart" width="250" />
  <img src="docs/screenshots/results-mobile-dark.png" alt="The same results in the dark theme" width="250" />
</p>

<p align="center">
  <img src="docs/screenshots/results-desktop.png" alt="Results on a computer, with the counters, the reciprocity rate and the account table" width="760" />
</p>

> Independent project, not affiliated with, endorsed by or connected to Instagram or Meta.

## Features

- **One gesture**: drop the ZIP of your Instagram export (or its two JSON files) and get the
  result in a second, even with tens of thousands of accounts.
- **Three views**: accounts that don't follow you back, your fans, your mutuals, with instant
  search, sorting and a direct link to each profile.
- **Whitelist**: star the accounts you follow on purpose (brands, artists…) and hide them on
  demand. It is a filter you switch on, never a silent exclusion.
- **History**: every import is kept on your device. Compare two exports to see who unfollowed
  you and who followed you, with an evolution chart and your reciprocity rate.
- **CSV export** of exactly what is on screen, and a **JSON backup** of your whole history to
  move it to another device.
- **Installable** (PWA) and **usable offline**, with an export tutorial, light, dark and
  high-contrast themes, and three text sizes.

## Privacy

Your export never leaves your device, and you can check it:

- The page is static (GitHub Pages). There is **no backend**, no account, no analytics and no
  external resource: even the font is bundled.
- A **Content Security Policy** with `connect-src 'none'` forbids the page from opening any
  connection, and an end-to-end test checks that no request leaves the app during an import.
- Your history, whitelist and settings live in your browser (IndexedDB). "Clear everything"
  removes them in one click.
- Echo only reads the followers and following lists of the export. It never asks for your
  password and never talks to Instagram.

Why this design: [ADR 0001, client-side only](docs/adr/0001-client-side-only.md).

## Get your Instagram export

1. In Instagram, open **Accounts Center**, then **Your information and permissions**.
2. Choose **Export your information**, then **Export to device**.
3. Select only **Followers and following**, format **JSON**, date range **All time**.
4. Download the ZIP you receive by email and drop it into Echo.

Instagram renames its menus from time to time: the in-app tutorial is kept up to date, and an
export that Echo cannot read can be reported with the
[broken export format](https://github.com/Dxvy/Echo/issues/new?template=broken-export-format.yml)
form (with an anonymized sample, never your real data).

## Accessibility

Echo aims at **WCAG 2.2 AA**: keyboard and screen reader friendly, meaning never conveyed by
color alone (every state also has an icon and a label), contrast checked in the light, dark and
high-contrast themes, text that scales up to 200%, and reduced motion honored. Every screen is
audited with axe-core in every theme on each pull request.

## Tech stack

React 19, TypeScript (strict), Vite, Tailwind CSS, a native streaming ZIP reader in a Web Worker, Dexie (IndexedDB),
Zustand, TanStack Virtual, react-i18next, vite-plugin-pwa. Charts are home-made SVG.

The business logic lives in `src/core` as pure, framework-free functions. The whole design is
described in [docs/architecture.md](docs/architecture.md).

## Quality

- **Tests**: Vitest and Testing Library for units and components (90% coverage required on
  `src/core`, 70% overall), Playwright end-to-end tests on Chromium and WebKit, mobile and
  desktop, with real archive imports.
- **CI** on every pull request: format, lint, type-check, coverage, build, bundle budgets
  (200 kB initial, 300 kB total, gzip), end-to-end and accessibility audits, Lighthouse
  (accessibility and best practices at 100), CodeQL.
- **Releases** are automated with release-please and Conventional Commits; every merge to
  `main` deploys to GitHub Pages after a green CI.

## Run it locally

Requires the Node.js version in [`.nvmrc`](.nvmrc).

```sh
npm ci
npm run dev                              # http://localhost:5173/Echo/
npm run check                            # format, lint, type-check, unit tests
npx playwright install chromium webkit   # once, for the end-to-end tests
npm run test:e2e
```

The screenshots above come from the built-in demo and synthetic exports: regenerate them with
`npm run build && npm run preview`, then `node scripts/screenshots.ts`.

See [CONTRIBUTING.md](CONTRIBUTING.md) for the conventions and the pull request workflow,
[SECURITY.md](SECURITY.md) to report a vulnerability, and the
[code of conduct](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE). Instagram is a trademark of Meta Platforms, Inc., used here only to describe
the data Echo reads.
