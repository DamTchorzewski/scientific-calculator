# Testing

How the tests are organised and run. When they run is in [deployment.md](deployment.md).

| Command         | Runs                                                                                                         |
| --------------- | ------------------------------------------------------------------------------------------------------------ |
| `pnpm test`     | Vitest in every workspace: `packages/engine` (node) and `apps/web` (jsdom, Testing Library for Svelte)       |
| `pnpm test:e2e` | Playwright against the production build on port 4187: projects `desktop` (1440 × 900) and `mobile` (Pixel 7) |
| `pnpm check`    | format, lint, typecheck (tsc + svelte-check), unit tests                                                     |

## Unit tests

- Next to the code: `packages/engine/src/parser.ts` → `parser.test.ts`, `apps/web/src/lib/routes.ts` → `routes.test.ts`.
- The engine is tested hardest: every operator and function, precedence and associativity, implicit multiplication,
  angle units, domain errors with positions, formatting, and the programmer mode's wrap-around.
- No network, clock or randomness.

## End-to-end tests (`tests/e2e/`)

| File                     | Proves                                                                                                                      |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `helpers.ts`             | `ROUTES`, `trackErrors(page)` (any console error, CSP included, fails), `blockExternalRequests`                             |
| `smoke.spec.ts`          | every route answers 200 with one visible `<h1>`, no errors, no request to another host, no horizontal scroll; the skip link |
| `a11y.spec.ts`           | axe, WCAG 2.2 AA, every route, light and dark                                                                               |
| `reduced-motion.spec.ts` | no running animation with `prefers-reduced-motion: reduce`                                                                  |
| `theme.spec.ts`          | the theme switch applies, survives a reload, Auto follows the system                                                        |
| `navigation.spec.ts`     | the mode switcher changes the page without a reload; back works                                                             |

| `calculator.spec.ts` | the basic and scientific screens: typing, clicking, pasting, errors, history, memory |
| `programmer.spec.ts` | four bases at once, word size wrap-around, two's complement, rotation, the bit keyboard |
| `graph.spec.ts` | zeros and intersections listed, cursor coordinates, PNG and SVG export |
| `converter.spec.ts` | both directions with swap, temperature and binary data units, copying the result |

`offline.spec.ts` arrives with the service worker (M6). The first run needs a browser:
`pnpm exec playwright install chromium`.
