// Symbolic algebra on the parser's syntax tree: derivatives with simplification, and equation solving (exact for
// polynomials up to degree 2, numeric above that and for other functions). See docs/engine.md, "Algebra".

import type { AngleUnit } from "./angle";
import type { Node } from "./ast";
import * as C from "./complex";
import { compile } from "./compile";
import { Decimal } from "./decimal";
import { CalcError } from "./errors";
import { evaluate } from "./evaluate";
import { CONSTANTS } from "./names";

/** An algebraic expression: a smaller tree than the parser's, without positions. */
export type Expr =
  | { t: "num"; v: Decimal }
  | { t: "sym"; name: string }
  | { t: "neg"; a: Expr }
  | { t: "add"; a: Expr; b: Expr }
  | { t: "sub"; a: Expr; b: Expr }
  | { t: "mul"; a: Expr; b: Expr }
  | { t: "div"; a: Expr; b: Expr }
  | { t: "pow"; a: Expr; b: Expr }
  | { t: "call"; name: string; a: Expr };

const num = (v: Decimal | number): Expr => ({ t: "num", v: new Decimal(v) });
const ZERO = num(0);
const ONE = num(1);
/** Whether `e` is the number `v`. Not a type guard: a false answer says nothing about the kind. */
const isNum = (e: Expr, v: number): boolean => e.t === "num" && e.v.eq(v);

/** Functions the derivative knows. */
const DIFFERENTIABLE = new Set([
  "sin",
  "cos",
  "tan",
  "asin",
  "acos",
  "atan",
  "sinh",
  "cosh",
  "tanh",
  "exp",
  "ln",
  "log",
  "log2",
  "sqrt",
  "cbrt",
  "abs",
]);

const fail = (node: Node, message: string): never => {
  throw new CalcError("domain", message, node.start, node.end);
};

/** The algebraic form of a parsed expression. */
export function toExpr(node: Node): Expr {
  switch (node.type) {
    case "number":
      return num(new Decimal(node.value));
    case "symbol":
      return { t: "sym", name: node.name };
    case "unary": {
      const a = toExpr(node.arg);
      if (node.op === "-") return { t: "neg", a };
      if (node.op === "+") return a;
      return { t: "call", name: node.op === "√" ? "sqrt" : "cbrt", a };
    }
    case "postfix":
      if (node.op === "%") return { t: "div", a: toExpr(node.arg), b: num(100) };
      return fail(node, "Algebra does not handle factorials");
    case "binary": {
      const a = toExpr(node.left);
      const b = toExpr(node.right);
      switch (node.op) {
        case "+":
          return { t: "add", a, b };
        case "-":
          return { t: "sub", a, b };
        case "*":
          return { t: "mul", a, b };
        case "/":
          return { t: "div", a, b };
        case "^":
          return { t: "pow", a, b };
        case "mod":
          return fail(node, "Algebra does not handle mod");
      }
      return fail(node, "Unknown operator");
    }
    case "call": {
      if (node.name === "log" && node.args.length === 2) {
        const [x, base] = node.args as [Node, Node];
        return {
          t: "div",
          a: { t: "call", name: "ln", a: toExpr(x) },
          b: { t: "call", name: "ln", a: toExpr(base) },
        };
      }
      if (!DIFFERENTIABLE.has(node.name) || node.args.length !== 1) {
        return fail(node, `Algebra does not handle ${node.name}`);
      }
      return { t: "call", name: node.name, a: toExpr(node.args[0] as Node) };
    }
    case "list":
      return fail(node, "Algebra works on single expressions, not lists");
  }
}

const has = (e: Expr, name: string): boolean => {
  switch (e.t) {
    case "num":
      return false;
    case "sym":
      return e.name === name;
    case "neg":
    case "call":
      return has(e.a, name);
    default:
      return has(e.a, name) || has(e.b, name);
  }
};

/** The derivative of `e` with respect to `x`, not yet simplified. */
function d(e: Expr, x: string): Expr {
  if (!has(e, x)) return ZERO;
  switch (e.t) {
    case "num":
      return ZERO;
    case "sym":
      return ONE;
    case "neg":
      return { t: "neg", a: d(e.a, x) };
    case "add":
      return { t: "add", a: d(e.a, x), b: d(e.b, x) };
    case "sub":
      return { t: "sub", a: d(e.a, x), b: d(e.b, x) };
    case "mul":
      return {
        t: "add",
        a: { t: "mul", a: d(e.a, x), b: e.b },
        b: { t: "mul", a: e.a, b: d(e.b, x) },
      };
    case "div":
      return {
        t: "div",
        a: {
          t: "sub",
          a: { t: "mul", a: d(e.a, x), b: e.b },
          b: { t: "mul", a: e.a, b: d(e.b, x) },
        },
        b: { t: "pow", a: e.b, b: num(2) },
      };
    case "pow": {
      if (!has(e.b, x)) {
        // Power rule: (u^n)' = n·u^(n−1)·u'
        return {
          t: "mul",
          a: { t: "mul", a: e.b, b: { t: "pow", a: e.a, b: { t: "sub", a: e.b, b: ONE } } },
          b: d(e.a, x),
        };
      }
      // General rule: (u^v)' = u^v · (v'·ln u + v·u'/u)
      return {
        t: "mul",
        a: e,
        b: {
          t: "add",
          a: { t: "mul", a: d(e.b, x), b: { t: "call", name: "ln", a: e.a } },
          b: { t: "div", a: { t: "mul", a: e.b, b: d(e.a, x) }, b: e.a },
        },
      };
    }
    case "call":
      return { t: "mul", a: outer(e.name, e.a), b: d(e.a, x) };
  }
}

/** The derivative of a function of one argument at `u`, before the chain rule. */
function outer(name: string, u: Expr): Expr {
  const call = (n: string, a: Expr): Expr => ({ t: "call", name: n, a });
  const pow = (a: Expr, b: number): Expr => ({ t: "pow", a, b: num(b) });
  const div = (a: Expr, b: Expr): Expr => ({ t: "div", a, b });
  const oneMinusSq = (sign: number): Expr =>
    sign > 0 ? { t: "sub", a: ONE, b: pow(u, 2) } : { t: "add", a: ONE, b: pow(u, 2) };
  switch (name) {
    case "sin":
      return call("cos", u);
    case "cos":
      return { t: "neg", a: call("sin", u) };
    case "tan":
      return div(ONE, pow(call("cos", u), 2));
    case "asin":
      return div(ONE, call("sqrt", oneMinusSq(1)));
    case "acos":
      return { t: "neg", a: div(ONE, call("sqrt", oneMinusSq(1))) };
    case "atan":
      return div(ONE, oneMinusSq(-1));
    case "sinh":
      return call("cosh", u);
    case "cosh":
      return call("sinh", u);
    case "tanh":
      return div(ONE, pow(call("cosh", u), 2));
    case "exp":
      return call("exp", u);
    case "ln":
      return div(ONE, u);
    case "log":
      return div(ONE, { t: "mul", a: u, b: call("ln", num(10)) });
    case "log2":
      return div(ONE, { t: "mul", a: u, b: call("ln", num(2)) });
    case "sqrt":
      return div(ONE, { t: "mul", a: num(2), b: call("sqrt", u) });
    case "cbrt":
      return div(ONE, { t: "mul", a: num(3), b: pow(call("cbrt", u), 2) });
    case "abs":
      return div(u, call("abs", u));
  }
  throw new CalcError("domain", `Algebra does not handle ${name}`);
}

// ---------------------------------------------------------------------------------------------------------------
// Simplification: sums become lists of terms with coefficients, products a coefficient and powers of factors, so
// like terms combine (x + x = 2x, x·x = x^2). Exact decimals only: 1/3 stays a fraction.

interface Term {
  coef: Decimal;
  /** The rest of the term, undefined for a pure number. */
  rest?: Expr;
}

const key = (e: Expr | undefined): string => (e ? print(e) : "");

/** Simplifies an expression: constant folding, like terms, powers of the same base. */
export function simplify(e: Expr): Expr {
  switch (e.t) {
    case "num":
    case "sym":
      return e;
    case "neg":
    case "add":
    case "sub":
      return fromTerms(terms(e));
    case "mul":
    case "div":
      return fromProduct(product(e));
    case "pow": {
      const a = simplify(e.a);
      const b = simplify(e.b);
      if (isNum(b, 0)) return ONE;
      if (isNum(b, 1)) return a;
      if (isNum(a, 0) && b.t === "num" && b.v.gt(0)) return ZERO;
      if (isNum(a, 1)) return ONE;
      if (a.t === "num" && b.t === "num" && b.v.isInteger() && b.v.abs().lte(64)) {
        const r = a.v.pow(b.v);
        if (b.v.gte(0) || exactInverse(a.v)) return num(r);
      }
      // (u^m)^n = u^(m·n) for numbers m and n.
      if (a.t === "pow" && a.b.t === "num" && b.t === "num") {
        return simplify({ t: "pow", a: a.a, b: num(a.b.v.times(b.v)) });
      }
      return { t: "pow", a, b };
    }
    case "call": {
      const a = simplify(e.a);
      if (e.name === "ln" && isNum(a, 1)) return ZERO;
      if (e.name === "ln" && a.t === "sym" && a.name === "e") return ONE;
      if (e.name === "exp" && isNum(a, 0)) return ONE;
      if ((e.name === "sin" || e.name === "tan" || e.name === "sqrt") && isNum(a, 0)) return ZERO;
      if (e.name === "cos" && isNum(a, 0)) return ONE;
      if (e.name === "ln" && a.t === "call" && a.name === "exp") return a.a;
      return { t: "call", name: e.name, a };
    }
  }
}

/** Whether 1/v has a finite decimal expansion (v = ±2^a·5^b), so dividing by it stays exact. */
function exactInverse(v: Decimal): boolean {
  if (v.isZero() || !v.isInteger()) return false;
  let n = BigInt(v.abs().toFixed(0));
  while (n % 2n === 0n) n /= 2n;
  while (n % 5n === 0n) n /= 5n;
  return n === 1n;
}

function terms(e: Expr, sign = 1): Term[] {
  switch (e.t) {
    case "neg":
      return terms(e.a, -sign);
    case "add":
      return [...terms(e.a, sign), ...terms(e.b, sign)];
    case "sub":
      return [...terms(e.a, sign), ...terms(e.b, -sign)];
  }
  const s = simplify(e);
  if (s.t === "add" || s.t === "sub" || s.t === "neg") return terms(s, sign);
  const { coef, rest } = splitCoefficient(s);
  return [{ coef: coef.times(sign), rest }];
}

/** `3x^2` → 3 and `x^2`; `5` → 5 and nothing. */
function splitCoefficient(e: Expr): Term {
  if (e.t === "num") return { coef: e.v };
  if (e.t === "neg") {
    const inner = splitCoefficient(e.a);
    return { coef: inner.coef.neg(), rest: inner.rest };
  }
  if (e.t === "mul" && e.a.t === "num") return { coef: e.a.v, rest: e.b };
  return { coef: new Decimal(1), rest: e };
}

function fromTerms(list: Term[]): Expr {
  const combined = new Map<string, Term>();
  for (const term of list) {
    const k = key(term.rest);
    const existing = combined.get(k);
    if (existing) existing.coef = existing.coef.plus(term.coef);
    else combined.set(k, { coef: term.coef, rest: term.rest });
  }
  const kept = [...combined.values()].filter((t) => !t.coef.isZero());
  // Numbers last: x^2 + 2x + 1.
  kept.sort((p, q) => Number(!p.rest) - Number(!q.rest));
  if (kept.length === 0) return ZERO;
  if (kept.length === 1 && !kept[0]?.rest) return num((kept[0] as Term).coef);
  let result: Expr | undefined;
  for (const term of kept) {
    const positive = termExpr(term.coef.abs(), term.rest);
    if (!result) result = term.coef.isNegative() ? { t: "neg", a: positive } : positive;
    else result = { t: term.coef.isNegative() ? "sub" : "add", a: result, b: positive };
  }
  return result as Expr;
}

function termExpr(coef: Decimal, rest: Expr | undefined): Expr {
  if (!rest) return num(coef);
  if (coef.eq(1)) return rest;
  return { t: "mul", a: num(coef), b: rest };
}

interface Product {
  coef: Decimal;
  /** Factors by their printed base: the base and its exponent. */
  factors: Map<string, { base: Expr; exp: Expr }>;
  /** Numeric divisors that do not divide exactly, kept as a fraction. */
  denominator: Decimal;
}

function product(e: Expr): Product {
  const p: Product = { coef: new Decimal(1), factors: new Map(), denominator: new Decimal(1) };
  collect(e, 1, p);
  return p;
}

function collect(e: Expr, sign: 1 | -1, p: Product): void {
  if (e.t === "mul") {
    collect(e.a, sign, p);
    collect(e.b, sign, p);
    return;
  }
  if (e.t === "div") {
    collect(e.a, sign, p);
    collect(e.b, sign === 1 ? -1 : 1, p);
    return;
  }
  const s = simplify(e);
  if (s.t === "mul" || s.t === "div") {
    collect(s, sign, p);
    return;
  }
  if (s.t === "num") {
    if (sign === 1) p.coef = p.coef.times(s.v);
    else if (s.v.isZero()) throw new CalcError("divide-by-zero", "Division by zero");
    else if (p.coef.mod(s.v).isZero()) p.coef = p.coef.div(s.v);
    else p.denominator = p.denominator.times(s.v);
    return;
  }
  if (s.t === "neg") {
    p.coef = p.coef.neg();
    collect(s.a, sign, p);
    return;
  }
  const base = s.t === "pow" ? s.a : s;
  const exp = s.t === "pow" ? s.b : ONE;
  const signed = sign === 1 ? exp : simplify({ t: "neg", a: exp });
  const k = key(base);
  const existing = p.factors.get(k);
  if (existing) existing.exp = simplify({ t: "add", a: existing.exp, b: signed });
  else p.factors.set(k, { base, exp: signed });
}

function fromProduct(p: Product): Expr {
  if (p.coef.isZero()) return ZERO;
  // A fraction of whole numbers: reduce it (6/4 → 3/2).
  let coef = p.coef;
  let den = p.denominator;
  if (coef.isInteger() && den.isInteger()) {
    let a = BigInt(coef.abs().toFixed(0));
    let b = BigInt(den.abs().toFixed(0));
    while (b) [a, b] = [b, a % b];
    const g = new Decimal(a.toString());
    coef = coef.div(g);
    den = den.div(g);
  }
  const top: Expr[] = [];
  const bottom: Expr[] = [];
  for (const { base, exp } of p.factors.values()) {
    if (isNum(exp, 0)) continue;
    if (exp.t === "num" && exp.v.isNegative()) {
      bottom.push(exp.v.eq(-1) ? base : { t: "pow", a: base, b: num(exp.v.neg()) });
    } else {
      top.push(isNum(exp, 1) ? base : simplify({ t: "pow", a: base, b: exp }));
    }
  }
  const negative = coef.isNegative();
  const mag = coef.abs();
  // Names and their powers before function calls: 2x * exp(x^2).
  const rank = (f: Expr) => (f.t === "sym" || (f.t === "pow" && f.a.t === "sym") ? 0 : 1);
  top.sort((p, q) => rank(p) - rank(q));
  const factors: Expr[] = mag.eq(1) && top.length ? top : [num(mag), ...top];
  const numerator = factors.reduce((acc, f) => ({ t: "mul", a: acc, b: f }));
  if (!den.eq(1)) bottom.unshift(num(den));
  let result: Expr = numerator;
  if (bottom.length) {
    const denominator = bottom.reduce((acc, f) => ({ t: "mul", a: acc, b: f }));
    result = { t: "div", a: numerator, b: denominator };
  }
  return negative ? { t: "neg", a: result } : result;
}

// ---------------------------------------------------------------------------------------------------------------
// Printing: as few brackets as the parser needs, implicit multiplication for a number before a name (3x^2).

const PRECEDENCE: Record<Expr["t"], number> = {
  add: 1,
  sub: 1,
  neg: 2,
  mul: 3,
  div: 3,
  pow: 5,
  num: 6,
  sym: 6,
  call: 6,
};

const SYMBOL_TEXT: Record<string, string> = { pi: "π", tau: "τ", phi: "φ" };

/** Writes an expression as input the parser reads back to the same tree. */
export function print(e: Expr): string {
  const wrap = (child: Expr, min: number) => {
    const text = print(child);
    const p = child.t === "num" && child.v.isNegative() ? 2 : PRECEDENCE[child.t];
    return p < min ? `(${text})` : text;
  };
  switch (e.t) {
    case "num":
      return e.v.toString();
    case "sym":
      return SYMBOL_TEXT[e.name] ?? e.name;
    case "neg":
      return `-${wrap(e.a, 3)}`;
    case "add":
      return `${print(e.a)} + ${wrap(e.b, 2)}`;
    case "sub":
      return `${print(e.a)} - ${wrap(e.b, 2)}`;
    case "mul": {
      const implicit =
        e.a.t === "num" &&
        !e.a.v.isNegative() &&
        (e.b.t === "sym" || e.b.t === "call" || (e.b.t === "pow" && e.b.a.t === "sym"));
      return implicit ? `${print(e.a)}${print(e.b)}` : `${wrap(e.a, 3)} * ${wrap(e.b, 4)}`;
    }
    case "div":
      return `${wrap(e.a, 3)} / ${wrap(e.b, 4)}`;
    case "pow":
      return `${wrap(e.a, 6)}^${wrap(e.b, 5)}`;
    case "call":
      return `${e.name}(${print(e.a)})`;
  }
}

/** The simplified derivative of a parsed expression with respect to `variable`. */
export function derivative(node: Node, variable: string): Expr {
  return simplify(d(simplify(toExpr(node)), variable.toLowerCase()));
}

// ---------------------------------------------------------------------------------------------------------------
// Solving f(x) = 0.

export interface SolveOptions {
  angle?: AngleUnit;
  /** Values of the other names in the equation. */
  scope?: Readonly<Record<string, Decimal>>;
}

export interface Solution {
  /** The roots, real ones first and in ascending order. */
  roots: C.Complex[];
  /** True when the roots were found numerically (degree ≥ 3 or not a polynomial). */
  numeric: boolean;
}

/** Search ranges of the numeric fallback for equations that are not polynomials: near zero first, then wider. */
export const NUMERIC_RANGES = [10, 100] as const;
/** At most this many roots of a periodic equation are listed, the ones nearest to zero. */
const MAX_NUMERIC_ROOTS = 12;
const MAX_DEGREE = 24;

const containsName = (node: Node, name: string): boolean => {
  switch (node.type) {
    case "number":
      return false;
    case "symbol":
      return node.name === name;
    case "unary":
    case "postfix":
      return containsName(node.arg, name);
    case "binary":
      return containsName(node.left, name) || containsName(node.right, name);
    case "call":
    case "list":
      return (node.type === "call" ? node.args : node.items).some((a) => containsName(a, name));
  }
};

/** The coefficients of a polynomial in `x`, lowest power first, or undefined when it is not one. */
function polynomial(node: Node, x: string, options: SolveOptions): Decimal[] | undefined {
  if (!containsName(node, x)) {
    return [evaluate(node, { angle: options.angle, scope: options.scope })];
  }
  switch (node.type) {
    case "symbol":
      return [new Decimal(0), new Decimal(1)];
    case "unary":
      if (node.op === "-") return polynomial(node.arg, x, options)?.map((c) => c.neg());
      if (node.op === "+") return polynomial(node.arg, x, options);
      return undefined;
    case "postfix": {
      if (node.op !== "%") return undefined;
      return polynomial(node.arg, x, options)?.map((c) => c.div(100));
    }
    case "binary": {
      const a = polynomial(node.left, x, options);
      const b = polynomial(node.right, x, options);
      switch (node.op) {
        case "+":
        case "-": {
          if (!a || !b) return undefined;
          const length = Math.max(a.length, b.length);
          return Array.from({ length }, (_, k) => {
            const p = a[k] ?? new Decimal(0);
            const q = b[k] ?? new Decimal(0);
            return node.op === "+" ? p.plus(q) : p.minus(q);
          });
        }
        case "*":
          return a && b ? multiply(a, b) : undefined;
        case "/": {
          if (!a || !b || trim(b).length !== 1) return undefined;
          const divisor = b[0] as Decimal;
          if (divisor.isZero()) throw new CalcError("divide-by-zero", "Division by zero");
          return a.map((c) => c.div(divisor));
        }
        case "^": {
          if (!a || containsName(node.right, x)) return undefined;
          const n = evaluate(node.right, { angle: options.angle, scope: options.scope });
          if (!n.isInteger() || n.isNegative() || n.gt(MAX_DEGREE)) return undefined;
          let result = [new Decimal(1)];
          for (let k = 0; k < n.toNumber(); k++) result = multiply(result, a);
          return result;
        }
      }
      return undefined;
    }
    default:
      return undefined;
  }
}

function multiply(a: Decimal[], b: Decimal[]): Decimal[] {
  const result = Array.from({ length: a.length + b.length - 1 }, () => new Decimal(0));
  a.forEach((p, i) => {
    b.forEach((q, j) => {
      result[i + j] = (result[i + j] as Decimal).plus(p.times(q));
    });
  });
  return result;
}

/** Drops zero coefficients of the highest powers. */
function trim(c: Decimal[]): Decimal[] {
  const out = [...c];
  while (out.length > 1 && (out.at(-1) as Decimal).isZero()) out.pop();
  return out;
}

/**
 * Solves `node = 0` for `variable`. Polynomials of degree 1 and 2 are solved exactly (complex roots included),
 * higher degrees with the Durand–Kerner method polished by Newton steps in 50-digit decimals; any other equation is
 * searched for real roots in [−10, 10], then in [−100, 100].
 */
export function solveEquation(node: Node, variable: string, options: SolveOptions = {}): Solution {
  const x = variable.toLowerCase();
  if (!containsName(node, x)) {
    throw new CalcError("domain", `The equation does not contain ${x}`, node.start, node.end);
  }
  const coefficients = polynomial(node, x, options);
  if (coefficients) return solvePolynomial(trim(coefficients), node);
  return { roots: numericRoots(node, x, options).map((r) => C.complex(r)), numeric: true };
}

function solvePolynomial(c: Decimal[], node: Node): Solution {
  const degree = c.length - 1;
  if (degree === 0) {
    const message = (c[0] as Decimal).isZero()
      ? "Every value solves this equation"
      : "The equation has no solution";
    throw new CalcError("domain", message, node.start, node.end);
  }
  if (degree === 1) {
    return { roots: [C.complex((c[0] as Decimal).neg().div(c[1] as Decimal))], numeric: false };
  }
  if (degree === 2) {
    const roots = C.quadratic(c[2] as Decimal, c[1] as Decimal, c[0] as Decimal, node);
    const unique =
      roots[0] &&
      roots[1] &&
      C.sub(roots[0], roots[1]).re.isZero() &&
      C.sub(roots[0], roots[1]).im.isZero()
        ? [roots[0]]
        : roots;
    return { roots: order(unique), numeric: false };
  }
  // Zero roots first: x^3 - x = x(x^2 - 1).
  let shift = 0;
  while ((c[shift] as Decimal).isZero()) shift++;
  const rest = c.slice(shift);
  const roots: C.Complex[] = shift > 0 ? [C.complex(0)] : [];
  if (rest.length - 1 <= 2 && rest.length > 1) {
    roots.push(...solvePolynomial(rest, node).roots);
    return { roots: order(roots), numeric: rest.length - 1 > 2 };
  }
  roots.push(...durandKerner(rest));
  return { roots: order(roots), numeric: true };
}

/** Real roots first, ascending; then complex ones by real part and imaginary part. */
function order(roots: C.Complex[]): C.Complex[] {
  return [...roots].sort((p, q) => {
    const pr = p.im.isZero() ? 0 : 1;
    const qr = q.im.isZero() ? 0 : 1;
    if (pr !== qr) return pr - qr;
    const byRe = p.re.comparedTo(q.re);
    return byRe !== 0 ? byRe : p.im.comparedTo(q.im);
  });
}

interface Z {
  re: number;
  im: number;
}

/** All complex roots of a polynomial (coefficients lowest power first) by simultaneous iteration. */
function durandKerner(coefficients: Decimal[]): C.Complex[] {
  const n = coefficients.length - 1;
  const lead = (coefficients[n] as Decimal).toNumber();
  const a = coefficients.map((c) => c.toNumber() / lead);
  const evalAt = (z: Z): Z => {
    let re = 1;
    let im = 0;
    for (let k = n - 1; k >= 0; k--) {
      [re, im] = [re * z.re - im * z.im + (a[k] as number), re * z.im + im * z.re];
    }
    return { re, im };
  };
  // Starting points on a circle that holds every root (Cauchy's bound), not on the real axis.
  const bound = 1 + Math.max(...a.slice(0, n).map(Math.abs));
  let z: Z[] = Array.from({ length: n }, (_, k) => ({
    re: bound * Math.cos((2 * Math.PI * k) / n + 0.4),
    im: bound * Math.sin((2 * Math.PI * k) / n + 0.4),
  }));
  for (let iteration = 0; iteration < 500; iteration++) {
    let moved = 0;
    z = z.map((zi, i) => {
      let dre = 1;
      let dim = 0;
      z.forEach((zj, j) => {
        if (i === j) return;
        const re = zi.re - zj.re;
        const im = zi.im - zj.im;
        [dre, dim] = [dre * re - dim * im, dre * im + dim * re];
      });
      const p = evalAt(zi);
      const den = dre * dre + dim * dim || 1e-300;
      const qre = (p.re * dre + p.im * dim) / den;
      const qim = (p.im * dre - p.re * dim) / den;
      moved = Math.max(moved, Math.hypot(qre, qim));
      return { re: zi.re - qre, im: zi.im - qim };
    });
    if (moved < 1e-15 * bound) break;
  }
  return z.map((root) => {
    const scale = Math.max(1, Math.hypot(root.re, root.im));
    if (Math.abs(root.im) < 1e-7 * scale) {
      return { re: polishReal(coefficients, new Decimal(root.re)), im: new Decimal(0) };
    }
    return { re: round(root.re), im: round(root.im) };
  });
}

/** Rounds a float result to 12 significant digits, the accuracy the float iteration gives. */
const round = (v: number): Decimal => new Decimal(v).toSignificantDigits(12);

/** Newton steps in 50-digit decimals; a double root (zero derivative) keeps the float estimate. */
function polishReal(c: Decimal[], start: Decimal): Decimal {
  let x = start;
  for (let k = 0; k < 60; k++) {
    let p = new Decimal(0);
    let dp = new Decimal(0);
    for (let i = c.length - 1; i >= 0; i--) {
      dp = dp.times(x).plus(p);
      p = p.times(x).plus(c[i] as Decimal);
    }
    if (dp.isZero()) break;
    const step = p.div(dp);
    x = x.minus(step);
    if (step.abs().lt("1e-45")) break;
  }
  const rounded = x.toSignificantDigits(30);
  // Integers and short decimals come out exactly: 2.000…0001 → 2.
  const nice = rounded.toSignificantDigits(15);
  return nice.minus(rounded).abs().lt("1e-25") ? nice : rounded.toSignificantDigits(15);
}

/** Real roots of any expression near zero: sign changes on a fine grid, refined by bisection. */
function numericRoots(node: Node, x: string, options: SolveOptions): Decimal[] {
  const scope: Record<string, number> = {};
  for (const [name, value] of Object.entries(options.scope ?? {})) scope[name] = value.toNumber();
  const f = compile(node, { angle: options.angle });
  const at = (v: number) => f({ ...scope, [x]: v });
  for (const range of NUMERIC_RANGES) {
    const found = scan(at, range);
    if (found.length) {
      return found
        .sort((p, q) => Math.abs(p) - Math.abs(q))
        .slice(0, MAX_NUMERIC_ROOTS)
        .sort((p, q) => p - q)
        .map((r) => new Decimal(Math.abs(r) < 1e-12 ? 0 : r).toSignificantDigits(12));
    }
  }
  const widest = NUMERIC_RANGES[NUMERIC_RANGES.length - 1];
  throw new CalcError(
    "domain",
    `No real solution found between −${widest} and ${widest}`,
    node.start,
    node.end,
  );
}

function scan(at: (v: number) => number, range: number): number[] {
  const found: number[] = [];
  const steps = 200 * range;
  const h = (2 * range) / steps;
  let prevX = -range;
  let prevY = at(prevX);
  for (let k = 1; k <= steps; k++) {
    const xk = -range + k * h;
    const yk = at(xk);
    if (prevY === 0) found.push(prevX);
    else if (Number.isFinite(prevY) && Number.isFinite(yk) && prevY * yk < 0) {
      let lo = prevX;
      let hi = xk;
      for (let i = 0; i < 80; i++) {
        const mid = (lo + hi) / 2;
        if (at(lo) * at(mid) <= 0) hi = mid;
        else lo = mid;
      }
      const root = (lo + hi) / 2;
      // A jump through a pole (tan, 1/x) changes sign too: keep only points where f is small.
      if (Math.abs(at(root)) < 1e-6 * Math.max(1, Math.abs(prevY), Math.abs(yk))) found.push(root);
    }
    prevX = xk;
    prevY = yk;
  }
  return found;
}

/** Names in an expression that are not constants, functions or given values: the candidates for the unknown. */
export function unknownNames(node: Node, known: ReadonlySet<string>): string[] {
  const names = new Set<string>();
  const walk = (n: Node) => {
    switch (n.type) {
      case "symbol":
        if (
          !known.has(n.name) &&
          !(CONSTANTS as readonly string[]).includes(n.name) &&
          n.name !== "ans" &&
          n.name !== "i"
        ) {
          names.add(n.name);
        }
        return;
      case "unary":
      case "postfix":
        walk(n.arg);
        return;
      case "binary":
        walk(n.left);
        walk(n.right);
        return;
      case "call":
        n.args.forEach(walk);
        return;
      case "list":
        n.items.forEach(walk);
        return;
      default:
        return;
    }
  };
  walk(node);
  return [...names];
}
