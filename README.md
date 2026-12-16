<h1 align="center"><img src="docs/images/logo.svg" alt="" width="40" height="40" align="absmiddle"> Calqo</h1>

<p align="center"><b>A scientific calculator for the browser that also works offline.</b><br>
Exact decimal results, a math scratchpad with units and currencies, a programmer mode with an IEEE-754 inspector, function graphs and a unit converter. No ads, no tracking.</p>

<p align="center">
  <a href="https://github.com/DamTchorzewski/scientific-calculator/actions/workflows/deploy.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/DamTchorzewski/scientific-calculator/deploy.yml?branch=main&style=flat&label=CI"></a>
  <a href="https://github.com/DamTchorzewski/scientific-calculator/releases"><img alt="Latest release" src="https://img.shields.io/github/v/release/DamTchorzewski/scientific-calculator?style=flat&color=0891b2&include_prereleases"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-0891b2?style=flat"></a>
  <a href="https://svelte.dev"><img alt="Svelte 5" src="https://img.shields.io/badge/Svelte-5-0891b2?style=flat"></a>
  <a href="https://www.typescriptlang.org"><img alt="TypeScript strict" src="https://img.shields.io/badge/TypeScript-strict-0891b2?style=flat"></a>
  <img alt="PWA offline" src="https://img.shields.io/badge/PWA-offline-0891b2?style=flat">
</p>

<p align="center"><img src="docs/images/boards/hero.png" alt="Calqo on a laptop and a phone: the workbench with the scratchpad, the plotter and the IEEE-754 inspector, and function graphs on the phone" width="100%"></p>

## Features

- **Exact decimal math**: 50 significant digits inside, so `0.1 + 0.2` is `0.3`; its own parser, no `eval`.
- **Scientific**: full precedence, π e φ, `n!`, `abs`, percent, trigonometry with inverses and hyperbolic versions in
  degrees, radians or gradians, `ln`, `log`, `log(x, n)`, any root, scientific and ENG notation.
- **Beyond a pocket calculator**: `Ans` and variables (`x = 12`, then `2x + 5`), complex numbers (`(2+3i)(1-i)`),
  `quad(a, b, c)` roots, `mean` `median` `stdev`, matrices up to 6×6 with `det`, `inv`, `transpose`.
- **Math scratchpad**: one calculation a line with live results, variables (`netto = 12000 PLN`), units
  (`5 km + 300 m`), currencies (`netto in EUR`), sentence percentages (`15% of 4500`, `20% off 80`), `total` and
  `ans`, in a CodeMirror 6 editor.
- **Symbolic tools**: `solve(x^2 - 5x + 6 = 0)`, derivatives with `diff(x^3)`, linear systems with `linsolve`.
- **Offline currency rates**: a dated NBP mid-rate table ships with the app; one button fetches today's table from
  api.nbp.pl, and nothing about you is sent.
- **Workbench**: the scratchpad, the plotter and the IEEE-754 inspector side by side on a wide screen.
- **Programmer**: HEX, DEC, OCT and BIN side by side, QWORD to BYTE, signed or unsigned, `AND OR XOR NOT NAND NOR`,
  shifts, `ROL` `ROR`, a clickable bit keyboard, and an IEEE-754 float32/float64 inspector with a clickable bit grid,
  ±1 ulp steps and big- and little-endian bytes.
- **Graphs**: several functions in colours, zoom and pan, coordinates under the cursor, a keyboard trace, zeros and
  intersections found automatically, PNG and SVG export.
- **Unit converter**: length, mass, temperature, time, speed, data (kB/MB/GB and KiB/MiB/GiB), area, volume, energy,
  pressure, with exact factors, swap and copy.
- **Everyday use**: clickable history (insert the expression or the result, pin, CSV/TXT export), memory MC MR M+ M−
  MS with a list, full keyboard and `Ctrl+V`, live error highlighting, decimal comma or point.
- **Accessible and offline**: results announced to screen readers, WCAG 2.2 AA in light and dark themes, an installable
  PWA that works without a connection; nothing leaves your browser.
- **Reusable engine**: [`@damreboot/calc-engine`](packages/engine/README.md), a typed ESM + CJS package.

## Screenshots

<p align="center"><img src="docs/images/hero.gif" alt="The workbench: a scratchpad sheet with PLN and EUR, a percentage and solve, then a second graph, then bits flipped in the IEEE-754 inspector" width="100%"></p>

<p align="center"><img src="docs/images/boards/scratchpad.png" alt="The math scratchpad: one calculation a line with PLN and EUR, percentages, units and solve" width="100%"></p>

<p align="center"><img src="docs/images/boards/scientific.png" alt="The scientific mode: a quadratic, 0.1 + 0.2 = 0.3 and a factorial in the history" width="100%"></p>

<p align="center"><img src="docs/images/boards/programmer.png" alt="Programmer mode with HEX, DEC, OCT and BIN, and the IEEE-754 inspector with its bit grid" width="100%"></p>

<p align="center"><img src="docs/images/boards/graph.png" alt="Two function graphs with their zeros and intersections listed" width="100%"></p>

<p align="center"><img src="docs/images/boards/converter.png" alt="The unit converter with data units" width="100%"></p>

<p align="center"><img src="docs/images/boards/phones.png" alt="Calqo on three phones: the scientific mode, function graphs and programmer mode" width="100%"></p>

Regenerate them with `pnpm readme:shots` and `pnpm readme:boards` ([scripts/readme-boards.mjs](scripts/readme-boards.mjs)).

## How it compares

|                  | Calqo                                    | Windows Calculator                      | Google calculator        | Desmos                                 |
| ---------------- | ---------------------------------------- | --------------------------------------- | ------------------------ | -------------------------------------- |
| Source code      | open, MIT                                | open, MIT (graphing engine proprietary) | not stated               | not stated                             |
| Runs on          | any modern browser, installable as a PWA | Windows                                 | Google Search            | web, Android, iOS                      |
| Works offline    | yes                                      | not stated                              | not stated               | not stated                             |
| Precision        | 50 significant digits                    | "infinite" for basic arithmetic         | not stated               | not stated                             |
| Programmer tools | HEX DEC OCT BIN, QWORD to BYTE, bit keys | Programmer mode                         | base conversion          | not stated                             |
| Function graphs  | yes, with zeros and intersections        | Graphing mode                           | yes, with zoom and pan   | Graphing Calculator                    |
| Unit converter   | 10 categories, NBP currency rates        | yes, also currency                      | yes, also currency       | not stated                             |
| Matrices         | up to 6×6                                | not stated                              | not stated               | Matrix Calculator                      |
| Date calculation | no                                       | yes                                     | not stated               | not stated                             |
| Data sent        | none                                     | usage data, to Microsoft                | Google logs search terms | usage data, may use analytics services |
| Price            | free                                     | included with Windows                   | not stated               | free; paid Desmos Professional         |

Checked on 2026-12-15, only on the makers' own pages; "not stated" means those pages do not say, not that the feature
is missing. Windows: [source repository](https://github.com/microsoft/calculator),
[support article](https://support.microsoft.com/en-us/windows/apps/use-the-calculator-in-windows). Google:
[help article](https://support.google.com/websearch/answer/3284611),
[privacy policy](https://policies.google.com/privacy). Desmos: [terms](https://www.desmos.com/terms),
[privacy policy](https://www.desmos.com/privacy), [about](https://www.desmos.com/about),
[matrix calculator](https://www.desmos.com/matrix).

## Quick start

```bash
pnpm install
pnpm dev            # http://localhost:5187
```

Requirements: Node 22 (`.nvmrc`), pnpm 11.18 (`packageManager`).

## About

The calculator started in 2025 as a three-file page (`Calculator`) and is being rebuilt as a DamReboot open-source
product. The math lives in a framework-free engine package with its own tests, so the app and anyone else can use it.

- **No server**: a static Svelte app on Firebase Hosting; history, memory, variables and theme stay in your browser.
- **One parser everywhere**: the calculator, the graphs and the engine package read expressions the same way.

## Tech stack

|         |                                                                                                            |
| ------- | ---------------------------------------------------------------------------------------------------------- |
| Stack   | Svelte 5 (runes), Vite 8, TypeScript (strict), pnpm workspace                                              |
| Engine  | own Pratt parser, decimal.js, BigInt (programmer mode), tsup (ESM + CJS + d.ts)                            |
| UI      | plain CSS with custom properties, IBM Plex Sans and JetBrains Mono (self-hosted)                           |
| Graphs  | own canvas renderer with SVG export ([ADR 0007](docs/adr/0007-own-canvas-renderer-for-graphs.md))          |
| Units   | own exact unit table ([ADR 0008](docs/adr/0008-own-exact-unit-table.md))                                   |
| Offline | own service worker generated at build ([ADR 0009](docs/adr/0009-own-service-worker-generated-at-build.md)) |
| Tests   | Vitest, Testing Library, Playwright, axe-core                                                              |
| Hosting | Firebase Hosting, GitHub Actions                                                                           |

Code, commits and documentation are in English.

## Scripts

| Command                | Does                                                          |
| ---------------------- | ------------------------------------------------------------- |
| `pnpm dev`             | the web app with hot reload on port 5187                      |
| `pnpm build`           | engine (tsup) and web app (Vite), then the size budget        |
| `pnpm preview`         | serves the built app on port 4187 with the production headers |
| `pnpm check`           | format, lint, typecheck, unit tests                           |
| `pnpm test`            | unit tests (Vitest) in every workspace                        |
| `pnpm test:e2e`        | Playwright, desktop and mobile, axe light and dark            |
| `pnpm format`          | Prettier                                                      |
| `pnpm lint:fix`        | ESLint with fixes                                             |
| `pnpm changelog`       | `CHANGELOG.md` from the commits (git-cliff)                   |
| `pnpm deploy:firebase` | build, deploy to Firebase Hosting, health check               |
| `pnpm health`          | checks the live demo (read-only)                              |

## Configuration

The app needs no environment variables. Only a deploy from a laptop reads `FIREBASE_PROJECT` (and optionally
`SITE_URL`) from the environment or `.env.local`; see [.env.example](.env.example) and
[docs/deployment.md](docs/deployment.md).

## Structure

```
apps/web/                 the Svelte PWA
  src/app/                router, theme, service worker updates
  src/components/         header, footer, theme switch, keypad parts
  src/features/           ★ one folder per mode (calculator, programmer, graph, converter, about)
  src/lib/                pure helpers, unit-tested
  src/styles/             ★ tokens.css (both themes), base.css, fonts.css
  build/                  the Vite plugin that writes the service worker
packages/engine/          ★ @damreboot/calc-engine: parser, evaluators, formatter
tests/e2e/                Playwright + axe
scripts/                  size budget, deploy, health check, release packaging
docs/                     documentation and ADRs
```

## Architecture

[docs/architecture.md](docs/architecture.md) explains the workspace and the data flow; the decisions are recorded in
[docs/adr/](docs/adr/).

## Branches and workflows

Branches, pull requests and commits follow `reops/standards/git.md`; CI, deploy, weekly check and releases follow
`reops/standards/workflows.md` and `open-source.md`.

**Departures from the standards (and why)**

- No cookie banner and no `cookies.spec.ts`: nothing optional is stored; the e2e tests prove no request leaves the
  site instead.
- The app is installable and works offline (service worker): a calculator must work without a connection.

## Documentation

| File                                    | What it covers                                        |
| --------------------------------------- | ----------------------------------------------------- |
| [plan.md](docs/plan.md)                 | roadmap to `v1.0.0`: scope, milestones, risks         |
| [status.md](docs/status.md)             | what works today, per milestone                       |
| [architecture.md](docs/architecture.md) | how the workspace is built                            |
| [engine.md](docs/engine.md)             | the expression language and the engine's API          |
| [adr/](docs/adr/)                       | architecture decision records                         |
| [decisions.md](docs/decisions.md)       | the ADR index and the other decisions                 |
| [frontend.md](docs/frontend.md)         | tokens, type, interface rules                         |
| [testing.md](docs/testing.md)           | unit and e2e tests                                    |
| [deployment.md](docs/deployment.md)     | workflows, releases, hosting, variables, rollback     |
| [privacy.md](docs/privacy.md)           | what is stored and sent (nothing)                     |
| [repository.md](docs/repository.md)     | GitHub, Firebase and npm settings, an owner checklist |

## Contributing

See [.github/CONTRIBUTING.md](.github/CONTRIBUTING.md); issues labelled `good first issue` are a good start.

## License

[MIT](LICENSE) © 2025 DamReboot IT Damian Chabracki.

---

<p align="center"><a href="https://damreboot.pl"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/damreboot/company-dark.svg"><img src="docs/images/damreboot/company-light.svg" alt="damreboot.pl: company website" height="36"></picture></a><a href="https://www.linkedin.com/in/damian-tchorzewski-3b2388275/"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/damreboot/linkedin-dark.svg"><img src="docs/images/damreboot/linkedin-light.svg" alt="LinkedIn: let's connect" height="36"></picture></a><a href="mailto:damianchabracki@gmail.com"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/damreboot/email-dark.svg"><img src="docs/images/damreboot/email-light.svg" alt="E-mail: write to me" height="36"></picture></a><a href="https://github.com/DamTchorzewski/scientific-calculator/releases"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/damreboot/release-dark.svg"><img src="docs/images/damreboot/release-light.svg" alt="MIT licence and the latest release" height="36"></picture></a></p>

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/damreboot/engineered-dark.svg"><img src="docs/images/damreboot/engineered-light.svg" alt="" height="33" align="middle"></picture> Engineered by <b>Damian Chabracki</b> (DamReboot IT)
</p>
