# Scientific Calculator plan

Roadmap from the old three-file page to the public `v1.0.0`, written on 2026-12-14. Each architecture choice is an
ADR in [adr/](adr/); what works today is in [status.md](status.md). Standards: `reops/standards/` (above all
`open-source.md`, `git.md`, `workflows.md`, `testing.md`, `accessibility.md`).

## Product

**Scientific Calculator** is an open-source calculator that runs in the browser and offline: exact decimal results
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

**Must-have**

1. Basic and scientific modes: brackets, precedence, `sin cos tan` and inverses, hyperbolic, `ln log √ ∛ x^y x! %`,
   constants π, e; degrees, radians and gradians; `Ans`.
2. History (click to reuse, clear) and memory (MC, MR, M+, M−), kept between visits on this device.
3. Full keyboard control with visible shortcuts; the result in an `aria-live="polite"` region; WCAG 2.2 AA in light
   and dark themes.
4. Installable PWA that works offline.

**Killer features**

1. **Exact decimal math** with 50 significant digits inside and a clean 15-digit display.
2. **Programmer mode**: 8/16/32/64-bit signed or unsigned words on `BigInt`, HEX/DEC/OCT/BIN side by side, bitwise
   `AND OR XOR NOT NAND NOR << >>`, two's complement.
3. **Function graphs**: several `f(x)` at once, pan and zoom, values at the cursor, same parser as the calculator.
4. **Unit converter**: length, mass, volume, area, temperature, time, speed, data, pressure, energy.
5. **`@damreboot/calc-engine`**: the parser and evaluator as a typed ESM + CJS package with no `eval`.

**Not in v1.0**: symbolic algebra, equation solving, matrices, complex numbers, currency rates (they need a server),
accounts and sync (ideas for `1.x`).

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

Each milestone is one working branch and one pull request into `develop` (`standards/git.md`); a release PR to `main`
and the tag `v0.<n>.0` follow on the owner's word.

| #   | Branch                 | Delivers                                                                                                                                                  | Done when                                                    |
| --- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| M0  | `chore/bootstrap`      | pnpm workspace, ESLint, Prettier, husky, commitlint, Vitest, Playwright + axe, CI/deploy/weekly/release workflows, community files, docs, ADRs, app shell | `pnpm check` and `pnpm test:e2e` green; plan and ADRs merged |
| M1  | `feat/engine`          | tokenizer, Pratt parser, decimal evaluator, functions and constants, angle modes, errors with positions, formatter, float compiler, tsup build            | > 200 unit tests; 0.1 + 0.2 = 0.3; ESM + CJS + d.ts build    |
| M2  | `feat/calculator-ui`   | basic and scientific modes: display, keypad, keyboard map, history, memory, `aria-live` result, angle switch                                              | e2e types and clicks expressions; axe clean light and dark   |
| M3  | `feat/programmer-mode` | BigInt evaluator, word sizes, signed/unsigned, four bases side by side, bitwise keys, bit toggles                                                         | engine tests for wrap-around and two's complement; e2e       |
| M4  | `feat/function-graphs` | uPlot graphs of several functions, pan/zoom, cursor values, errors per function                                                                           | e2e draws `sin(x)` and reads a cursor value                  |
| M5  | `feat/unit-converter`  | `convert`-based converter, categories, swap, precision                                                                                                    | unit tests of the unit table; e2e converts both ways         |
| M6  | `feat/pwa-offline`     | `vite-plugin-pwa`, manifest, icons, offline cache, update prompt                                                                                          | e2e reloads offline and calculates                           |
| M7  | `chore/launch`         | performance and a11y pass, README with hero GIF, social preview, docs, engine ready to publish, `v1.0.0`                                                  | `open-source.md` launch checklist complete                   |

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
