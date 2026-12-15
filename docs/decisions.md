# Decisions

The index of architecture decision records in [adr/](adr/) and the decisions that are not about architecture, with
the date and the reason. A changed decision gets a new row; the old one says it was replaced.

## Architecture decision records

| #                                                         | Decision                                                              | Status             |
| --------------------------------------------------------- | --------------------------------------------------------------------- | ------------------ |
| [0001](adr/0001-static-svelte-pwa-in-a-pnpm-workspace.md) | Static Svelte 5 PWA in a pnpm workspace with a separate engine        | accepted           |
| [0002](adr/0002-own-pratt-parser-on-decimal-js.md)        | Own Pratt parser, evaluated with decimal.js                           | accepted           |
| [0003](adr/0003-bigint-words-for-programmer-mode.md)      | Programmer mode on BigInt words with explicit wrap-around             | accepted           |
| [0004](adr/0004-uplot-for-function-graphs.md)             | uPlot for function graphs, fed by our own sampler                     | superseded by 0007 |
| [0005](adr/0005-convert-library-for-units.md)             | The `convert` library for the unit converter                          | superseded by 0008 |
| [0006](adr/0006-publish-the-engine-as-an-npm-package.md)  | Publish the engine as `@damreboot/calc-engine` (tsup: ESM, CJS, d.ts) | accepted           |
| [0007](adr/0007-own-canvas-renderer-for-graphs.md)        | Own canvas renderer for graphs, the same scene exported as SVG        | accepted           |
| [0008](adr/0008-own-exact-unit-table.md)                  | Own exact unit table evaluated by the engine                          | accepted           |
| [0009](adr/0009-own-service-worker-generated-at-build.md) | Own service worker, generated at build time                           | accepted           |
| [0010](adr/0010-codemirror-6-for-the-scratchpad.md)       | CodeMirror 6 for the scratchpad editor, the math in our own engine    | accepted           |

## Other decisions

| Date       | Decision                                                                                                  | Why                                                                                  |
| ---------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 2026-12-14 | repository `Calculator` renamed to `scientific-calculator`, history kept, old code removed in one commit  | `standards/repo-names.md`: the phrase a developer searches for                       |
| 2026-12-14 | MIT, holder DamReboot IT Damian Chabracki, year 2025 (the first commit); private until `v1.0.0`           | the owner's open-source standard                                                     |
| 2026-12-14 | `packages/engine` is `"private": true` until the owner publishes it                                       | `standards/package-json.md` requires `private`; publishing is an owner step          |
| 2026-12-14 | no cookies, no consent banner; `cookies.spec.ts` replaced by a "no request to another host" check         | nothing optional is stored; history, memory and theme stay in this browser's storage |
| 2026-12-14 | `Permissions-Policy` turns off camera, microphone, geolocation and screen capture                         | the calculator needs none of them                                                    |
| 2026-12-14 | the app is installable and works offline (service worker, M6), unlike client sites                        | a calculator must work without a connection                                          |
| 2026-12-14 | `vite preview` and the e2e server use port 4187, the dev server 5187                                      | sibling projects run in parallel on the same machine (framecraft uses 4181)          |
| 2026-12-14 | TypeScript 6.0, not 7.0                                                                                   | `typescript-eslint` 8.76 supports `<6.1`; move to 7 when it does                     |
| 2026-12-14 | Node 22 in `.nvmrc`, `engines >=22.12`                                                                    | Vite 8 needs Node 20.19+ or 22.12+                                                   |
| 2026-12-14 | Vite does not inline assets (`assetsInlineLimit: 0`)                                                      | the CSP allows fonts from `'self'` only, not `data:` URLs                            |
| 2026-12-14 | design: paper and ink light theme, graphite dark theme, one signal orange, IBM Plex Sans + JetBrains Mono | an instrument, not a toy; see [frontend.md](frontend.md)                             |
| 2026-12-15 | design replaced: near-black navy, cyan and amber, mono numerals, a three-pane `/workbench`                | the owner's 2026 concept for the app; [frontend.md](frontend.md)                     |
| 2026-12-15 | the app is called Calqo, from one constant (`PRODUCT_NAME`); repo, package and URL names stay             | the owner's naming; a rename later stays a one-line change plus the manifest         |
