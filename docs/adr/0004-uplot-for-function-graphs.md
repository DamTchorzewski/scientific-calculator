# Draw function graphs with uPlot fed by our own sampler

Status: superseded by 0007
Date: 2026-12-14

## Context

The graph mode plots several `f(x)` with pan and zoom and shows values at the cursor. The two candidates were
`function-plot` and `uPlot`.

## Decision

**uPlot** (MIT, about 50 kB, canvas). The app samples each function itself with the engine's compiled float function
(adaptively more points where the curve bends), splits the line at discontinuities (`tan`, `1/x`) by inserting gaps,
and gives uPlot the arrays. Pan and zoom recompute the samples for the new range.

## Consequences

- One parser for the calculator and the graphs: what you type means the same thing in both.
- Canvas drawing stays smooth with thousands of points; a text table of sampled values gives screen readers the
  data.
- Axes through the origin and the grid are drawn by our own uPlot hooks.

## Alternatives considered

- **function-plot**: made for exactly this, but brings several d3 modules and its own expression
  evaluator, so the same input could mean something else in the graph than in the calculator; SVG slows down with
  many points.
- **Own canvas renderer**: smallest, but axes, ticks, cursor and zoom are a lot of code to maintain.
