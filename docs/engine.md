# Engine: `@damreboot/calc-engine`

The expression language and the API of the engine in `packages/engine`. Why it is built this way:
[ADR 0002](adr/0002-own-pratt-parser-on-decimal-js.md), [ADR 0003](adr/0003-bigint-words-for-programmer-mode.md),
[ADR 0006](adr/0006-publish-the-engine-as-an-npm-package.md). Built in milestone M1 ([plan.md](plan.md)); the tests
next to each file in `packages/engine/src` are the executable version of this page.

## Numbers

`42`, `3.14`, `.5`, `1e10`, `1.2E-3`. Results are exact decimals with 50 significant digits; `format` rounds to 15 for
display and writes values from 10^15 up or below 10^-7 as `1.5e20` or `1.2e-8`, which the parser reads back.
Transcendental results (roots, logarithms, trigonometry) are rounded to 40 digits and values within 1e-40 of zero
become 0, so `sin(π) = 0` and `cbrt(27) = 3`.

## Operators, from loosest to tightest

| Binding        | Operators                                                  | Notes                                     |
| -------------- | ---------------------------------------------------------- | ----------------------------------------- |
| additive       | `+` `-` (also `−`)                                         | left-associative                          |
| multiplicative | `*` `/` (also `×` `·` `÷`), `mod`, implicit multiplication | `2π`, `3(4+1)`, `(1+2)(3+4)`, `2sin(30)`  |
| prefix         | `-x`, `+x`, `√x`, a function without brackets (`sin 30`)   | `-2^2 = -4`; `sin 30 = sin(30)`; `√4 = 2` |
| power          | `^` (also `**`), `²`, `³`                                  | right-associative: `2^3^2 = 2^9 = 512`    |
| postfix        | `!` (factorial), `%` (divide by 100)                       | `5! = 120`, `50% = 0.5`, `3!^2 = 36`      |

Two number literals in a row (`2 3`) are an error, not a product.

## Functions and constants

- Trigonometry in the chosen angle unit (`deg`, `rad`, `grad`): `sin cos tan asin acos atan`, hyperbolic
  `sinh cosh tanh asinh acosh atanh` (not affected by the angle unit).
- `n!` for whole numbers up to 20000; `sqrt` (`√`), `cbrt` (`∛`), `root(x, n)` (real odd roots of negatives), `ln`, `log` (base 10), `log(x, b)` (base `b`), `log2`, `exp`, `abs`,
  `floor`, `ceil`, `round`, `sign`, `nCr(n, r)`, `nPr(n, r)`, `gcd`, `lcm`, `min`, `max`.
- Constants: `pi` / `π`, `e`, `tau` / `τ`, `phi` / `φ`; `ans` is the previous result when the caller passes it.
- Other spellings: `arcsin arccos arctan`, `lg` (log), `sgn`, `comb` (nCr), `perm` (nPr). Names are case-insensitive.
- An unknown name made of known ones is split: `pix` with a variable `x` is `pi·x`, `sinx` is `sin(x)`.
- `parse(input, { autoCloseBrackets: true })` closes brackets left open at the end, like a pocket calculator.

## Values: complex numbers, lists, matrices, variables

`calculate(input, options)` is `evaluate` with more kinds of values. It returns `{ value, assigned? }` where
`value` is a `Value`: `{ kind: "number" }`, `{ kind: "complex", re, im }`, `{ kind: "list", items }` or
`{ kind: "matrix", rows }`. `formatValue(value, { notation, separator })` writes it back as valid input.

- **Variables**: `x = 12` returns `assigned: "x"`; the caller keeps the value and passes it back in `scope`, then
  `2x + 5` is 29. Built-in names (`pi`, `e`, `i`, `ans`, functions, `mod`) cannot be assigned.
- **Complex numbers**: `i` is the imaginary unit, `(2+3i)(1-i) = 5 + i`. `+ − × ÷ ^`, `abs`, `arg` (in the angle
  unit), `conj`, `re`, `im`, `sqrt`, `exp`, `ln`, `log`, `root` work on them; other functions are real only. With
  `complex: true`, real input that has no real result gives a complex one: `sqrt(-4) = 2i`, `ln(-1) = πi`.
- **Quadratic equations**: `quad(a, b, c)` lists the roots of a·x² + b·x + c, real or complex: `quad(1, 2, 5)` is
  `[-1 + 2i, -1 - 2i]`.
- **Statistics**: `sum count mean median var pvar stdev pstdev min max` take numbers, lists or matrices:
  `mean([2, 4, 9]) = 5`. `var` and `stdev` are of a sample (n − 1), `pvar` and `pstdev` of a population (n).
- **Lists**: `[1, 2, 3]`; `+ −` element by element, `× ÷` by a number.
- **Matrices** up to 6×6: `[[1, 2], [3, 4]]`; `+ − ×`, a number times a matrix, `M^n` for a whole `n` (`M^-1` is
  the inverse), `det`, `inv`, `transpose`. Determinants are exact for decimal entries.

`evaluate` and `compile` stay real-only: a list, a matrix or `quad` there is a `domain` error (`NaN` in `compile`).

## Notation

`format(value, { notation })`: `auto` (default) as above, `scientific` always `1.2345e4`, `engineering` an exponent
that is a multiple of 3, `12.345e3`.

## Errors

`CalcError` with `code` and the `start`/`end` position of the cause in the input:

| Code             | Example                                                      |
| ---------------- | ------------------------------------------------------------ |
| `syntax`         | `2+`, `(1`, `2 3`                                            |
| `unknown-name`   | `foo(2)`                                                     |
| `domain`         | `sqrt(-1)`, `ln(0)`, `asin(2)`, `tan(90)` in degrees, `2.5!` |
| `divide-by-zero` | `1/0`, `5 mod 0`                                             |
| `overflow`       | `10^(10^20)`, `100000!`                                      |

## Programmer mode

`evaluateProgrammer(input, { wordSize: 8 | 16 | 32 | 64, signed, base: 2 | 8 | 10 | 16 })` returns a `bigint`
wrapped to the word. Numbers are read in `base` unless prefixed (`0x`, `0o`, `0b`). Operators, loosest first:
`|` `or` `nor` · `^` `xor` · `&` `and` `nand` · `<<` `>>` · `+` `-` · `*` `/` `%` `mod` · prefix `-` `~` `not`.
`formatProgrammer(value, base, options)` writes the word's two's complement bits for bases 2, 8 and 16.

## API

```ts
import { evaluate, format, compile, parse, CalcError } from "@damreboot/calc-engine";

format(evaluate("0.1 + 0.2")); // "0.3"
format(evaluate("sin(30)", { angle: "deg" })); // "0.5"
const f = compile("x^2 - 1", { variables: ["x"] }); // (scope) => number, for graphs
f({ x: 3 }); // 8
```

`compile` never throws while evaluating: a domain error or overflow gives `NaN`, which graphs draw as a gap.
Names are looked up as own properties only, so `constructor` or `__proto__` never reach `Object.prototype`.
