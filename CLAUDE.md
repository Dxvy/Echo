# Project: Echo (Instagram follow-back analyzer)

Static web app (React + Vite + TypeScript) that compares the followers and
following lists from the official Instagram data export, fully client-side.
Portfolio-grade project: architecture, tests and CI must look professional. Full spec: docs/technical-spec.md, read the relevant section before each task.

## Hard rules

- No backend, no network request at runtime, no analytics, no external fonts.
- Never scrape Instagram and never ask for credentials.
- All business logic lives in src/core as pure functions with no React import. Parsing runs in a Web Worker (src/workers).
- Code comments in English. UI strings only through i18n files (fr, en).
- TypeScript strict mode, no `any`.
- Every function in src/core has Vitest unit tests (coverage >= 90% on src/core).
- Mobile-first and accessible: WCAG 2.2 AA, keyboard-usable, never convey meaning by color alone; follow spec section 5 bis (design tokens, Atkinson Hyperlegible, light/dark/high-contrast themes).
- The whitelist is a UI filter with three states, never a silent exclusion.
- Never commit a real Instagram export; only use tests/fixtures.

## Export format (verified on a real export, see tests/fixtures)

- followers_N.json: array, username in string_list_data[0].value, title empty.
- following.json: { relationships_following: [...] }, username in title, no value.
- Other lists use label_values with LOCALIZED labels: read by position
  (0 = bio website, 1 = display name, 2 = username), never by label text.
- Display names are mojibake (UTF-8 read as Latin-1): fix before display.
- Always rebuild profile URLs from the username; hrefs differ between files.

## Stack

React, Vite, TypeScript, Tailwind, JSZip, Dexie, Zustand,
@tanstack/react-virtual, react-i18next, vite-plugin-pwa,
Vitest, Testing Library, Playwright, ESLint, Prettier, Husky, commitlint.
Charts are home-made SVG (no chart library) to stay within the bundle budgets.

## Commands

- npm run dev | build | preview
- npm run check (format:check + lint + typecheck + test:coverage)
- npm run test:e2e | size

## Workflow

- Work on a feature branch; one task = one PR.
- Conventional Commits only (feat, fix, docs, test, refactor, ci, chore).
- Propose a short plan before writing code.
- Run `npm run check` before declaring a task done; never weaken a CI threshold
  or skip a test to make it pass.
- Do not add a dependency without asking.
