import { describe, expect, it } from "vitest";
import { compile } from "./compile";
import { CalcError } from "./errors";

describe("compile", () => {
  const f = (input: string, x: number, angle: "deg" | "rad" = "rad") =>
    compile(input, { variables: ["x"], angle })({ x });

  it.each([
    ["x^2 - 1", 3, 8],
    ["2x+1", 0.5, 2],
    ["sin(x)", 0, 0],
    ["sqrt(x)", 16, 4],
    ["x!", 5, 120],
    ["abs(x)", -2, 2],
    ["log(x)", 100, 2],
    ["log(x, 2)", 8, 3],
    ["ln(e^x)", 2, 2],
    ["(-8)^(1/3)", 0, -2],
    ["x mod 3", -1, 2],
    ["nCr(x, 2)", 5, 10],
    ["max(x, 1, 2)", 5, 5],
    ["50%", 0, 0.5],
    ["∛x", 27, 3],
  ])("%s at x = %d is %d", (input, x, expected) => {
    expect(f(input, x)).toBeCloseTo(expected, 10);
  });

  it("uses the angle unit", () => {
    expect(f("sin(x)", 90, "deg")).toBeCloseTo(1, 12);
    expect(f("sin(x)", 180, "deg")).toBe(0);
    expect(f("asin(x)", 1, "deg")).toBeCloseTo(90, 10);
  });

  it.each([
    ["1/x", 0],
    ["sqrt(x)", -1],
    ["ln(x)", 0],
    ["tan(x)", 90],
    ["x!", 2.5],
    ["(x)^0.5", -4],
    ["asin(x)", 2],
  ])("%s at x = %d is NaN, not an exception", (input, x) => {
    expect(f(input, x, "deg")).toBeNaN();
  });

  it("gives NaN for overflow", () => {
    expect(f("exp(x)", 1000)).toBeNaN();
  });

  it("throws parse errors at compile time", () => {
    expect(() => compile("2+", { variables: ["x"] })).toThrow(CalcError);
  });

  it("uses ans and constants", () => {
    expect(compile("ans + pi", { ans: 1 })()).toBeCloseTo(1 + Math.PI, 12);
  });

  it("is fast enough for graphs", () => {
    const g = compile("sin(x) * x^2 + sqrt(abs(x))", { variables: ["x"] });
    const started = performance.now();
    for (let i = 0; i < 100_000; i++) g({ x: i / 1000 });
    expect(performance.now() - started).toBeLessThan(500);
  });
});

describe("compile: statistics and lists", () => {
  it("computes statistics in floating point and gives NaN for lists", () => {
    expect(compile("mean(1, 2, x)", { variables: ["x"] })({ x: 6 })).toBe(3);
    expect(compile("stdev(2, 4, 4, 4, 5, 5, 7, 9)")()).toBeCloseTo(2.138, 3);
    expect(compile("[1, 2]")()).toBeNaN();
  });
});
