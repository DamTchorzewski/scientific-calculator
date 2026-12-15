# Parse expressions with our own Pratt parser and evaluate them with decimal.js

Status: accepted
Date: 2026-12-14

## Context

A calculator must never run what the user types as code, must respect precedence and brackets, and should give the
answers people expect from paper: `0.1 + 0.2 = 0.3`, `1/3*3 = 1`, `sin(180°) = 0`. Binary floating point gives
`0.30000000000000004`.

## Decision

- A hand-written **tokenizer and Pratt (top-down operator precedence) parser** produce an AST with source positions.
  Binding powers: `+ −` < `× ÷ mod` and implicit multiplication < prefix `−`, function application without brackets
  < `^` (right-associative) < postfix `!` `%`. So `-2^2 = -4`, `2^3^2 = 512`, `2π = 6.28…`.
- The AST is evaluated with **decimal.js** at 50 significant digits; the display rounds to 15. Trigonometry reduces
  degrees exactly, and results within `1e-40` of zero snap to zero.
- The same AST compiles to a plain `number` function for graphs (speed over exactness there).
- Errors are typed (`syntax`, `unknown-name`, `domain`, `divide-by-zero`, `overflow`) with the position of the cause.

## Consequences

- No `eval`, no `Function`, so the CSP keeps `script-src 'self'`.
- The precedence rules are ours to document and test ([engine.md](../engine.md)).
- decimal.js adds about 32 kB minified, loaded with the app.

## Alternatives considered

- **math.js**: complete, but about 170 kB, its own precedence choices, and BigNumber mode is opt-in per call.
- **Shunting-yard**: equally correct; Pratt handles prefix, postfix and implicit multiplication more readably.
- **big.js**: smaller, but has no `sin`, `ln` or `exp`.
