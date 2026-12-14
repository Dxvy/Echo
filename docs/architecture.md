# Architecture

Echo is a static single-page app. Everything happens in the browser: the Instagram export is
read, compared and stored on the device, and nothing is ever sent anywhere
([ADR 0001](adr/0001-client-side-only.md)).

## Modules

```mermaid
flowchart TB
  subgraph UI["UI (React)"]
    features["src/features<br/>import · results · history · settings"]
    components["src/components<br/>shared UI, boundaries, sheet"]
    i18n["src/i18n<br/>fr.json · en.json"]
  end
  store["src/store<br/>Zustand stores"]
  core["src/core<br/>pure functions, no React"]
  worker["src/workers<br/>parser Web Worker"]
  db["src/db<br/>Dexie (IndexedDB)"]

  features --> components
  features --> store
  features --> core
  components --> i18n
  features --> i18n
  store --> worker
  store --> db
  store --> core
  worker --> core
  db --> core
```

| Folder           | Role                                                                                                         | Rule                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `src/core`       | Business logic: parsing, comparison, diff, filters, statistics, chart geometry, CSV, backup format, settings | Pure functions, no React, no DOM; every function unit-tested (90% coverage required) |
| `src/workers`    | Runs the parser off the main thread; typed message protocol, timeout and cancellation                        | The UI never blocks, even on a large export                                          |
| `src/db`         | Dexie schema and repositories: snapshots, whitelist, settings                                                | Versioned schema, every migration tested                                             |
| `src/store`      | Zustand stores: import flow, whitelist, history, settings, updates                                           | Orchestrates core, worker and db; holds no business rule                             |
| `src/features`   | Screens and panels: Home, Loading, Error, Results, History, Settings                                         | Lazily loaded panels (History, Settings)                                             |
| `src/components` | Shared UI: buttons, icons, sheet (modal dialog), error boundaries                                            | Accessible by construction                                                           |
| `src/i18n`       | French and English texts, typed keys                                                                         | No UI string in the code                                                             |
| `src/theme`      | Design tokens: light, dark and high-contrast themes                                                          | Spec section 5 bis                                                                   |

## Data flow

```mermaid
sequenceDiagram
  actor User
  participant UI as Home / Results
  participant Store as importStore
  participant Worker as Parser worker
  participant DB as IndexedDB

  User->>UI: drops the ZIP (or the JSON files)
  UI->>Store: importFiles(files)
  Store->>Store: Echo backup? offer to restore instead
  Store->>Worker: files (File objects, not copied)
  Worker->>Worker: size check, read only the needed entries,<br/>normalize, deduplicate
  Worker-->>Store: progress, then followers and following
  Store->>DB: save the snapshot (skipped if it is the same export)
  Store-->>UI: ready: compare() gives one-way, mutuals, fans
  UI->>UI: filters, sort, virtualized list, CSV
```

- **ZIP reading** (`core/zip.ts`) reads only the central directory and the needed entries
  through `Blob.slice` and the native `DecompressionStream`, so a multi-GB export never sits
  in memory (see [ADR 0002](adr/0002-native-zip-reader.md)).
- **Parsing** (`core/parser.ts`) finds the files by name anywhere in the ZIP, merges the
  `followers_N.json` files, reads usernames from `value`, then `title`, then the profile link,
  and reads the secondary lists by position because their labels are translated. Errors are
  typed (`HTML_EXPORT`, `MISSING_FILE`, `TOO_LARGE`…) so each one gets its own message.
- **Comparison** (`core/compare.ts`) uses sets of usernames: linear time, 10,000 accounts in
  well under a second on a throttled phone.
- **History** (`core/diff.ts`) compares two snapshots; snapshots are ordered by the export
  date read from the archive name, not by the import date.

## Storage

IndexedDB through Dexie, schema version 3:

| Table       | Key                              | Content                                                      |
| ----------- | -------------------------------- | ------------------------------------------------------------ |
| `snapshots` | `id`, indexed by `exportedAt`    | One export: followers and following, export and import dates |
| `whitelist` | `username`, indexed by `addedAt` | Accounts starred by the user, independent from imports       |
| `settings`  | `key`                            | Theme, text size, language                                   |

Persistent storage is requested at the first import so that the browser does not evict the
history. A versioned JSON backup (`core/backup.ts`, fully validated on restore) moves or
protects everything; restoring merges, it never deletes.

## Offline, updates and security

- **PWA**: a service worker precaches every built file (cache-first), so the app and its
  parser work offline. A new version is offered ("New version available"), never swapped
  under the user.
- **Error boundaries** keep the screen usable if a lazily loaded file is gone after a
  deployment, and ask for a reload.
- **Content Security Policy** (build only): `connect-src 'none'`, everything else from the
  app's own origin. Profile links are plain navigations.

## Quality gates

| Gate                     | Where                                               | Threshold                                                |
| ------------------------ | --------------------------------------------------- | -------------------------------------------------------- |
| Format, lint, type-check | `npm run check`, CI                                 | Zero error, zero warning, TypeScript strict, no `any`    |
| Unit and component tests | Vitest, Testing Library, fake-indexeddb             | 90% coverage on `src/core`, 70% overall                  |
| End-to-end               | Playwright: Chromium and WebKit, mobile and desktop | Real imports, offline, CSP, focus visibility             |
| Accessibility            | axe-core on every screen and theme                  | No violation                                             |
| Lighthouse CI            | Home and results                                    | Performance ≥ 90, accessibility and best practices = 100 |
| Bundle budgets           | size-limit, from the Vite manifest                  | 200 kB initial, 300 kB total (gzip)                      |
| Security                 | CodeQL, Dependabot, actions pinned by SHA           | Alerts reviewed                                          |

Every pull request runs these checks; `main` only accepts squash-merged pull requests with a
green CI, and each merge deploys to GitHub Pages. Versions and the changelog are produced by
release-please from Conventional Commits.

## Decisions

Architecture decision records live in [docs/adr](adr/). The technical specification is kept
outside the repository.
