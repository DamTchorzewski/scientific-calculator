# Architecture

How Scientific Calculator is built and why. The reasons for each choice are in [adr/](adr/); the roadmap is in
[plan.md](plan.md), what works today in [status.md](status.md).

## The shape

A pnpm workspace with one app and one package. There is no server: the browser parses, computes, draws and stores
([ADR 0001](adr/0001-static-svelte-pwa-in-a-pnpm-workspace.md)).

```
apps/web/                  the Svelte 5 PWA
  index.html               shell; public/theme-init.js sets the theme before the first paint (no inline script)
  src/main.ts              mounts App.svelte, loads the fonts and the tokens
  src/App.svelte           skip link, header, the page of the current route, footer
  src/app/                 router.svelte.ts (History API), theme.svelte.ts (preference + system scheme)
  src/components/          AppHeader, AppFooter, BrandMark, ThemeSwitch, the keypad and display parts
  src/features/            one folder per mode: calculator, programmer, graph, converter, about
  src/lib/                 pure TypeScript (routes, theme, storage, key maps), unit-tested next to the code
  src/styles/              tokens.css (both themes), base.css
packages/engine/           @damreboot/calc-engine, framework-free, no DOM
  src/                     tokenizer, parser (Pratt), evaluate (decimal.js), compile (float), programmer (BigInt),
                           format, errors; tests next to each file
tests/e2e/                 Playwright + axe against the production build
scripts/                   postbuild size budget, Firebase deploy, health check, release packaging
firebase.json              hosting: headers, CSP, caching, SPA rewrite (also used by `vite preview`)
```

## Data flow

1. A key press or click edits the **expression** string in the mode's state (`$state`).
2. The engine **parses** it into an AST (positions kept for error messages) and **evaluates** it with decimal.js
   at 50 significant digits ([ADR 0002](adr/0002-own-pratt-parser-on-decimal-js.md)); the programmer mode uses its
   BigInt evaluator instead ([ADR 0003](adr/0003-bigint-words-for-programmer-mode.md)).
3. The result is **formatted** to 15 significant digits and written to the display, inside an `aria-live="polite"`
   region; the full value is kept as `Ans`.
4. History, memory, the angle unit and the theme are saved to `localStorage` on change; nothing is sent anywhere.

Graphs compile the AST to a `(x: number) => number` function, sample it once per pixel column into a scene and draw
that scene on a canvas or write it as SVG; zeros and intersections come from sign changes refined by bisection
([ADR 0007](adr/0007-own-canvas-renderer-for-graphs.md)). The converter multiplies exact factors evaluated by the
engine ([ADR 0008](adr/0008-own-exact-unit-table.md)). The basic and scientific modes use `calculate`, which adds
complex numbers, lists, matrices and variables on top of the decimal evaluator.

## Offline

A Vite plugin writes `dist/sw.js` after the build with every file of the build in its precache list; the cache name
is a hash of the files. The programmer, graph and converter screens are separate chunks loaded when opened, and the
service worker keeps them too, so every mode works offline after the first visit
([ADR 0009](adr/0009-own-service-worker-generated-at-build.md)).

## The engine as a package

`apps/web` resolves `@damreboot/calc-engine` to `packages/engine/src/index.ts` (Vite alias and `tsconfig` paths), so
`pnpm dev` needs no build. `pnpm build` builds the engine with tsup (ESM, CJS, d.ts) and the app with Vite
([ADR 0006](adr/0006-publish-the-engine-as-an-npm-package.md)).
