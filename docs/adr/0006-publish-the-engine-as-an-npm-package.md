# Publish the engine as @damreboot/calc-engine, built with tsup to ESM, CJS and types

Status: accepted
Date: 2026-12-14

## Context

The parser and evaluator are useful outside this app (forms, spreadsheets, bots). A package must work in bundlers,
in Node with `import` and `require`, and give types.

## Decision

- `packages/engine` is the package `@damreboot/calc-engine`, MIT, with one runtime dependency (`decimal.js`).
- **tsup** builds `dist/index.js` (ESM), `dist/index.cjs` (CJS) and `.d.ts` / `.d.cts`; `exports` maps `import` and
  `require` to them; `sideEffects: false`.
- The package stays `"private": true` until the owner publishes it (an owner step in [repository.md](../repository.md));
  the release workflow attaches the packed tarball to each GitHub Release.

## Consequences

- The public API (exports of `src/index.ts`) follows SemVer from `1.0.0`; a change to it is a breaking change.
- The `@damreboot` scope must exist on npm (the owner creates the organisation).

## Alternatives considered

- **ESM only**: simpler, but some toolchains still `require`.
- **tsc only**: no CJS output without a second config; tsup does both in one step.
- **Unscoped name** (`calc-engine`): was published and unpublished by someone else (npm blocks reuse for a
  while) and says nothing about who maintains it.
