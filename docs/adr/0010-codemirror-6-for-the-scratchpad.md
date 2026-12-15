# CodeMirror 6 for the scratchpad editor, the math in our own engine

Status: accepted
Date: 2026-12-15

## Context

The math scratchpad (M8) is a line editor: many lines, each evaluated on its own, with a results column aligned to
the lines, undo, line numbers, selection, IME and mobile input, and screen-reader support. A `<textarea>` with an
overlay cannot align a column to wrapped lines or colour numbers without a second, fragile layer. The scratchpad
also needs symbolic algebra (`solve`, `diff`), currency rates and units.

## Decision

- **Editor**: CodeMirror 6, only `@codemirror/state`, `@codemirror/view` and `@codemirror/commands` (history and
  the default keymap). No language package: a small `ViewPlugin` colours comments, numbers, words and currency
  codes, and a `StateField` draws each line's result as a widget at its end. Tab is not captured (WCAG 2.1.2).
- **Lazy**: the scratchpad is its own chunk, loaded only on `/scratchpad` (about 98 kB gzip with CodeMirror), so the
  first screen's budget does not change.
- **Math stays ours**: `solve`, `diff`, `linsolve` and the IEEE-754 decoding are in `@damreboot/calc-engine`
  (exact decimals, no `eval`); units reuse the converter's exact table (ADR 0008); rates come from the NBP's public
  API, bundled at build and refreshed on request.

## Consequences

- A real editor (undo, selection, IME, mobile) with a results column that stays aligned to wrapped lines.
- `@codemirror/commands` pulls `@codemirror/language` and Lezer in as dependencies; tree-shaking keeps most of it
  out, the chunk is the largest of the app but lazy.
- The results inside the editor are `aria-hidden`; the page keeps a visually hidden list of every line's result and
  a polite status line for the line with the cursor.

## Alternatives considered

- **Textarea with an overlay**: no extra bytes, but misaligned results on wrapped lines and no syntax colouring
  without duplicating the text layout.
- **Monaco**: several hundred kB more and weak on mobile.
- **math.js or nerdamer for algebra**: 150–700 kB, floating point, and a second parser that reads input differently
  from the calculator's; a polynomial solver and a derivative with simplification fit in about 600 lines of our own.
- **A paid or keyed rates API**: the NBP (and the ECB at build time) publish reference rates without a key.
