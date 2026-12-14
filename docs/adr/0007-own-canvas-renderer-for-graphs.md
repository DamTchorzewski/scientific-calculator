# Draw graphs with our own canvas renderer and export the same scene as SVG

Status: accepted
Date: 2026-12-14

## Context

[ADR 0004](0004-uplot-for-function-graphs.md) chose uPlot. The owner's feature list then added zeros and
intersections marked on the graph, pinch zoom on phones and an export to **PNG and SVG**. uPlot draws on a canvas
only (no SVG output) and is built around time series with one x array shared by all series.

## Decision

- `apps/web/src/lib/plot.ts` turns the functions, the viewport and the colours into a **scene** (grid, axes, tick
  labels, one path per continuous piece of each curve, markers) in pixels. The same scene is drawn to a `<canvas>`
  for the screen and PNG, and written as a standalone SVG document for the SVG export.
- Sampling uses the engine's compiled float function; a path is split where the function is undefined or jumps
  (poles of `tan`, `1/x`).
- `apps/web/src/lib/roots.ts` finds zeros and intersections by sign changes on a fine grid, refined by bisection;
  a sign change across a pole is rejected.
- Pan with the pointer or arrow keys, zoom with the wheel, pinch or `+`/`-`; coordinates under the cursor are shown
  as text.

## Consequences

- No graph dependency: the entry bundle stays inside the budget, and the PNG and SVG show exactly what is on
  screen.
- Axis, tick and sampling code is ours to maintain; it is unit-tested (`plot.test.ts`, `roots.test.ts`).
- The canvas is described for screen readers by a text summary and the list of zeros and intersections.

## Alternatives considered

- **uPlot** (ADR 0004): no SVG export, shared x array, its own interaction model to fight for pinch and keys.
- **function-plot**: SVG output, but several d3 modules and its own expression evaluator.
