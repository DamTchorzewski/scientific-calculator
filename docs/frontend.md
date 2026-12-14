# Front end

The look and the rules of the web app. Tokens live in `apps/web/src/styles/tokens.css`; this page says why.

## Direction

An instrument, not a toy: warm **paper and ink** in the light theme, **graphite** in the dark theme, and one signal
**orange** for the equals key, the active mode and focus-adjacent accents. The display is always dark, like the
LCD of a real calculator, with warm digits in the dark theme.

| Token          | Light     | Dark      | Used for                                         |
| -------------- | --------- | --------- | ------------------------------------------------ |
| `--paper`      | `#f3f0e8` | `#121417` | page background                                  |
| `--ink`        | `#1b1d21` | `#ecebe6` | text                                             |
| `--ink-soft`   | `#55565a` | `#a3a5ab` | secondary text (AA on `--paper` and `--surface`) |
| `--accent`     | `#c2410c` | `#fb8a4c` | equals key, active mode underline                |
| `--focus`      | `#1d4ed8` | `#8ab4ff` | the focus ring (2 px, offset 2 px)               |
| `--display-bg` | `#1b1d21` | `#0a0b0d` | the result display                               |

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
