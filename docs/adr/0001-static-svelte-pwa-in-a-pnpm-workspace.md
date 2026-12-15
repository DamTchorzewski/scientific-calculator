# Build the calculator as a static Svelte 5 PWA in a pnpm workspace with a separate engine package

Status: accepted
Date: 2026-12-14

## Context

The old `Calculator` repository was a 2025 page of three files with `parseFloat` and a 12-digit limit. The rebuild must
work offline, without an account or a server, be fast on a phone, and let other projects reuse the math. The owner's
other open-source products use Vue (framecraft), .NET, Java and Angular.

## Decision

- **Svelte 5** with runes (`$state`, `$derived`, `$effect`), **Vite 8**, strict **TypeScript**; no SvelteKit: the app
  is a single page with five modes and a tiny History-API router, so a meta-framework would only add weight.
- A **pnpm workspace**: `apps/web` (the app) and `packages/engine` (`@damreboot/calc-engine`, framework-free). The web
  app imports the engine's source through an alias, so development needs no build step.
- **No server.** A static build on Firebase Hosting (it can set CSP and cache headers, GitHub Pages cannot), made a
  PWA with `vite-plugin-pwa` in M6 (changed by [ADR 0009](0009-own-service-worker-generated-at-build.md)).
- Plain CSS with custom properties for the two themes, scoped by Svelte; no CSS framework.

## Consequences

- The first screen loads about 50 kB of JavaScript; the calculator works offline once installed.
- The engine has its own tests, build and version and can be published to npm on its own (ADR 0005).
- Two package manifests to keep in step at a release (root and engine).

## Alternatives considered

- **SvelteKit with the static adapter**: routing and prerendering we do not need; more configuration for one page.
- **Vue or React**: equally capable; Svelte rounds out the portfolio and compiles to the smallest bundle.
- **One package**: simpler, but the engine could not be versioned and published on its own.
