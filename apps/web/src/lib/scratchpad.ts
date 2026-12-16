// The math scratchpad: every line is evaluated on its own, top to bottom, with the variables of the lines above.
// Numbers can carry a unit or a currency (`12000 PLN`, `5 km`), `in`/`to` converts (`netto in EUR`), and
// `15% of 4500`, `20% off 80`, `8% on 100` and `100 + 23%` read like a sentence. Plain math goes to the engine.

import {
  calculate,
  CalcError,
  Decimal,
  evaluate,
  format,
  formatValue,
  isAssignableName,
  parse,
  type AngleUnit,
  type Node,
  type Value,
} from "@damreboot/calc-engine";
import { hasCurrency, rateOf, type RateTable } from "./currency";
import { CATEGORIES } from "./units";

/** A unit a scratchpad number can carry: a physical unit or a currency. */
export interface SheetUnit {
  /** The dimension: a unit category id (`length`) or `currency`. */
  dim: string;
  /** The symbol shown after the number: `km`, `PLN`. */
  symbol: string;
  /** Size in the dimension's base unit (metres, PLN per unit). */
  factor: Decimal;
}

/** The value of a line or a variable. */
export type SheetValue =
  | { kind: "quantity"; value: Decimal; unit?: SheetUnit }
  /** Anything else the engine gives: a list, a matrix, a complex number, a derivative. */
  | { kind: "value"; value: Value };

export type LineResult =
  | { kind: "empty" }
  | { kind: "comment" }
  | {
      kind: "value";
      value: SheetValue;
      /** The text of the result column. */
      display: string;
      /** The variable the line set, if any. */
      assigned?: string;
    }
  | { kind: "error"; message: string };

export interface SheetOptions {
  rates: RateTable;
  angle?: AngleUnit;
}

/** Names that read as words, not units: they would shadow common variable names or keywords. */
const NOT_UNITS = new Set(["a", "in", "min", "c", "f", "k"]);
/** Extra spellings of units. */
const ALIASES: Record<string, string> = {
  mins: "min",
  minute: "min",
  minutes: "min",
  sec: "s",
  hour: "h",
  hours: "h",
  day: "d",
  days: "d",
  inch: "in",
  inches: "in",
  kmh: "kmh",
};

interface UnitEntry {
  dim: string;
  symbol: string;
  factor: Decimal;
}

/** Every unit of the converter's table but temperature (an offset, not a factor), by lower-case name. */
const UNITS: ReadonlyMap<string, UnitEntry> = (() => {
  const map = new Map<string, UnitEntry>();
  for (const category of CATEGORIES) {
    if (category.id === "temperature") continue;
    for (const unit of category.units) {
      const name = unit.id.toLowerCase();
      if (map.has(name)) continue; // `ms` stays the millisecond, not the metre per second
      map.set(name, { dim: category.id, symbol: unit.symbol, factor: evaluate(unit.factor) });
    }
  }
  for (const [alias, target] of Object.entries(ALIASES)) {
    for (const category of CATEGORIES) {
      const unit = category.units.find((u) => u.id.toLowerCase() === target);
      if (unit && category.id !== "temperature") {
        map.set(alias, { dim: category.id, symbol: unit.symbol, factor: evaluate(unit.factor) });
      }
    }
  }
  for (const name of NOT_UNITS) if (!ALIASES[name]) map.delete(name);
  return map;
})();

const sheetError = (message: string, node?: Node): CalcError =>
  new CalcError("domain", message, node?.start ?? 0, node?.end ?? 0);

/** Finds a unit or currency by name: sheet variables win, so `t = 5` makes `t` a number. */
function unitOf(name: string, options: SheetOptions): SheetUnit | undefined {
  const lower = name.toLowerCase();
  if (/^[a-z]{3}$/.test(lower) && hasCurrency(options.rates, lower)) {
    return { dim: "currency", symbol: lower.toUpperCase(), factor: rateOf(options.rates, lower) };
  }
  const unit = UNITS.get(lower);
  return unit ? { ...unit } : undefined;
}

const scalar = (value: Decimal): SheetValue => ({ kind: "quantity", value });

/** Converts a quantity into another unit of the same dimension. */
function convertTo(q: SheetValue, unit: SheetUnit, node?: Node): SheetValue {
  if (q.kind !== "quantity") throw sheetError("Only numbers can be converted", node);
  if (!q.unit) return { kind: "quantity", value: q.value, unit };
  if (q.unit.dim !== unit.dim) {
    throw sheetError(`${q.unit.symbol} cannot be converted to ${unit.symbol}`, node);
  }
  return { kind: "quantity", value: q.value.times(q.unit.factor).div(unit.factor), unit };
}

/** Splits text at the last top-level occurrence of a word (outside brackets). */
function splitAtWord(text: string, words: readonly string[]): [string, string, number] | undefined {
  const pattern = new RegExp(`\\s(${words.join("|")})\\s`, "gi");
  let found: [string, string, number] | undefined;
  for (const match of text.matchAll(pattern)) {
    const at = match.index;
    const before = text.slice(0, at);
    const depth = (before.match(/[([]/g)?.length ?? 0) - (before.match(/[)\]]/g)?.length ?? 0);
    if (depth === 0) found = [before, text.slice(at + match[0].length), at + match[0].length];
  }
  return found;
}

interface Context {
  options: SheetOptions;
  vars: Map<string, SheetValue>;
  ans?: SheetValue;
  /** The values of the lines above in the current block (since the last empty line or comment). */
  block: SheetValue[];
}

/** Evaluates every line of a sheet. */
export function evaluateSheet(lines: readonly string[], options: SheetOptions): LineResult[] {
  const context: Context = { options, vars: new Map(), block: [] };
  return lines.map((line) => {
    const result = evaluateLine(line, context);
    if (result.kind === "value") {
      context.ans = result.value;
      context.block.push(result.value);
      if (result.assigned) context.vars.set(result.assigned, result.value);
    } else if (result.kind !== "error") {
      context.block = [];
    }
    return result;
  });
}

/** The line without its comment: `//` or `#` to the end. */
export function stripComment(line: string): string {
  const at = line.search(/\/\/|#/);
  return at === -1 ? line : line.slice(0, at);
}

function evaluateLine(line: string, context: Context): LineResult {
  if (line.trim() === "") return { kind: "empty" };
  const code = stripComment(line);
  if (code.trim() === "") return { kind: "comment" };
  try {
    let body = code;
    let assigned: string | undefined;
    const assignment = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=(?!=)/.exec(code);
    if (assignment && !/^\s*(solve|diff|derivative)\s*\(/i.test(code)) {
      const name = (assignment[1] as string).toLowerCase();
      if (!isAssignableName(name) || name === "total") {
        throw sheetError(`“${name}” is a built-in name and cannot hold a value`);
      }
      assigned = name;
      body = code.slice(assignment[0].length);
      if (body.trim() === "") throw sheetError("“=” needs a value after it");
    }
    const { value, display } = evaluateBody(body.trim(), context);
    if (assigned && value.kind === "value" && value.value.kind === "expression") {
      throw sheetError("A variable holds a value, not an expression");
    }
    return { kind: "value", value, display, ...(assigned ? { assigned } : {}) };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid line";
    return { kind: "error", message };
  }
}

function evaluateBody(text: string, context: Context): { value: SheetValue; display: string } {
  // solve(…) and diff(…): the engine's own commands.
  if (/^(solve|diff|derivative)\s*\(/i.test(text)) {
    const result = calculate(text, { angle: context.options.angle, scope: engineScope(context) });
    const value = fromEngine(result.value);
    if (result.solvedFor && result.value.kind === "list") {
      const roots = result.value.items.map((v) => formatValue(v)).join(", ");
      return { value, display: `${result.approximate ? "≈ " : ""}${result.solvedFor} = ${roots}` };
    }
    return { value, display: show(value) };
  }
  // `… in EUR`, `… to km`, `… as GiB`
  const conversion = splitAtWord(text, ["in", "to", "as"]);
  if (conversion) {
    const target = conversion[1].trim();
    const unit = /^[A-Za-z][A-Za-z0-9]*$/.test(target)
      ? unitOf(target, context.options)
      : undefined;
    if (unit) {
      const value = convertTo(evaluateBody(conversion[0].trim(), context).value, unit);
      return { value, display: show(value) };
    }
  }
  // `15% of 4500`, `20% off 80`, `8% on 100`
  const phrase = /^(.+?)%\s+(of|off|on)\s+(.+)$/i.exec(text);
  if (phrase) {
    const percent = expression(phrase[1] as string, context);
    const base = expression(phrase[3] as string, context);
    if (percent.kind !== "quantity" || percent.unit)
      throw sheetError("A percentage is a plain number");
    const p = percent.value.div(100);
    const word = (phrase[2] as string).toLowerCase();
    const factor = word === "of" ? p : word === "off" ? new Decimal(1).minus(p) : p.plus(1);
    const value = times(base, factor);
    return { value, display: show(value) };
  }
  const value = expression(text, context);
  return { value, display: show(value) };
}

function times(q: SheetValue, k: Decimal): SheetValue {
  if (q.kind !== "quantity") throw sheetError("Percentages work on numbers");
  return { ...q, value: q.value.times(k) };
}

/** The variables the engine can use: numbers without a unit, lists, matrices, complex numbers. */
function engineScope(context: Context): Record<string, Value> {
  const scope: Record<string, Value> = {};
  for (const [name, v] of context.vars) {
    if (v.kind === "value") scope[name] = v.value;
    else if (!v.unit) scope[name] = { kind: "number", value: v.value };
  }
  if (context.ans?.kind === "quantity" && !context.ans.unit) {
    scope.ans = { kind: "number", value: context.ans.value };
  }
  return scope;
}

function fromEngine(value: Value): SheetValue {
  return value.kind === "number" ? scalar(value.value) : { kind: "value", value };
}

/** Evaluates an expression whose names may be units, currencies and variables with units. */
function expression(text: string, context: Context): SheetValue {
  const names = new Set<string>(["ans", "total", "i"]);
  for (const name of context.vars.keys()) names.add(name);
  const unitNames = unitNamesIn(text, context);
  for (const name of unitNames) names.add(name);
  const tree = parse(text, { variables: [...names] });
  if (!usesUnits(tree, context)) {
    return fromEngine(
      calculate(text, {
        angle: context.options.angle,
        scope: engineScope(context),
        ...ansOption(context),
      }).value,
    );
  }
  return walk(tree, text, context);
}

function ansOption(context: Context): { ans?: Value } {
  return context.ans?.kind === "quantity" && !context.ans.unit
    ? { ans: { kind: "number", value: context.ans.value } }
    : {};
}

/** Words in the text that are units or currencies and not variables. */
function unitNamesIn(text: string, context: Context): string[] {
  return [...text.matchAll(/[A-Za-z][A-Za-z0-9]*/g)]
    .map((m) => m[0].toLowerCase())
    .filter((w) => !context.vars.has(w) && unitOf(w, context.options) !== undefined);
}

/**
 * Whether evaluating the tree needs the scratchpad's own walk: a unit name, `total`, a variable or `ans` with a
 * unit, or a percentage added or taken away.
 */
function usesUnits(node: Node, context: Context): boolean {
  switch (node.type) {
    case "number":
      return false;
    case "symbol": {
      if (node.name === "total") return true;
      const v = node.name === "ans" ? context.ans : context.vars.get(node.name);
      if (v) return v.kind === "quantity" && v.unit !== undefined;
      return unitOf(node.name, context.options) !== undefined;
    }
    case "unary":
    case "postfix":
      return usesUnits(node.arg, context);
    case "binary":
      // `200 - 10%` means 180 here, not 199.9: the sentence reading, handled with the units.
      if (
        (node.op === "+" || node.op === "-") &&
        node.right.type === "postfix" &&
        node.right.op === "%"
      ) {
        return true;
      }
      return usesUnits(node.left, context) || usesUnits(node.right, context);
    case "call":
      return node.args.some((a) => usesUnits(a, context));
    case "list":
      return node.items.some((a) => usesUnits(a, context));
  }
}

const UNIT_FUNCTIONS = new Set(["abs", "round", "floor", "ceil"]);

function walk(node: Node, text: string, context: Context): SheetValue {
  if (!usesUnits(node, context)) {
    return fromEngine(
      calculate(text.slice(node.start, node.end), {
        angle: context.options.angle,
        scope: engineScope(context),
        ...ansOption(context),
      }).value,
    );
  }
  switch (node.type) {
    case "symbol": {
      if (node.name === "total") return total(context, node);
      const v = node.name === "ans" ? context.ans : context.vars.get(node.name);
      if (v) return v;
      const unit = unitOf(node.name, context.options) as SheetUnit;
      return { kind: "quantity", value: new Decimal(1), unit };
    }
    case "unary": {
      const q = quantity(walk(node.arg, text, context), node);
      if (node.op === "-") return { ...q, value: q.value.neg() };
      if (node.op === "+") return q;
      throw sheetError("Roots of a unit are not supported", node);
    }
    case "postfix":
      throw sheetError(`“${node.op}” does not work on a value with a unit`, node);
    case "binary":
      return binaryUnits(node, text, context);
    case "call": {
      if (!UNIT_FUNCTIONS.has(node.name) || node.args.length !== 1) {
        throw sheetError(`${node.name} does not work on a value with a unit`, node);
      }
      const q = quantity(walk(node.args[0] as Node, text, context), node);
      const value = calculate(`${node.name}(x)`, { scope: { x: q.value } }).value;
      return { ...q, value: (value as { value: Decimal }).value };
    }
    default:
      throw sheetError("Lists cannot carry units", node);
  }
}

type Quantity = Extract<SheetValue, { kind: "quantity" }>;

function quantity(v: SheetValue, node: Node): Quantity {
  if (v.kind !== "quantity") throw sheetError("Units work on numbers only", node);
  return v;
}

function binaryUnits(
  node: Extract<Node, { type: "binary" }>,
  text: string,
  context: Context,
): SheetValue {
  // `100 PLN + 23%`: add or take away a share of the left side.
  if (
    (node.op === "+" || node.op === "-") &&
    node.right.type === "postfix" &&
    node.right.op === "%"
  ) {
    const left = quantity(walk(node.left, text, context), node);
    const share = quantity(walk(node.right.arg, text, context), node.right);
    if (share.unit) throw sheetError("A percentage is a plain number", node.right);
    const p = share.value.div(100);
    return {
      ...left,
      value: left.value.times(node.op === "+" ? p.plus(1) : new Decimal(1).minus(p)),
    };
  }
  const left = quantity(walk(node.left, text, context), node.left);
  const right = quantity(walk(node.right, text, context), node.right);
  switch (node.op) {
    case "+":
    case "-": {
      // A bare number takes the other side's unit: 12000 PLN + 500.
      const unit = left.unit ?? right.unit;
      const a = unit ? convertTo(left, unit, node.left) : left;
      const b = unit ? convertTo(right, unit, node.right) : right;
      const value = (a as Quantity).value[node.op === "+" ? "plus" : "minus"](
        (b as Quantity).value,
      );
      return { kind: "quantity", value, unit };
    }
    case "*": {
      if (left.unit && right.unit) throw sheetError("Two units cannot be multiplied", node);
      return {
        kind: "quantity",
        value: left.value.times(right.value),
        unit: left.unit ?? right.unit,
      };
    }
    case "/": {
      if (right.value.isZero())
        throw new CalcError("divide-by-zero", "Division by zero", node.start, node.end);
      if (left.unit && right.unit) {
        const b = convertTo(right, left.unit, node.right) as Quantity;
        return scalar(left.value.div(b.value));
      }
      if (right.unit) throw sheetError("A number cannot be divided by a unit", node);
      return { ...left, value: left.value.div(right.value) };
    }
    default:
      throw sheetError(`“${node.op}” does not work on a value with a unit`, node);
  }
}

/** The sum of the lines above in this block, in the unit of the first one with a unit. */
function total(context: Context, node: Node): SheetValue {
  const quantities = context.block.filter((v): v is Quantity => v.kind === "quantity");
  const unit = quantities.find((q) => q.unit)?.unit;
  let sum = new Decimal(0);
  for (const q of quantities) {
    sum = sum.plus(unit ? (convertTo(q, unit, node) as Quantity).value : q.value);
  }
  return { kind: "quantity", value: sum, unit };
}

/** Groups the digits of the whole part: 12000 → 12,000. */
export function groupDigits(text: string): string {
  const match = /^(-?)(\d+)(.*)$/.exec(text);
  if (!match || (match[3] ?? "").includes("e")) return text;
  const whole = (match[2] as string).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${match[1] as string}${whole}${match[3] as string}`;
}

/** The text of a value in the results column: currencies with two decimals, digits grouped. */
export function show(value: SheetValue): string {
  if (value.kind === "value") return formatValue(value.value);
  if (!value.unit) return groupDigits(format(value.value));
  if (value.unit.dim === "currency") {
    return `${groupDigits(value.value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2))} ${value.unit.symbol}`;
  }
  return `${groupDigits(format(value.value, { digits: 12 }))} ${value.unit.symbol}`;
}

/** The variables defined in a sheet, in order, for the status line. */
export function sheetVariables(results: readonly LineResult[]): string[] {
  const names: string[] = [];
  for (const r of results) {
    if (r.kind === "value" && r.assigned && !names.includes(r.assigned)) names.push(r.assigned);
  }
  return names;
}

/**
 * How a line's result chip is coloured: `input` for a variable set to a plain number (with an optional unit or
 * percent), `computed` for a variable worked out from an expression, none for everything else.
 */
export function lineTone(
  line: string,
  result: LineResult | undefined,
): "input" | "computed" | undefined {
  if (result?.kind !== "value" || !result.assigned) return undefined;
  const right = stripComment(line).split("=").slice(1).join("=").trim();
  return /^[-+]?[\d.,_\s]+(?:%|\s*[A-Za-zµ°$€£¥]+)?$/.test(right) ? "input" : "computed";
}

/** The starting sheet: shows what the scratchpad reads. */
export const SAMPLE_SHEET = `// Salary
netto = 12000 PLN
tax = 23%
gross = netto * (1 + tax)
netto in EUR
monthly = gross / 12 * 0.9

// Percentages and units
15% of 4500
5 km + 300 m
2 GiB in MB

// Algebra
solve(x^2 - 5x + 6 = 0)
diff(x^3 + 2x)
sin(pi/4) * sqrt(2)`;
