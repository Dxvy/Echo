# 0001. Process the Instagram export entirely client-side

- Status: accepted
- Date: 2026-12-05

## Context

Echo compares the followers and following lists from the official Instagram data export.
That export is personal data: usernames, follow dates, sometimes display names. Users must be
able to trust the app with it, and the project has no budget for hosting or operating a server.

## Decision

All processing happens in the browser. The app is a static bundle hosted on GitHub Pages:

- the ZIP is read with JSZip and parsed in a Web Worker;
- snapshots, whitelist and settings are stored locally in IndexedDB (Dexie);
- there is no backend, no account, no analytics and no external resource: fonts are bundled;
- a Content Security Policy with `connect-src 'none'` enforces it, and an end-to-end test
  checks that no request leaves the page during an import.

## Consequences

- Privacy is verifiable: the code is public and the browser's network panel stays empty.
- Hosting is free and needs no maintenance.
- No synchronization between devices; a JSON backup and restore covers moving history.
- Browsers may evict local data, so the app requests persistent storage and offers backups.
- Large exports must be parsed efficiently on phones: the worker reads only the files it needs.
- Business logic stays in framework-free `src/core`, so a future native wrapper can reuse it.
