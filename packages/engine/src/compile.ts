import type { AngleUnit } from "./angle";
import type { Node } from "./ast";
import { CalcError } from "./errors";
import { parse, type ParseOptions } from "./parser";

export interface CompileOptions extends ParseOptions {
  /** Unit of angles for trigonometry. Default `rad`. */
  angle?: AngleUnit;
  /** The value of `ans`. Default 0. */
  ans?: number;
}

/** A compiled expression: fast, in floating point, NaN where the decimal evaluator would throw a domain error. */
export type CompiledFunction = (scope?: Readonly<Record<string, number>>) => number;

const CONSTANTS: Readonly<Record<string, number>> = {
  pi: Math.PI,
  e: Math.E,
  tau: 2 * Math.PI,
  phi: (1 + Math.sqrt(5)) / 2,
};

const factorial = (n: number): number => {
  if (!Number.isInteger(n) || n < 0) return NaN;
  if (n > 170) return Infinity;
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
};

const gcd = (a: number, b: number): number => {
  if (!Number.isInteger(a) || !Number.isInteger(b)) return NaN;
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) [x, y] = [y, x % y];
  return x;
};

const root = (x: number, n: number): number => {
  if (n === 0) return NaN;
  if (x < 0) return Number.isInteger(n) && Math.abs(n % 2) === 1 ? -Math.pow(-x, 1 / n) : NaN;
  return Math.pow(x, 1 / n);
};

const combinations = (n: number, r: number): number => {
  if (!Number.isInteger(n) || !Number.isInteger(r) || r < 0 || r > n) return NaN;
  const k = Math.min(r, n - r);
  let result = 1;
  for (let i = 1; i <= k; i++) result = (result * (n - k + i)) / i;
  return Math.round(result);
};

type FloatFunction = (args: number[], toRad: number) => number;
const one =
  (fn: (x: number, toRad: number) => number): FloatFunction =>
  (args, toRad) =>
    fn(args[0] ?? NaN, toRad);

/** Snaps values within 1e-12 of zero to zero, so sin(180°) plots as 0. */
const snap = (x: number): number => (Math.abs(x) < 1e-12 ? 0 : x);

const FLOAT_FUNCTIONS: Readonly<Record<string, FloatFunction>> = {
  sin: one((x, k) => snap(Math.sin(x * k))),
  cos: one((x, k) => snap(Math.cos(x * k))),
  tan: one((x, k) => {
    const c = snap(Math.cos(x * k));
    return c === 0 ? NaN : Math.sin(x * k) / c;
  }),
  asin: one((x, k) => Math.asin(x) / k),
  acos: one((x, k) => Math.acos(x) / k),
  atan: one((x, k) => Math.atan(x) / k),
  sinh: one(Math.sinh),
  cosh: one(Math.cosh),
  tanh: one(Math.tanh),
  asinh: one(Math.asinh),
  acosh: one(Math.acosh),
  atanh: one((x) => (Math.abs(x) >= 1 ? NaN : Math.atanh(x))),
  sqrt: one(Math.sqrt),
  cbrt: one(Math.cbrt),
  root: (args) => root(args[0] ?? NaN, args[1] ?? NaN),
  ln: one((x) => (x <= 0 ? NaN : Math.log(x))),
  log: (args) => {
    const x = args[0] ?? NaN;
    const base = args[1] ?? 10;
    if (x <= 0 || base <= 0 || base === 1) return NaN;
    return base === 10 ? Math.log10(x) : Math.log(x) / Math.log(base);
  },
  log2: one((x) => (x <= 0 ? NaN : Math.log2(x))),
  exp: one(Math.exp),
  abs: one(Math.abs),
  floor: one(Math.floor),
  ceil: one(Math.ceil),
  round: one((x) => Math.sign(x) * Math.round(Math.abs(x))),
  sign: one(Math.sign),
  ncr: (args) => combinations(args[0] ?? NaN, args[1] ?? NaN),
  npr: (args) => {
    const n = args[0] ?? NaN;
    const r = args[1] ?? NaN;
    if (!Number.isInteger(n) || !Number.isInteger(r) || r < 0 || r > n) return NaN;
    let result = 1;
    for (let i = 0; i < r; i++) result *= n - i;
    return result;
  },
  gcd: (args) => args.reduce(gcd),
  lcm: (args) => args.reduce((a, b) => (a === 0 || b === 0 ? 0 : Math.abs(a * b) / gcd(a, b))),
  min: (args) => Math.min(...args),
  max: (args) => Math.max(...args),
  sum: (args) => args.reduce((a, b) => a + b, 0),
  count: (args) => args.length,
  mean: (args) => args.reduce((a, b) => a + b, 0) / args.length,
  median: (args) => {
    const sorted = [...args].sort((a, b) => a - b);
    const m = Math.floor(sorted.length / 2);
    return sorted.length % 2
      ? (sorted[m] ?? NaN)
      : ((sorted[m - 1] ?? NaN) + (sorted[m] ?? NaN)) / 2;
  },
  var: (args) => variance(args, 1),
  pvar: (args) => variance(args, 0),
  stdev: (args) => Math.sqrt(variance(args, 1)),
  pstdev: (args) => Math.sqrt(variance(args, 0)),
  re: one((x) => x),
  im: one(() => 0),
  conj: one((x) => x),
  arg: one((x, k) => (x < 0 ? Math.PI / k : 0)),
};

function variance(values: number[], correction: number): number {
  const n = values.length - correction;
  if (n < 1) return NaN;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return values.reduce((a, x) => a + (x - mean) ** 2, 0) / n;
}

const TO_RADIANS: Record<AngleUnit, number> = { rad: 1, deg: Math.PI / 180, grad: Math.PI / 200 };

/**
 * Compiles an expression to a floating-point function, for graphs and tables where speed matters more than the
 * last digits. Parse errors throw CalcError at compile time; evaluation never throws.
 */
export function compile(input: string | Node, options: CompileOptions = {}): CompiledFunction {
  const tree = typeof input === "string" ? parse(input, options) : input;
  const toRad = TO_RADIANS[options.angle ?? "rad"];
  const ans = options.ans ?? 0;

  const build = (node: Node): ((scope: Readonly<Record<string, number>>) => number) => {
    switch (node.type) {
      case "number": {
        const value = Number(node.value);
        return () => value;
      }
      case "symbol": {
        const name = node.name;
        if (name === "ans") return () => ans;
        const own = (scope: Readonly<Record<string, number>>) =>
          Object.hasOwn(scope, name) ? scope[name] : undefined;
        const constant = Object.hasOwn(CONSTANTS, name) ? CONSTANTS[name] : undefined;
        if (constant !== undefined) return (scope) => own(scope) ?? constant;
        return (scope) => own(scope) ?? NaN;
      }
      case "unary": {
        const arg = build(node.arg);
        switch (node.op) {
          case "-":
            return (s) => -arg(s);
          case "+":
            return arg;
          case "√":
            return (s) => Math.sqrt(arg(s));
          case "∛":
            return (s) => Math.cbrt(arg(s));
        }
        break;
      }
      case "postfix": {
        const arg = build(node.arg);
        return node.op === "!" ? (s) => factorial(arg(s)) : (s) => arg(s) / 100;
      }
      case "binary": {
        const l = build(node.left);
        const r = build(node.right);
        switch (node.op) {
          case "+":
            return (s) => l(s) + r(s);
          case "-":
            return (s) => l(s) - r(s);
          case "*":
            return (s) => l(s) * r(s);
          case "/":
            return (s) => {
              const d = r(s);
              return d === 0 ? NaN : l(s) / d;
            };
          case "mod":
            return (s) => {
              const a = l(s);
              const b = r(s);
              return b === 0 ? NaN : ((a % b) + Math.abs(b)) % Math.abs(b);
            };
          case "^":
            return (s) => {
              const base = l(s);
              const exponent = r(s);
              if (base < 0 && !Number.isInteger(exponent)) {
                const n = 1 / exponent;
                return Math.abs(n - Math.round(n)) < 1e-9 ? root(base, Math.round(n)) : NaN;
              }
              return Math.pow(base, exponent);
            };
        }
        break;
      }
      case "list":
        return () => NaN;
      case "call": {
        const fn = Object.hasOwn(FLOAT_FUNCTIONS, node.name)
          ? FLOAT_FUNCTIONS[node.name]
          : undefined;
        if (!fn) {
          throw new CalcError(
            "unknown-name",
            `Unknown function “${node.name}”`,
            node.start,
            node.end,
          );
        }
        const args = node.args.map(build);
        return (s) =>
          fn(
            args.map((a) => a(s)),
            toRad,
          );
      }
    }
    throw new CalcError("syntax", "Unsupported expression");
  };

  const run = build(tree);
  return (scope = {}) => {
    const value = run(scope);
    return Number.isFinite(value) ? value : NaN;
  };
}
