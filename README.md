# Scientific Calculator

**An open-source scientific calculator that runs in your browser, also offline: exact decimal results, a programmer
mode, function graphs and a unit converter, with no ads and no tracking.**

[![CI](https://github.com/DamTchorzewski/scientific-calculator/actions/workflows/deploy.yml/badge.svg)](https://github.com/DamTchorzewski/scientific-calculator/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat)](LICENSE)
[![Svelte 5](https://img.shields.io/badge/Svelte-5-ff3e00?style=flat&logo=svelte&logoColor=white)](https://svelte.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org)

> **Status:** `0.x`, being built milestone by milestone ([docs/plan.md](docs/plan.md),
> [docs/status.md](docs/status.md)). The banner, hero GIF, live demo and comparison table come with the launch
> (`v1.0.0`).

## Features

Planned for `v1.0.0`; [docs/status.md](docs/status.md) says what is built today.

- **Exact decimal math**: 50 significant digits inside, so `0.1 + 0.2` is `0.3`; no `eval`, its own parser.
- **Five modes**: basic, scientific (degrees, radians, gradians), programmer (8 to 64-bit, HEX/DEC/OCT/BIN, bitwise),
  function graphs, unit converter.
- **History and memory** (MC, MR, M+, M−), kept on your device.
- **Keyboard first and accessible**: every key has a shortcut, results are announced to screen readers, WCAG 2.2 AA
  in light and dark themes.
- **Works offline** as an installable PWA; nothing leaves your browser.
- **Reusable engine**: `@damreboot/calc-engine`, a typed ESM + CJS package.

## Quick start

```bash
pnpm install
pnpm dev            # http://localhost:5187
```

Requirements: Node 22 (`.nvmrc`), pnpm 11.18 (`packageManager`).

## About

The calculator started in 2025 as a three-file page (`Calculator`) and is being rebuilt as a DamReboot open-source
product. The math lives in a framework-free engine package with its own tests, so the app and anyone else can use it.

- **No server**: a static Svelte app on Firebase Hosting; history, memory and theme stay in your browser.
- **One parser everywhere**: the calculator, the graphs and the engine package read expressions the same way.

## Tech stack

|         |                                                                                  |
| ------- | -------------------------------------------------------------------------------- |
| Stack   | Svelte 5 (runes), Vite 8, TypeScript (strict), pnpm workspace                    |
| Engine  | own Pratt parser, decimal.js, BigInt (programmer mode), tsup (ESM + CJS + d.ts)  |
| UI      | plain CSS with custom properties, IBM Plex Sans and JetBrains Mono (self-hosted) |
| Graphs  | uPlot                                                                            |
| Units   | convert                                                                          |
| Tests   | Vitest, Testing Library, Playwright, axe-core                                    |
| Hosting | Firebase Hosting, GitHub Actions                                                 |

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
  src/app/                router, theme
  src/components/         header, footer, theme switch, keypad parts
  src/features/           ★ one folder per mode (calculator, programmer, graph, converter, about)
  src/lib/                pure helpers, unit-tested
  src/styles/             ★ tokens.css (both themes), base.css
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
- The app is installable and works offline (service worker, from M6): a calculator must work without a connection.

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

<p align="center"><a href="https://damreboot.pl"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/damreboot/company-dark.svg"><img src="docs/images/damreboot/company-light.svg" alt="damreboot.pl: company website" height="36"></picture></a><a href="https://www.linkedin.com/in/damian-tchorzewski-3b2388275/"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/damreboot/linkedin-dark.svg"><img src="docs/images/damreboot/linkedin-light.svg" alt="LinkedIn: let's connect" height="36"></picture></a><a href="mailto:damianchabracki@gmail.com"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/damreboot/email-dark.svg"><img src="docs/images/damreboot/email-light.svg" alt="E-mail: write to me" height="36"></picture></a></p>

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/damreboot/engineered-dark.svg"><img src="docs/images/damreboot/engineered-light.svg" alt="" height="33" align="middle"></picture> Engineered by <b>Damian Chabracki</b> (DamReboot IT)
</p>
