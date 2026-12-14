# @damreboot/calc-engine

The expression parser and evaluator of [Scientific Calculator](https://github.com/DamTchorzewski/scientific-calculator):
exact decimal math (decimal.js, 50 significant digits), complex numbers, lists and matrices, statistics, a 64-bit
programmer mode on `BigInt`, and a fast float compiler for graphs. No `eval`, no DOM, typed ESM + CJS.

```bash
npm install @damreboot/calc-engine
```

```ts
import {
  calculate,
  compile,
  evaluate,
  evaluateProgrammer,
  format,
  formatValue,
} from "@damreboot/calc-engine";

format(evaluate("0.1 + 0.2")); // "0.3"
format(evaluate("sin(30)", { angle: "deg" })); // "0.5"
formatValue(calculate("(2+3i)(1-i)").value); // "5 + i"
formatValue(calculate("quad(1, 2, 5)").value); // "[-1 + 2i, -1 - 2i]"
formatValue(calculate("det([[1, 2], [3, 4]])").value); // "-2"
calculate("x = 12").assigned; // "x": keep the value and pass it back in `scope`
evaluateProgrammer("0xFF and 0b1010 rol 1", { wordSize: 8, signed: false }); // 20n
const f = compile("x^2 - 1", { variables: ["x"] });
f({ x: 3 }); // 8
```

Errors are `CalcError` with a `code` (`syntax`, `unknown-name`, `domain`, `divide-by-zero`, `overflow`) and the
`start`/`end` position of the cause in the input, for highlighting.

The full language (precedence, functions, notation, programmer operators) is in
[docs/engine.md](https://github.com/DamTchorzewski/scientific-calculator/blob/main/docs/engine.md).

MIT © DamReboot IT Damian Chabracki
