# Front end

The look and the rules of the web app. Tokens live in `apps/web/src/styles/tokens.css`; this page says why.

## Direction

An instrument panel: a **near-black navy** dark theme and cool **paper and navy ink** in the light theme, **cyan**
for the active and primary things (the selected mode, the first graph, the mantissa bits) and **amber** for values
and the second series (scratchpad numbers, the exponent bits, the exact decimal). Numerals are always mono. The
display stays dark in both themes. The app is called **Calqo** (`PRODUCT_NAME` in `src/lib/routes.ts`).

| Token          | Light     | Dark      | Used for                                         |
| -------------- | --------- | --------- | ------------------------------------------------ |
| `--paper`      | `#f3f6fb` | `#080d18` | page background                                  |
| `--panel`      | `#fbfcfe` | `#0c1322` | panes and cards                                  |
| `--ink`        | `#0b1324` | `#e6edf7` | text                                             |
| `--ink-soft`   | `#46546b` | `#9aa8bd` | secondary text (AA on `--paper` and `--surface`) |
| `--accent`     | `#0e7490` | `#22d3ee` | cyan: active mode, first series, primary keys    |
| `--amber`      | `#a14a06` | `#fbbf24` | amber: values, second series, exponent bits      |
| `--focus`      | `#1d4ed8` | `#fcd34d` | the focus ring (2 px, offset 2 px)               |
| `--display-bg` | `#0b1324` | `#050913` | the result display                               |

## Layout

- One mode a page; `/workbench` puts the scratchpad, the plotter and the IEEE-754 inspector in three columns from
  96rem, two from 64rem (the inspector below), one below that. The page widens to 120rem there.
- The scratchpad and graph pages and the IEEE-754 inspector take a `pane` prop: an `h2` instead of the `h1`, no
  side tools, and a title bar across the card. On the workbench every pane is a card of the same height (the row
  fills the screen from 96rem), and the plot grows to fill its card.
- The plotter: functions as chips (swatch, input, show box, remove), the tools as a footer (zoom, reset, trace and
  the Roots, Intersections and Grid switches), labels beside the marked points and a floating cursor readout on the
  plot. The labels skip any that would overlap; the full list stays under "Zeros and intersections".
- Scratchpad result chips: amber for a variable set to a plain value, cyan for one worked out from others
  (`lineTone` in `src/lib/scratchpad.ts`), neutral for the rest.
- The inspector shows the bit pattern as HEX (highlighted), OCT and BIN readouts above the bit grid; as a pane its
  value details fold away.
- The bit grid sizes itself by its own width (a container query), so it fits a pane and a full page.

## Type

- **IBM Plex Sans** (variable) for the interface, **JetBrains Mono** (variable) for the display, history and keys
  with digits: tabular figures keep columns aligned. Both are self-hosted (`@fontsource-variable/*`), so the CSP
  stays `font-src 'self'`.

## Rules

- Every control is reachable and usable with the keyboard; the focus ring is never removed.
- The result is announced politely (`aria-live="polite"`), never on every key press of the expression.
- No layout shift on input: the display has a fixed height and scales long numbers down.
- Motion is short (≤ 150 ms) and off with `prefers-reduced-motion`.
- The theme is applied before the first paint by `public/theme-init.js` (external: the CSP allows no inline script).
