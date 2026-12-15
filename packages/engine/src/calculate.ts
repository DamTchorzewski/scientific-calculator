import type { AngleUnit } from "./angle";
import type { Node } from "./ast";
import * as C from "./complex";
import { Decimal, toDecimal, type DecimalInput } from "./decimal";
import { CalcError } from "./errors";
import { CONSTANT_VALUES, realBinary, realCall, realPostfix, realUnary } from "./evaluate";
import { format, type FormatOptions } from "./format";
import { fromRadians, type CallSite } from "./functions";
import * as M from "./matrix";
import { CONSTANTS, isFunctionName, KEYWORDS } from "./names";
import { parse, type ParseOptions } from "./parser";
import { derivative, print, solveEquation } from "./symbolic";
import { tokenize } from "./tokenizer";

/** Commands with their own syntax (an equation), handled before parsing. */
const ALGEBRA_COMMANDS = ["solve", "diff", "derivative"];

/** The result of `calculate`: a real number, a complex number, a list or a matrix. */
export type Value =
  | { kind: "number"; value: Decimal }
  | { kind: "complex"; re: Decimal; im: Decimal }
  | { kind: "list"; items: Value[] }
  | { kind: "matrix"; rows: Decimal[][] }
  /** A symbolic result, such as the derivative `3x^2`: text the parser reads back. */
  | { kind: "expression"; text: string };

export interface CalculateOptions extends Omit<ParseOptions, "variables"> {
  /** Unit of angles for trigonometry. Default `rad`. */
  angle?: AngleUnit;
  /** The previous result, read by `ans`. Default 0. */
  ans?: Value | DecimalInput;
  /** Values of variables; their names become known to the parser. */
  scope?: Readonly<Record<string, Value | DecimalInput>>;
  /**
   * Give complex results where real math has none: `sqrt(-4) = 2i`, `ln(-1) = πi`. Default false, so those are
   * errors. Expressions that use `i` are complex either way.
   */
  complex?: boolean;
}

export interface CalculateResult {
  value: Value;
  /** The variable that `x = …` assigned, lower case; the caller stores `value` under it. */
  assigned?: string;
  /** For `solve(…)`: the unknown solved for; `value` is then the list of its roots. */
  solvedFor?: string;
  /** True when the roots were found numerically (polynomials above degree 2, other functions). */
  approximate?: boolean;
}

const RESERVED = new Set(["ans", "i", ...CONSTANTS, ...ALGEBRA_COMMANDS]);

/** Whether a name can hold a value: not a function, constant, keyword, `ans` or `i`. */
export function isAssignableName(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    /^[a-z_][a-z0-9_]*$/.test(lower) &&
    !RESERVED.has(lower) &&
    !KEYWORDS.has(lower) &&
    !isFunctionName(lower)
  );
}

const ASSIGNMENT = /^(\s*)([A-Za-z_][A-Za-z0-9_]*)(\s*)=(?!=)/;

/**
 * Evaluates an expression or an assignment (`x = 12`) with complex numbers, lists and matrices. Real arithmetic
 * is the same as `evaluate`'s. Throws CalcError with positions in `input`.
 */
export function calculate(input: string, options: CalculateOptions = {}): CalculateResult {
  const match = ASSIGNMENT.exec(input);
  if (!match) return run(input, options, 0);
  const name = (match[2] as string).toLowerCase();
  const nameStart = (match[1] as string).length;
  if (!isAssignableName(name)) {
    throw new CalcError(
      "syntax",
      `“${name}” is a built-in name and cannot hold a value`,
      nameStart,
      nameStart + name.length,
    );
  }
  const offset = match[0].length;
  const body = input.slice(offset);
  if (body.trim() === "") {
    throw new CalcError("syntax", "“=” needs a value after it", offset - 1, offset);
  }
  const result = run(body, options, offset);
  if (result.value.kind === "expression") {
    throw new CalcError(
      "domain",
      "A variable holds a value, not an expression",
      offset,
      input.length,
    );
  }
  return { ...result, assigned: name };
}

function run(input: string, options: CalculateOptions, offset: number): CalculateResult {
  const scope: Record<string, Value> = {};
  for (const [name, value] of Object.entries(options.scope ?? {})) {
    scope[name.toLowerCase()] = toValue(value);
  }
  const context: Context = {
    angle: options.angle ?? "rad",
    ans: toValue(options.ans ?? 0),
    scope,
    complex: options.complex ?? false,
  };
  try {
    const command = algebraCommand(input);
    if (command) return algebra(command, input, context, options);
    const tree = parse(input, {
      autoCloseBrackets: options.autoCloseBrackets,
      variables: [...Object.keys(scope), "i"],
    });
    return { value: simplify(evaluateValue(tree, context)) };
  } catch (error) {
    if (error instanceof CalcError && offset > 0) {
      throw new CalcError(error.code, error.message, error.start + offset, error.end + offset);
    }
    throw error;
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Algebra: solve(equation[, unknown]) and diff(expression[, variable[, at]]). They take an equation, which the
// expression parser has no syntax for, so they are recognised here before parsing.

const ALGEBRA = /^(\s*)(solve|diff|derivative)\s*\(/i;

interface AlgebraCommand {
  name: "solve" | "diff";
  /** The arguments: text and where it starts in the input. */
  args: { text: string; start: number }[];
}

/** `solve(…)` or `diff(…)` taking the whole input, split into its top-level arguments. */
function algebraCommand(input: string): AlgebraCommand | undefined {
  const match = ALGEBRA.exec(input);
  if (!match) return undefined;
  const open = match[0].length - 1;
  let depth = 0;
  let close = -1;
  const commas: number[] = [];
  for (let k = open; k < input.length; k++) {
    const c = input[k];
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") {
      depth--;
      if (depth === 0) {
        close = k;
        break;
      }
    } else if ((c === "," || c === ";") && depth === 1) commas.push(k);
  }
  if (close === -1) {
    throw new CalcError("syntax", "A bracket is not closed", open, open + 1);
  }
  if (input.slice(close + 1).trim() !== "") {
    throw new CalcError(
      "syntax",
      `${(match[2] as string).toLowerCase()}(…) must be the whole line`,
      close + 1,
      input.length,
    );
  }
  const bounds = [open, ...commas, close];
  const args = bounds.slice(0, -1).map((b, k) => ({
    text: input.slice(b + 1, bounds[k + 1]),
    start: b + 1,
  }));
  const name = (match[2] as string).toLowerCase() === "solve" ? "solve" : "diff";
  return { name, args };
}

/** Parses a piece of the input, with error positions in the whole input. */
function parseAt(text: string, start: number, variables: string[]): Node {
  try {
    return parse(text, { variables });
  } catch (error) {
    if (error instanceof CalcError) {
      throw new CalcError(error.code, error.message, error.start + start, error.end + start);
    }
    throw error;
  }
}

function algebra(
  command: AlgebraCommand,
  input: string,
  context: Context,
  options: CalculateOptions,
): CalculateResult {
  const { name, args } = command;
  const max = name === "solve" ? 2 : 3;
  const first = args[0];
  if (!first || first.text.trim() === "" || args.length > max) {
    throw new CalcError(
      "syntax",
      name === "solve"
        ? "solve takes an equation and, if needed, the unknown: solve(x^2 = 4, x)"
        : "diff takes an expression, the variable and a point: diff(x^3, x, 2)",
      0,
      input.length,
    );
  }
  const variableArg = args[1];
  let variable: string;
  if (variableArg) {
    variable = variableArg.text.trim().toLowerCase();
    if (!/^[a-z_][a-z0-9_]*$/.test(variable) || !isAssignableName(variable)) {
      throw new CalcError(
        "syntax",
        "The second argument is the name of the unknown",
        variableArg.start,
        variableArg.start + variableArg.text.length,
      );
    }
  } else {
    variable = guessUnknown(first.text, first.start, context);
  }
  const known = Object.keys(context.scope).filter((k) => k !== variable);
  const numbers: Record<string, Decimal> = {};
  for (const k of known) {
    const v = context.scope[k] as Value;
    if (v.kind === "number") numbers[k] = v.value;
  }
  const variables = [...known, variable];

  if (name === "solve") {
    const parts = splitEquation(first.text, first.start);
    const left = parseAt(parts[0].text, parts[0].start, variables);
    let tree = left;
    if (parts[1]) {
      const right = parseAt(parts[1].text, parts[1].start, variables);
      tree = { type: "binary", op: "-", left, right, start: left.start, end: right.end };
    }
    const solution = solveEquation(tree, variable, { angle: context.angle, scope: numbers });
    return {
      value: { kind: "list", items: solution.roots.map(fromComplex) },
      solvedFor: variable,
      approximate: solution.numeric,
    };
  }

  if (first.text.includes("=")) {
    const at = first.start + first.text.indexOf("=");
    throw new CalcError("syntax", "diff takes an expression, not an equation", at, at + 1);
  }
  const tree = parseAt(first.text, first.start, variables);
  const text = print(derivative(tree, variable));
  const point = args[2];
  if (!point) return { value: { kind: "expression", text } };
  const where = run(point.text, options, point.start).value;
  if (where.kind !== "number") {
    throw new CalcError(
      "domain",
      "The point must be a real number",
      point.start,
      point.start + point.text.length,
    );
  }
  return calculate(text, { ...options, scope: { ...numbers, [variable]: where.value } });
}

/** `lhs = rhs` split at its one top-level `=`; no `=` means `lhs = 0`. */
function splitEquation(
  text: string,
  start: number,
): [{ text: string; start: number }, { text: string; start: number }?] {
  const positions = [...text.matchAll(/=/g)].map((m) => m.index);
  if (positions.length === 0) return [{ text, start }];
  if (positions.length > 1) {
    const second = start + (positions[1] as number);
    throw new CalcError("syntax", "An equation has one “=”", second, second + 1);
  }
  const at = positions[0] as number;
  const left = text.slice(0, at);
  const right = text.slice(at + 1);
  if (left.trim() === "" || right.trim() === "") {
    throw new CalcError(
      "syntax",
      "“=” needs an expression on both sides",
      start + at,
      start + at + 1,
    );
  }
  return [
    { text: left, start },
    { text: right, start: start + at + 1 },
  ];
}

/** The one name in the text that has no value: what to solve for or differentiate by. `x` when there is none. */
function guessUnknown(text: string, start: number, context: Context): string {
  const names = new Set<string>();
  for (const token of tokenize(text.replace(/=/g, " "))) {
    if (token.type !== "name") continue;
    const n = token.value;
    if (isFunctionName(n) || KEYWORDS.has(n) || RESERVED.has(n)) continue;
    if (Object.hasOwn(context.scope, n)) continue;
    names.add(n);
  }
  if (names.size > 1) {
    throw new CalcError(
      "syntax",
      `Say which name to use: …, ${[...names][0] as string})`,
      start,
      start + text.length,
    );
  }
  return [...names][0] ?? "x";
}

interface Context {
  angle: AngleUnit;
  ans: Value;
  scope: Readonly<Record<string, Value>>;
  complex: boolean;
}

const real = (value: Decimal): Value => ({ kind: "number", value });
const fromComplex = (z: C.Complex): Value =>
  z.im.isZero() ? real(z.re) : { kind: "complex", re: z.re, im: z.im };

function toValue(input: Value | DecimalInput): Value {
  if (typeof input === "object" && "kind" in input) return input;
  return real(toDecimal(input));
}

/** A complex result with no imaginary part is a real number. */
function simplify(value: Value): Value {
  if (value.kind === "complex") {
    if (!value.re.isFinite() || !value.im.isFinite()) {
      throw new CalcError("overflow", "The result is too large");
    }
    return value.im.isZero() ? real(value.re) : value;
  }
  if (value.kind === "list") return { kind: "list", items: value.items.map(simplify) };
  return value;
}

const fail = (site: CallSite, message: string): never => {
  throw new CalcError("domain", message, site.start, site.end);
};

function asReal(value: Value, site: CallSite, what: string): Decimal {
  if (value.kind === "number") return value.value;
  if (value.kind === "complex") return fail(site, `${what} works on real numbers only`);
  return fail(site, `${what} needs a number, not a ${value.kind}`);
}

function asComplex(value: Value, site: CallSite, what: string): C.Complex {
  if (value.kind === "number") return { re: value.value, im: new Decimal(0) };
  if (value.kind === "complex") return value;
  return fail(site, `${what} needs a number, not a ${value.kind}`);
}

/** All the real numbers in the arguments, lists and matrices unpacked: for statistics. */
function flatten(values: Value[], site: CallSite, what: string): Decimal[] {
  return values.flatMap((v) => {
    if (v.kind === "list") return flatten(v.items, site, what);
    if (v.kind === "matrix") return v.rows.flat();
    return [asReal(v, site, what)];
  });
}

/** Real math, and the complex answer when real math has none and complex results are on. */
function realOrComplex(context: Context, realFn: () => Decimal, complexFn: () => C.Complex): Value {
  try {
    return real(realFn());
  } catch (error) {
    if (context.complex && error instanceof CalcError && error.code === "domain") {
      return fromComplex(complexFn());
    }
    throw error;
  }
}

function evaluateValue(node: Node, context: Context): Value {
  switch (node.type) {
    case "number":
      return real(new Decimal(node.value));
    case "symbol": {
      if (node.name === "ans") return context.ans;
      if (Object.hasOwn(context.scope, node.name)) return context.scope[node.name] as Value;
      if (Object.hasOwn(CONSTANT_VALUES, node.name)) {
        return real(CONSTANT_VALUES[node.name] as Decimal);
      }
      if (node.name === "i") return { kind: "complex", re: new Decimal(0), im: new Decimal(1) };
      throw new CalcError("unknown-name", `Unknown name “${node.name}”`, node.start, node.end);
    }
    case "list":
      return list(
        node.items.map((item) => evaluateValue(item, context)),
        node,
      );
    case "unary": {
      const arg = evaluateValue(node.arg, context);
      if (node.op === "√") return call("sqrt", [arg], node, context);
      if (arg.kind === "number") return real(realUnary(node.op, arg.value, node, context.angle));
      if (node.op === "+") return arg;
      if (node.op === "-") return negate(arg);
      return real(asReal(arg, node, "∛"));
    }
    case "postfix": {
      const arg = evaluateValue(node.arg, context);
      if (arg.kind === "number") return real(realPostfix(node.op, arg.value, node));
      if (node.op === "!") return real(asReal(arg, node, "Factorial"));
      return binary("/", arg, real(new Decimal(100)), node, context);
    }
    case "binary":
      return binary(
        node.op,
        evaluateValue(node.left, context),
        evaluateValue(node.right, context),
        node,
        context,
      );
    case "call":
      return call(
        node.name,
        node.args.map((arg) => evaluateValue(arg, context)),
        node,
        context,
      );
  }
}

/** A list literal: rows of numbers of one length make a matrix, anything else stays a list. */
function list(items: Value[], site: CallSite): Value {
  if (items.every((item) => item.kind === "list")) {
    const rows = items.map((item) => item.items.map((x) => asReal(x, site, "A matrix entry")));
    const width = rows[0]?.length ?? 0;
    if (rows.some((row) => row.length !== width)) {
      fail(site, "Every row of a matrix needs the same number of entries");
    }
    if (rows.length > M.MAX_MATRIX_SIZE || width > M.MAX_MATRIX_SIZE) {
      fail(site, `Matrices are limited to ${M.MAX_MATRIX_SIZE}×${M.MAX_MATRIX_SIZE}`);
    }
    return { kind: "matrix", rows };
  }
  if (items.some((item) => item.kind === "list" || item.kind === "matrix")) {
    fail(site, "A list cannot mix numbers and lists");
  }
  return { kind: "list", items };
}

function negate(value: Value): Value {
  switch (value.kind) {
    case "number":
      return real(value.value.neg());
    case "complex":
      return { kind: "complex", re: value.re.neg(), im: value.im.neg() };
    case "list":
      return { kind: "list", items: value.items.map(negate) };
    case "matrix":
      return { kind: "matrix", rows: M.scale(value.rows, new Decimal(-1)) };
    case "expression":
      throw new CalcError("domain", "An expression is not a number");
  }
}

type BinaryOp = Extract<Node, { type: "binary" }>["op"];

function binary(op: BinaryOp, left: Value, right: Value, node: CallSite, context: Context): Value {
  const site = node as Node;
  if (left.kind === "number" && right.kind === "number") {
    if (op !== "^") return real(realBinary(op, left.value, right.value, site));
    return realOrComplex(
      context,
      () => realBinary(op, left.value, right.value, site),
      () => C.pow(C.complex(left.value), C.complex(right.value), node),
    );
  }
  const scalar = (v: Value) => v.kind === "number" || v.kind === "complex";
  if (scalar(left) && scalar(right)) {
    const a = asComplex(left, node, op);
    const b = asComplex(right, node, op);
    switch (op) {
      case "+":
        return fromComplex(C.add(a, b));
      case "-":
        return fromComplex(C.sub(a, b));
      case "*":
        return fromComplex(C.mul(a, b));
      case "/":
        return fromComplex(C.div(a, b, node));
      case "^":
        return fromComplex(C.pow(a, b, node));
      case "mod":
        return fail(node, "mod works on real numbers only");
    }
  }
  if (left.kind === "matrix" || right.kind === "matrix") return matrixBinary(op, left, right, node);
  // Lists: element by element with another list of the same length, or with one number.
  if (left.kind === "list" && right.kind === "list") {
    if (op !== "+" && op !== "-") fail(node, `“${op}” does not work on two lists`);
    if (left.items.length !== right.items.length) fail(node, "The lists have different lengths");
    return {
      kind: "list",
      items: left.items.map((x, k) => binary(op, x, right.items[k] as Value, node, context)),
    };
  }
  if (left.kind === "list") {
    return { kind: "list", items: left.items.map((x) => binary(op, x, right, node, context)) };
  }
  if (right.kind === "list" && op === "*") {
    return { kind: "list", items: right.items.map((x) => binary(op, left, x, node, context)) };
  }
  return fail(node, `“${op}” does not work on these values`);
}

function matrixBinary(op: BinaryOp, left: Value, right: Value, site: CallSite): Value {
  const matrix = (rows: Decimal[][]): Value => ({ kind: "matrix", rows });
  if (left.kind === "matrix" && right.kind === "matrix") {
    if (op === "+") return matrix(M.add(left.rows, right.rows, site));
    if (op === "-") return matrix(M.sub(left.rows, right.rows, site));
    if (op === "*") return matrix(M.mul(left.rows, right.rows, site));
    return fail(site, `“${op}” does not work on two matrices`);
  }
  if (left.kind === "matrix" && right.kind === "number") {
    if (op === "*") return matrix(M.scale(left.rows, right.value));
    if (op === "/") {
      if (right.value.isZero()) {
        throw new CalcError("divide-by-zero", "Division by zero", site.start, site.end);
      }
      return matrix(M.scale(left.rows, new Decimal(1).div(right.value)));
    }
    if (op === "^") return matrix(M.power(left.rows, right.value, site));
  }
  if (left.kind === "number" && right.kind === "matrix" && op === "*") {
    return matrix(M.scale(right.rows, left.value));
  }
  return fail(site, `“${op}” does not work on a matrix and this value`);
}

const STATISTICS = new Set([
  "sum",
  "count",
  "mean",
  "median",
  "var",
  "pvar",
  "stdev",
  "pstdev",
  "min",
  "max",
  "gcd",
  "lcm",
]);

function call(name: string, args: Value[], node: Node, context: Context): Value {
  const first = args[0] as Value;
  if (STATISTICS.has(name)) {
    const values = flatten(args, node, name);
    if (values.length === 0) fail(node, `${name} needs at least one value`);
    if ((name === "gcd" || name === "lcm") && values.length < 2) {
      fail(node, `${name} needs at least two values`);
    }
    return real(realCall(name, values, context.angle, node));
  }
  switch (name) {
    case "quad": {
      const [a, b, c] = args.map((v) => asReal(v, node, "quad"));
      return {
        kind: "list",
        items: C.quadratic(a as Decimal, b as Decimal, c as Decimal, node).map(fromComplex),
      };
    }
    case "det":
      return real(M.det(asMatrix(first, node, name), node));
    case "inv":
      if (first.kind !== "matrix") return binary("/", real(new Decimal(1)), first, node, context);
      return { kind: "matrix", rows: M.inverse(first.rows, node) };
    case "transpose":
      return { kind: "matrix", rows: M.transpose(asMatrix(first, node, name)) };
    case "linsolve": {
      // A·x = b for a square A: x = A⁻¹·b, as a list.
      const a = asMatrix(first, node, name);
      const second = args[1] as Value;
      const b =
        second.kind === "list"
          ? second.items.map((v) => [asReal(v, node, name)])
          : asMatrix(second, node, name);
      const column = b.length === 1 && a.length > 1 ? M.transpose(b) : b;
      if (column.length !== a.length || column.some((row) => row.length !== 1)) {
        fail(node, "linsolve needs b with one entry per row of A");
      }
      const x = M.mul(M.inverse(a, node), column, node);
      return { kind: "list", items: x.map((row) => real(row[0] as Decimal)) };
    }
  }
  if (first.kind === "complex") return complexCall(name, args, node, context);
  if (args.some((a) => a.kind === "complex")) {
    if (name === "log" || name === "root") return complexCall(name, args, node, context);
  }
  const reals = args.map((a) => asReal(a, node, name));
  const realFn = () => realCall(name, reals, context.angle, node);
  switch (name) {
    case "sqrt":
    case "ln":
    case "log":
    case "root":
      return realOrComplex(context, realFn, () => {
        const value = complexCall(name, args, node, context);
        return asComplex(value, node, name);
      });
  }
  return real(realFn());
}

function asMatrix(value: Value, site: CallSite, what: string): Decimal[][] {
  if (value.kind === "matrix") return value.rows;
  if (value.kind === "list") return [value.items.map((x) => asReal(x, site, what))];
  return fail(site, `${what} needs a matrix like [[1, 2], [3, 4]]`);
}

/** Functions of complex numbers; the rest of the functions are real only. */
function complexCall(name: string, args: Value[], node: Node, context: Context): Value {
  const z = asComplex(args[0] as Value, node, name);
  switch (name) {
    case "re":
      return real(z.re);
    case "im":
      return real(z.im);
    case "conj":
      return fromComplex(C.conj(z));
    case "abs":
      return real(C.abs(z));
    case "arg":
      return real(fromRadians(C.arg(z), context.angle));
    case "sqrt":
      return fromComplex(C.sqrt(z));
    case "exp":
      return fromComplex(C.exp(z));
    case "ln":
      return fromComplex(C.ln(z, node));
    case "log": {
      const base = args[1] ? asComplex(args[1], node, name) : C.complex(10);
      return fromComplex(C.tidy(C.div(C.ln(z, node), C.ln(base, node), node)));
    }
    case "root": {
      const n = asComplex(args[1] as Value, node, name);
      return fromComplex(C.tidy(C.pow(z, C.div(C.complex(1), n, node), node)));
    }
  }
  return fail(node, `${name} works on real numbers only`);
}

export interface FormatValueOptions extends FormatOptions {
  /** Text between list items and matrix entries. Default `", "`. */
  separator?: string;
}

/** Writes a value for display; the output is valid input for `calculate` (with the default separator). */
export function formatValue(value: Value, options: FormatValueOptions = {}): string {
  const separator = options.separator ?? ", ";
  switch (value.kind) {
    case "number":
      return format(value.value, options);
    case "complex": {
      const imAbs = value.im.abs();
      const imText = imAbs.eq(1) ? "i" : `${format(imAbs, options)}i`;
      if (value.re.isZero()) return value.im.isNegative() ? `-${imText}` : imText;
      return `${format(value.re, options)} ${value.im.isNegative() ? "-" : "+"} ${imText}`;
    }
    case "list":
      return `[${value.items.map((item) => formatValue(item, options)).join(separator)}]`;
    case "matrix":
      return `[${value.rows
        .map((row) => `[${row.map((x) => format(x, options)).join(separator)}]`)
        .join(separator)}]`;
    case "expression":
      return value.text;
  }
}
