import { describe, expect, it } from "vitest";
import type { Node } from "./ast";
import { CalcError } from "./errors";
import { parse } from "./parser";

/** Prints a tree fully bracketed, to test the structure the parser builds. */
function show(node: Node): string {
  switch (node.type) {
    case "number":
      return node.value;
    case "symbol":
      return node.name;
    case "unary":
      return `(${node.op}${show(node.arg)})`;
    case "postfix":
      return `(${show(node.arg)}${node.op})`;
    case "binary":
      return `(${show(node.left)} ${node.op} ${show(node.right)})`;
    case "call":
      return `${node.name}(${node.args.map(show).join(", ")})`;
    case "list":
      return `[${node.items.map(show).join(", ")}]`;
  }
}

const tree = (input: string, variables: string[] = ["x", "y"]) => show(parse(input, { variables }));

describe("parse: precedence and associativity", () => {
  it.each([
    ["1+2*3", "(1 + (2 * 3))"],
    ["(1+2)*3", "((1 + 2) * 3)"],
    ["1-2-3", "((1 - 2) - 3)"],
    ["8/4/2", "((8 / 4) / 2)"],
    ["2^3^2", "(2 ^ (3 ^ 2))"],
    ["-2^2", "(-(2 ^ 2))"],
    ["2^-1", "(2 ^ (-1))"],
    ["2^-1*3", "((2 ^ (-1)) * 3)"],
    ["-3!", "(-(3!))"],
    ["3!^2", "((3!) ^ 2)"],
    ["2^3!", "(2 ^ (3!))"],
    ["50%", "(50%)"],
    ["200*10%", "(200 * (10%))"],
    ["--2", "(-(-2))"],
    ["+2", "(+2)"],
    ["10 mod 3 + 1", "((10 mod 3) + 1)"],
    ["2*3 mod 4", "((2 * 3) mod 4)"],
    ["1+2+3+4", "(((1 + 2) + 3) + 4)"],
    ["2*3^2", "(2 * (3 ^ 2))"],
    ["(((1)))", "1"],
  ])("%s → %s", (input, expected) => {
    expect(tree(input)).toBe(expected);
  });
});

describe("parse: implicit multiplication", () => {
  it.each([
    ["2pi", "(2 * pi)"],
    ["2π", "(2 * pi)"],
    ["3(4+1)", "(3 * (4 + 1))"],
    ["(1+2)(3+4)", "((1 + 2) * (3 + 4))"],
    ["2sin(30)", "(2 * sin(30))"],
    ["2x", "(2 * x)"],
    ["2x^2", "(2 * (x ^ 2))"],
    ["xy", "(x * y)"],
    ["pix", "(pi * x)"],
    ["2√3", "(2 * (√3))"],
    ["(2)3", "(2 * 3)"],
    ["x(x+1)", "(x * (x + 1))"],
    ["1/2x", "((1 / 2) * x)"],
    ["2 e", "(2 * e)"],
  ])("%s → %s", (input, expected) => {
    expect(tree(input)).toBe(expected);
  });
});

describe("parse: functions", () => {
  it.each([
    ["sin(30)", "sin(30)"],
    ["sin 30", "sin(30)"],
    ["sin 30 + 1", "(sin(30) + 1)"],
    ["sin x^2", "sin((x ^ 2))"],
    ["sin(x)^2", "(sin(x) ^ 2)"],
    ["sin -x", "sin((-x))"],
    ["sinx", "sin(x)"],
    ["cos(sin(0))", "cos(sin(0))"],
    ["log(8, 2)", "log(8, 2)"],
    ["log(100)", "log(100)"],
    ["max(1, 2, 3)", "max(1, 2, 3)"],
    ["arcsin(1)", "asin(1)"],
    ["nCr(5, 2)", "ncr(5, 2)"],
    ["√4", "(√4)"],
    ["√(1+3)", "(√(1 + 3))"],
    ["∛8", "(∛8)"],
    ["abs(-2)", "abs((-2))"],
  ])("%s → %s", (input, expected) => {
    expect(tree(input)).toBe(expected);
  });
});

describe("parse: errors", () => {
  const error = (input: string): CalcError => {
    try {
      parse(input, { variables: ["x"] });
    } catch (e) {
      if (e instanceof CalcError) return e;
      throw e;
    }
    throw new Error(`no error for ${input}`);
  };

  it.each([
    ["", "syntax"],
    ["2+", "syntax"],
    ["*2", "syntax"],
    ["(1", "syntax"],
    ["1)", "syntax"],
    ["()", "syntax"],
    ["2 3", "syntax"],
    ["sin()", "syntax"],
    ["log(1,2,3)", "syntax"],
    ["root 8", "syntax"],
    ["foo(2)", "unknown-name"],
    ["2 + q", "unknown-name"],
    ["mod 3", "syntax"],
    ["1,2", "syntax"],
    ["max()", "syntax"],
  ])("%s gives a %s error", (input, code) => {
    expect(error(input).code).toBe(code);
  });

  it("points at the unclosed bracket", () => {
    const e = error("2*(3+4");
    expect([e.start, e.end]).toEqual([2, 3]);
  });

  it("points at the operator without an operand", () => {
    const e = error("2+");
    expect([e.start, e.end]).toEqual([1, 2]);
  });

  it("points at the unknown name", () => {
    const e = error("1 + abc");
    expect([e.start, e.end]).toEqual([4, 7]);
  });

  it("closes open brackets at the end when asked", () => {
    expect(show(parse("sin(30", { autoCloseBrackets: true }))).toBe("sin(30)");
    expect(show(parse("2*(3+(4", { autoCloseBrackets: true }))).toBe("(2 * (3 + 4))");
  });

  it("does not know x unless it is declared", () => {
    expect(() => parse("2x")).toThrow(CalcError);
  });
});

describe("parse: lists and matrices", () => {
  it.each([
    ["[1, 2, 3]", "[1, 2, 3]"],
    ["[[1, 2], [3, 4]]", "[[1, 2], [3, 4]]"],
    ["2[1; 2]", "(2 * [1, 2])"],
    ["[x+1, 2y]", "[(x + 1), (2 * y)]"],
  ])("%s → %s", (input, expected) => {
    expect(tree(input)).toBe(expected);
  });

  it.each([["[1, 2"], ["[]"], ["1]"], ["[1, 2)"], ["[1,]"]])("%s is a syntax error", (input) => {
    expect(() => parse(input)).toThrow(CalcError);
  });

  it("closes an open list when asked", () => {
    expect(show(parse("[1, 2", { autoCloseBrackets: true }))).toBe("[1, 2]");
  });
});
