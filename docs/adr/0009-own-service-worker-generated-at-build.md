# Keep the app offline with our own service worker, generated at build time

Status: accepted
Date: 2026-12-14

## Context

[ADR 0001](0001-static-svelte-pwa-in-a-pnpm-workspace.md) planned `vite-plugin-pwa` for M6. The app is one
`index.html` with client-side routes, a few hashed chunks, two fonts and icons: about thirty files. What it needs is
small: keep every file of the build, answer every page with `index.html`, and offer a new version without forcing it.

## Decision

A Vite plugin of our own (`apps/web/build/service-worker.ts`, about 50 lines) writes `dist/sw.js` after the build from
`build/sw-template.js`. It precaches every file of the build; the cache name is a hash of their contents, so each
build is a new worker. Navigations get the cached `index.html`, other requests are cache first. A waiting worker is
offered with a "new version" banner and takes over only when the user clicks Reload. The manifest and icons are static
files in `public/`. `sw.js` is served `no-cache` by the hosting headers.

## Consequences

- No Workbox runtime or plugin dependency; the whole worker is readable in one file.
- Offline behaviour is covered by `tests/e2e/offline.spec.ts`, which reloads offline and calculates.
- Runtime caching strategies (stale-while-revalidate, expiry) would have to be written by hand; the app needs none.

## Alternatives considered

- **`vite-plugin-pwa` (Workbox)**: complete and well known, but several megabytes of dependencies for a precache list
  and a fetch handler; its generated worker is harder to review.
- **No service worker**: the app would not open without a network, and the owner asked for an offline PWA.
