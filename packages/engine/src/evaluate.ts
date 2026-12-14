import type { AngleUnit } from "./angle";
import type { Node } from "./ast";
import { clean, Decimal, E, PHI, PI, TAU, toDecimal, type DecimalInput } from "./decimal";
import { CalcError } from "./errors";
import { DECIMAL_FUNCTIONS, factorial, nthRoot } from "./functions";
import { VALUE_FUNCTIONS } from "./names";
import { parse, type ParseOptions } from "./parser";

export interface EvaluateOptions extends Omit<ParseOptions, "variables"> {
  /** Unit of angles for trigonometry. Default `rad`. */
  angle?: AngleUnit;
  /** The previous result, read by `ans`. Default 0. */
  ans?: DecimalInput;
  /** Values of variables (`{ x: 2 }`); their names become known to the parser. */
  scope?: Readonly<Record<string, DecimalInput>>;
}

export const CONSTANT_VALUES: Readonly<Record<string, Decimal>> = {
  pi: PI,
  e: E,
  tau: TAU,
  phi: PHI,
};

/** Evaluates an expression (or a parsed tree) exactly with 50 significant digits. Throws CalcError. */
export function evaluate(input: string | Node, options: EvaluateOptions = {}): Decimal {
  const scope = Object.fromEntries(
    Object.entries(options.scope ?? {}).map(([name, value]) => [
      name.toLowerCase(),
      toDecimal(value),
    ]),
  );
  const tree =
    typeof input === "string" ? parse(input, { ...options, variables: Object.keys(scope) }) : input;
  const context: Context = {
    angle: options.angle ?? "rad",
    ans: toDecimal(options.ans ?? 0),
    scope,
  };
  const result = evaluateNode(tree, context);
  if (!result.isFinite()) {
    throw new CalcError("overflow", "The result is too large", tree.start, tree.end);
  }
  return result;
}

interface Context {
  angle: AngleUnit;
  ans: Decimal;
  scope: Readonly<Record<string, Decimal>>;
}

function finite(value: Decimal, node: Node): Decimal {
  if (value.isNaN()) throw new CalcError("domain", "The result is undefined", node.start, node.end);
  if (!value.isFinite()) {
    throw new CalcError("overflow", "The result is too large", node.start, node.end);
  }
  return value;
}

function evaluateNode(node: Node, context: Context): Decimal {
  switch (node.type) {
    case "number":
      return new Decimal(node.value);
    case "symbol": {
      if (node.name === "ans") return context.ans;
      // Own properties only: a name like `constructor` must never reach Object.prototype.
      const value = Object.hasOwn(context.scope, node.name)
        ? context.scope[node.name]
        : Object.hasOwn(CONSTANT_VALUES, node.name)
          ? CONSTANT_VALUES[node.name]
          : undefined;
      if (!value) {
        throw new CalcError("unknown-name", `Unknown name “${node.name}”`, node.start, node.end);
      }
      return value;
    }
    case "unary":
      return realUnary(node.op, evaluateNode(node.arg, context), node, context.angle);
    case "postfix":
      return realPostfix(node.op, evaluateNode(node.arg, context), node);
    case "binary":
      return realBinary(
        node.op,
        evaluateNode(node.left, context),
        evaluateNode(node.right, context),
        node,
      );
    case "call":
      if (VALUE_FUNCTIONS.has(node.name)) {
        throw new CalcError(
          "domain",
          `${node.name} does not give one number: use calculate()`,
          node.start,
          node.end,
        );
      }
      return realCall(
        node.name,
        node.args.map((arg) => evaluateNode(arg, context)),
        context.angle,
        node,
      );
    case "list":
      throw new CalcError(
        "domain",
        "A list is not one number: use calculate()",
        node.start,
        node.end,
      );
  }
}

type UnaryNode = Extract<Node, { type: "unary" }>;
type PostfixNode = Extract<Node, { type: "postfix" }>;
type BinaryNode = Extract<Node, { type: "binary" }>;

/** A prefix operator on a real number. */
export function realUnary(
  op: UnaryNode["op"],
  arg: Decimal,
  node: Node,
  angle: AngleUnit,
): Decimal {
  switch (op) {
    case "-":
      return arg.neg();
    case "+":
      return arg;
    case "√":
      return realCall("sqrt", [arg], angle, node);
    case "∛":
      return clean(arg.cbrt());
  }
}

/** `n!` or `x%` on a real number. */
export function realPostfix(op: PostfixNode["op"], arg: Decimal, node: Node): Decimal {
  return op === "!" ? factorial(arg, node) : arg.div(100);
}

/** A binary operator on two real numbers. */
export function realBinary(
  op: BinaryNode["op"],
  left: Decimal,
  right: Decimal,
  node: Node,
): Decimal {
  const rightSide = node.type === "binary" ? node.right : node;
  switch (op) {
    case "+":
      return finite(left.plus(right), node);
    case "-":
      return finite(left.minus(right), node);
    case "*":
      return finite(left.times(right), node);
    case "/":
      if (right.isZero()) {
        throw new CalcError("divide-by-zero", "Division by zero", rightSide.start, rightSide.end);
      }
      return finite(left.div(right), node);
    case "mod":
      if (right.isZero()) {
        throw new CalcError("divide-by-zero", "mod 0 is undefined", rightSide.start, rightSide.end);
      }
      return left.mod(right);
    case "^":
      return power(left, right, node);
  }
}

/** A function of real numbers by its canonical name. */
export function realCall(name: string, args: Decimal[], angle: AngleUnit, node: Node): Decimal {
  const fn = Object.hasOwn(DECIMAL_FUNCTIONS, name) ? DECIMAL_FUNCTIONS[name] : undefined;
  if (!fn) {
    throw new CalcError("unknown-name", `Unknown function “${name}”`, node.start, node.end);
  }
  return finite(fn(args, angle, node), node);
}

function power(base: Decimal, exponent: Decimal, node: Node): Decimal {
  if (base.isZero() && exponent.isNegative()) {
    throw new CalcError("divide-by-zero", "0 to a negative power", node.start, node.end);
  }
  if (exponent.isInteger()) return finite(base.pow(exponent), node);
  if (base.isNegative()) {
    // (-8)^(1/3) = -2: a negative base works when the exponent is 1/n for an odd n.
    const n = clean(new Decimal(1).div(exponent));
    if (n.isInteger()) return finite(nthRoot(base, n, node), node);
    throw new CalcError(
      "domain",
      "A negative number to a fractional power is not a real number",
      node.start,
      node.end,
    );
  }
  return finite(clean(base.pow(exponent)), node);
}
