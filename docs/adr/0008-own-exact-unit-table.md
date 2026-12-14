# Convert units with our own exact table evaluated by the engine

Status: accepted
Date: 2026-12-14

## Context

[ADR 0005](0005-convert-library-for-units.md) chose the `convert` library. The owner's list asks for ten categories
including binary data units (KiB, MiB, GiB next to kB, MB, GB) and results that agree with the calculator. `convert`
works in floating point, so `0.1 ft` in metres shows binary noise unless it is rounded away.

## Decision

- `apps/web/src/lib/units.ts` holds the table: each category lists its units with a **factor written as an exact
  expression** of the base unit (`1609.344`, `1000/3600`, `0.45359237*9.80665/0.0254^2`), taken from the legal
  definitions (international yard and pound, US gallon, standard gravity).
- The engine evaluates each factor once with 50 digits; a conversion is `value × from ÷ to` in decimals.
  Temperatures convert through kelvin with their offsets.
- The value field accepts an expression (`5*12`) and the locale's decimal separator.

## Consequences

- Exact results (`1 mi = 1.609344 km`, `100 °C = 212 °F`) with no extra dependency.
- Adding a unit is one line; `units.test.ts` checks every unit converts to the base and back, and known pairs.
- The factors are ours to get right; the test names each source value.

## Alternatives considered

- **convert** (ADR 0005): floating point, and binary data units would need our own table anyway.
- **math.js units**: large for one feature.
