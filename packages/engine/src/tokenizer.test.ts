import { describe, expect, it } from "vitest";
import { CalcError } from "./errors";
import { tokenize } from "./tokenizer";

const values = (input: string) => tokenize(input).map((t) => `${t.type}:${t.value}`);

describe("tokenize", () => {
  it.each([
    ["42", ["number:42"]],
    ["3.14", ["number:3.14"]],
    [".5", ["number:.5"]],
    ["5.", ["number:5."]],
    ["1e10", ["number:1e10"]],
    ["1.2E-3", ["number:1.2E-3"]],
    ["2e+5", ["number:2e+5"]],
  ])("reads the number %s", (input, expected) => {
    expect(values(input)).toEqual([...expected, "eof:"]);
  });

  it("reads 2e as 2 times e, not an exponent", () => {
    expect(values("2e")).toEqual(["number:2", "name:e", "eof:"]);
    expect(values("2e-")).toEqual(["number:2", "name:e", "operator:-", "eof:"]);
  });

  it.each([
    ["×", "*"],
    ["·", "*"],
    ["÷", "/"],
    ["−", "-"],
    ["**", "^"],
  ])("normalises %s to %s", (symbol, op) => {
    expect(values(`2${symbol}3`)).toEqual(["number:2", `operator:${op}`, "number:3", "eof:"]);
  });

  it("reads Greek constants as names", () => {
    expect(values("π τ φ")).toEqual(["name:pi", "name:tau", "name:phi", "eof:"]);
  });

  it("reads superscripts as powers", () => {
    expect(values("x²")).toEqual(["name:x", "operator:^", "number:2", "eof:"]);
    expect(values("2³")).toEqual(["number:2", "operator:^", "number:3", "eof:"]);
  });

  it("lower-cases names", () => {
    expect(values("SIN(PI)")).toEqual(["name:sin", "lparen:(", "name:pi", "rparen:)", "eof:"]);
  });

  it("reads square brackets as list brackets and semicolons as commas", () => {
    expect(values("[1;2]")).toEqual([
      "lbracket:[",
      "number:1",
      "comma:,",
      "number:2",
      "rbracket:]",
      "eof:",
    ]);
  });

  it("keeps positions", () => {
    const [a, b, c] = tokenize(" 12 + x");
    expect([a?.start, a?.end, b?.start, c?.start]).toEqual([1, 3, 4, 6]);
  });

  it("rejects two decimal points", () => {
    expect(() => tokenize("1.2.3")).toThrow(CalcError);
  });

  it("rejects an unknown character with its position", () => {
    try {
      tokenize("2 $ 3");
      expect.fail("should throw");
    } catch (error) {
      expect(error).toBeInstanceOf(CalcError);
      expect((error as CalcError).start).toBe(2);
      expect((error as CalcError).code).toBe("syntax");
    }
  });
});
