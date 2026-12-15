# Convert units with the convert library

Status: superseded by 0008
Date: 2026-12-14

## Context

The converter needs correct factors for many units, including affine ones (temperature), and type safety.

## Decision

Use **`convert`** (MIT, tree-shakeable, typed, no dependencies). The app keeps its own list of categories and the
units shown in each, with labels; `convert` does the arithmetic. Results are formatted by the engine's formatter, so
they look like the calculator's.

## Consequences

- No conversion factors to maintain; a unit test checks every listed unit converts to its base unit and back.
- `convert` works in floating point: the converter shows up to 12 significant digits, enough for unit conversion.
- Currencies are out of scope (they need live rates from a server).

## Alternatives considered

- **convert-units**: unmaintained since 2021, not typed.
- **math.js units**: large for this one feature.
- **Own factor table**: easy to get wrong and tedious to extend.
