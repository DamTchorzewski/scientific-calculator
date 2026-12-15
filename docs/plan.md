# Calqo plan

Roadmap from the old three-file page to the public `v1.0.0`, written on 2026-12-14. Each architecture choice is an
ADR in [adr/](adr/); what works today is in [status.md](status.md). Standards: `reops/standards/` (above all
`open-source.md`, `git.md`, `workflows.md`, `testing.md`, `accessibility.md`).

## Product

**Calqo** (repository `scientific-calculator`) is an open-source calculator that runs in the browser and offline: exact decimal results
(0.1 + 0.2 = 0.3), a real expression parser instead of `eval`, a scientific, a programmer (64-bit) and a graphing mode,
and a unit converter, all keyboard-driven and accessible. Its engine is published on its own as an npm package.

- Repository: `scientific-calculator` (renamed from `Calculator` on 2026-12-14, history kept), MIT, holder
  DamReboot IT Damian Chabracki, private until `v1.0.0`.
- About: `Open-source scientific calculator PWA: exact decimal math, programmer mode, function graphs and unit
conversion, offline in your browser.`
- Topics: `calculator`, `scientific-calculator`, `svelte`, `svelte5`, `typescript`, `pwa`, `offline-first`,
  `expression-parser`, `pratt-parser`, `decimal`, `bigint`, `graphing-calculator`, `unit-converter`, `open-source`.
- Competes with: the Windows and macOS calculators, Google's calculator, Desmos (graphs), web calculators full of ads.
  The edge: exact decimals, one app for all five modes, works offline, no ads or tracking, full keyboard and
  screen-reader support, and an engine others can reuse.
- Live demo: `scientific-calculator.damreboot.pl` on Firebase Hosting (headers are needed: CSP, caching of the
  service worker).

## Scope of v1.0

Everything below is in `v1.0.0`; each line names the milestone that builds it.

**Basic and scientific** (M1, M2)

- Full precedence, nested brackets, constants π, e, φ; `n!`, `abs`, percent.
- `sin cos tan`, their inverses and hyperbolic versions, in degrees, radians or gradians.
- `ln`, `log` (base 10), `log(x, n)` (any base), any root `root(x, n)`; results in normal, scientific (`1.2e5`) or
  engineering (`120e3`, exponent a multiple of 3) notation.
- `Ans` and user variables: `x = 12`, then `2x + 5` gives 29; variables are listed and kept on this device.
- Complex numbers `a+bi`: `i`, `(2+3i)(1-i)`, `sqrt(-4) = 2i` in complex mode, `abs`, `arg`, `conj`, `re`, `im`.
- Quadratic solver `quad(a, b, c)`: both roots, real or complex.
- Statistics on a list: `mean`, `median`, `stdev` (sample), `pstdev` (population), `var`, `sum`, `count`.
- Matrices up to 6×6: `[[1,2],[3,4]]`, `+ − ×`, scalar product, powers, `det`, `inv`, `transpose`.
- Decimal separator of the locale: `,` in Polish, `.` in English, the numpad separator key types the right one.

**Programmer** (M1, M3)

- HEX, DEC, OCT and BIN of the value shown together; QWORD, DWORD, WORD, BYTE; signed or unsigned (two's
  complement), all on `BigInt`.
- `AND OR XOR NOT NAND NOR`, `<<`, `>>`, `ROL`, `ROR` (rotate within the word).
- A clickable bit keyboard: one button per bit of the word, flipping it changes the value.
- IEEE-754 inspector (M8): float64 or float32, a clickable sign/exponent/mantissa bit grid, ±1 ulp, the exact stored
  decimal, the rounding error, big- and little-endian bytes.

**Math scratchpad and symbolic tools** (M8)

- One calculation a line with live results in a CodeMirror 6 editor: variables, comments, `total`, `ans`.
- Units (`5 km + 300 m`, `2 GiB in MB`), currencies (`netto = 12000 PLN`, `netto in EUR`), sentence percentages
  (`15% of 4500`, `20% off 80`, `100 + 23%`).
- `solve(x^2 - 5x + 6 = 0)` (polynomials exactly, other equations numerically), `diff(x^3)`, `linsolve`.
- Currency rates offline: a dated NBP table ships with the build (`scripts/update-rates.mjs`); one button fetches
  today's table from api.nbp.pl, and nothing about the user is sent.

**Workbench and look** (M8)

- `/workbench`: the scratchpad, the plotter and the IEEE-754 inspector side by side on a wide screen, stacked on a
  narrow one.
- Near-black navy, cyan and amber accents, mono numerals; light theme with the same accents at AA contrast.
- The app is called **Calqo** in the UI, the manifest, the README and the docs (`PRODUCT_NAME`); the repository,
  package and URL names stay `scientific-calculator`.

**Graphs** (M4)

- Several functions at once, each in its own colour; zoom (wheel, pinch, buttons) and pan (drag, arrow keys).
- Coordinates under the cursor, a keyboard trace (M8); zeros and intersections found automatically and listed.
- Export of the graph as PNG and SVG.

**Unit converter** (M5)

- Length, mass, temperature, time, speed, data (B, KB, MB, GB and KiB, MiB, GiB), area, volume, energy, pressure.
- Swap of the two units, copy of the result.

**Everyday use** (M2, M6)

- History: click to insert the expression or the result, pin entries, export as CSV or TXT, clear.
- Memory MC, MR, M+, M−, MS with a list of stored values.
- Full keyboard control with visible shortcuts, `Ctrl+V` pastes an expression.
- Syntax errors highlighted live in the input, at the exact position.
- The result in an `aria-live="polite"` region; WCAG 2.2 AA in light and dark themes.
- Installable PWA that works offline.

**Killer features**

1. **Exact decimal math** with 50 significant digits inside and a clean 15-digit display.
2. **One app for all modes**: scientific with complex numbers, matrices and statistics, programmer, graphs, units.
3. **`@damreboot/calc-engine`**: the parser and evaluator as a typed ESM + CJS package with no `eval`.

**Not in v1.0**: full computer algebra (simplification, integrals), live streaming currency rates, accounts and sync
(ideas for `1.x`).

## Architecture

```
apps/web/                 the Svelte 5 PWA (Vite)
  src/app/                router (History API), theme, shell state
  src/components/         shared UI: header, keys, display, theme switch
  src/features/           calculator (basic + scientific), programmer, graph, converter, about
  src/lib/                pure helpers (routes, theme, storage, key maps), unit-tested
packages/engine/          @damreboot/calc-engine: tokenizer, Pratt parser, decimal evaluator, float compiler for
                          plots, BigInt programmer evaluator, formatter (framework-free, no DOM)
tests/e2e/                Playwright + axe (desktop + mobile, light + dark)
```

The web app imports the engine's source through an alias (no build step in development); the published package is
built with tsup.

## Milestones

Each milestone is one working branch; several milestones may share one pull request into `develop` to save CI runs
(`standards/git.md`). A release PR to `main` and a tag follow on the owner's word.

| #   | Branch                 | Delivers                                                                                                                                                                                                                                                                         | Done when                                                                                        |
| --- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| M0  | `chore/bootstrap`      | pnpm workspace, ESLint, Prettier, husky, commitlint, Vitest, Playwright + axe, CI/deploy/weekly/release workflows, community files, docs, ADRs, app shell                                                                                                                        | `pnpm check` and `pnpm test:e2e` green; plan and ADRs merged                                     |
| M1  | `feat/engine`          | tokenizer, Pratt parser, decimal evaluator, functions and constants, angle modes, errors with positions, formatter, float compiler, BigInt programmer evaluator, tsup build                                                                                                      | > 200 unit tests; 0.1 + 0.2 = 0.3; ESM + CJS + d.ts build                                        |
| M2  | `feat/calculator`      | engine: assignments and variables, ENG notation, complex numbers, quadratic solver, statistics, 2×2/3×3 matrices; UI: basic and scientific keypads, display with live error highlight, keyboard map and paste, locale separator, history (insert, pin, export), memory with list | engine tests for each new feature; e2e types, clicks and pastes                                  |
| M3  | `feat/programmer-mode` | engine `rol`/`ror`; UI: four bases side by side, word sizes, signed/unsigned, bitwise keys, clickable bit keyboard                                                                                                                                                               | engine tests for wrap-around, rotation, two's complement; e2e                                    |
| M4  | `feat/function-graphs` | canvas graphs of several functions in colours, zoom and pan, cursor coordinates, zeros and intersections, PNG and SVG export                                                                                                                                                     | unit tests of root finding; e2e draws `sin(x)` and lists its zeros                               |
| M5  | `feat/unit-converter`  | unit table for ten categories, swap, copy, locale separator                                                                                                                                                                                                                      | unit tests of the unit table; e2e converts both ways                                             |
| M6  | `feat/pwa-offline`     | service worker, manifest, icons, offline cache, update prompt                                                                                                                                                                                                                    | e2e reloads offline and calculates                                                               |
| M7  | `chore/launch`         | performance and a11y pass, README, docs, engine ready to publish, `v1.0.0`                                                                                                                                                                                                       | `open-source.md` launch checklist complete                                                       |
| M8  | `feat/workbench`       | IEEE-754 inspector, solve/diff/linsolve, math scratchpad (CodeMirror 6) with units, currencies and percentages, offline NBP rates, graph trace, three-pane workbench, navy/cyan/amber look, the Calqo name                                                                       | unit tests for each engine and scratchpad feature; e2e and axe on `/workbench` and `/scratchpad` |

## Gaps against the standards (review of 2026-12-14)

A pass over `reops/standards` and the owner's feature list after M5. Each gap names the milestone that closes it.

| Gap                                                                                                                         | Standard                | Closed in |
| --------------------------------------------------------------------------------------------------------------------------- | ----------------------- | --------- |
| `.env.example` lacks the three-line comment per name; `FIREBASE_SERVICE_ACCOUNT` and `SSL_MIN_DAYS` are read but not listed | `env.md`                | M6        |
| no service worker, manifest or icons; no offline e2e test; no update prompt                                                 | plan M6                 | M6        |
| every mode is in the first bundle; graphs, programmer and converter should load on demand                                   | `performance.md`        | M6        |
| README without the banner, badge row, hero GIF and comparison table of an open-source product                               | `open-source.md`        | M7        |
| no `docs/images/social-preview.png` (1280 × 640, `tools/readme-images`), no hero GIF                                        | `open-source.md`        | M7        |
| the engine has no npm README, `private: true` and no `publishConfig`; publishing is an owner step                           | ADR 0006                | M7        |
| labels for the issue forms and the changelog not created                                                                    | `open-source.md`        | M7        |
| history not yet scanned for secrets (`gitleaks detect` or `git grep` over `git rev-list --all`)                             | `env.md`, `security.md` | M7        |
| Lighthouse (Performance ≥ 95, the rest 100) not yet measured on the production build                                        | `performance.md`        | M7        |
| `chore(release): v1.0.0` with `CHANGELOG.md`; the release PR and tag wait for the owner's word                              | `open-source.md`        | M7        |

## Risks

| Risk                                                  | Answer                                                                                   |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| trigonometry in decimals shows `1e-50` instead of `0` | results within 1e-40 of zero snap to zero; degrees are reduced exactly before converting |
| ambiguous input (`2π`, `sin 2x`, `-2^2`)              | documented precedence in [engine.md](engine.md), each case unit-tested                   |
| graph sampling is slow on the decimal evaluator       | graphs use a compiled float function from the same AST                                   |
| a stale service worker serves an old app              | HTML and `sw.js` are `no-cache`; the app shows "update available" and reloads on request |

## Owner steps

Firebase project and the DNS record for `scientific-calculator.damreboot.pl`, GitHub settings, publishing the engine
to npm, switching to public at the launch: all in [repository.md](repository.md).
