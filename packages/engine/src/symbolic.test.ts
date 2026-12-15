import { describe, expect, it } from "vitest";
import { calculate, formatValue } from "./calculate";
import { CalcError } from "./errors";

const text = (input: string, scope = {}) => formatValue(calculate(input, { scope }).value);

describe("solve", () => {
  it("solves a quadratic exactly", () => {
    const result = calculate("solve(x^2 - 5x + 6 = 0)");
    expect(result.solvedFor).toBe("x");
    expect(result.approximate).toBe(false);
    expect(formatValue(result.value)).toBe("[2, 3]");
  });

  it("solves linear equations with the unknown on both sides", () => {
    expect(text("solve(2x + 3 = x - 4)")).toBe("[-7]");
    expect(text("solve(3y = 12)")).toBe("[4]");
  });

  it("gives complex roots of a quadratic and one root for a double root", () => {
    expect(text("solve(x^2 + 1 = 0)")).toBe("[i, -i]".replace("i, -i", "-i, i"));
    expect(text("solve(x^2 - 4x + 4)")).toBe("[2]");
  });

  it("solves higher degrees numerically", () => {
    const result = calculate("solve(x^3 - 6x^2 + 11x - 6 = 0)");
    expect(result.approximate).toBe(true);
    expect(formatValue(result.value)).toBe("[1, 2, 3]");
    expect(text("solve(x^3 = x)")).toBe("[-1, 0, 1]");
    expect(text("solve(x^4 = 16)")).toMatch(/^\[-2, 2, -2i, 2i\]$/);
  });

  it("uses values of other names and solves for the one given", () => {
    expect(text("solve(a*x = 10)", { a: 4 })).toBe("[2.5]");
    expect(text("solve(x*t = 6, t)", { x: 3 })).toBe("[2]");
  });

  it("finds real roots of other functions numerically", () => {
    const result = calculate("solve(cos(x) = x)");
    expect(result.approximate).toBe(true);
    expect(formatValue(result.value)).toBe("[0.739085133215]");
  });

  it("explains equations it cannot solve", () => {
    expect(() => calculate("solve(x = x + 1)")).toThrow("no solution");
    expect(() => calculate("solve(2x = x + x)")).toThrow("Every value");
    expect(() => calculate("solve(a + b = 1)")).toThrow("Say which name");
    expect(() => calculate("solve(x = 1 = 2)")).toThrow("one “=”");
    expect(() => calculate("solve(exp(x) = -1)")).toThrow("No real solution");
  });

  it("points at the problem in the whole input", () => {
    try {
      calculate("solve(x^2 = 4 +)");
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(CalcError);
      expect((error as CalcError).start).toBe(14);
    }
  });

  it("stores the roots in a variable", () => {
    const result = calculate("r = solve(x^2 = 9)");
    expect(result.assigned).toBe("r");
    expect(formatValue(result.value)).toBe("[-3, 3]");
  });
});

describe("diff", () => {
  it.each([
    ["diff(x^3)", "3x^2"],
    ["diff(x^2 + 3x + 1)", "2x + 3"],
    ["diff(5)", "0"],
    ["diff(sin(x))", "cos(x)"],
    ["diff(sin(2x))", "2cos(2x)"],
    ["diff(ln(x))", "1 / x"],
    ["diff(exp(x^2))", "2x * exp(x^2)"],
    ["diff(x * x)", "2x"],
    ["diff(1/x)", "-1 / x^2"],
    ["diff(sqrt(x))", "1 / (2sqrt(x))"],
    ["diff(t^2, t)", "2t"],
  ])("%s = %s", (input, expected) => {
    expect(text(input)).toBe(expected);
  });

  it("evaluates the derivative at a point", () => {
    expect(text("diff(x^3, x, 2)")).toBe("12");
    expect(text("diff(sin(x), x, 0)")).toBe("1");
  });

  it("returns text the parser reads back", () => {
    const derivative = text("diff(x^3 - 2x)");
    expect(text(derivative, { x: 2 })).toBe("10");
  });

  it("refuses what it does not handle", () => {
    expect(() => calculate("diff(x!)")).toThrow("factorials");
    expect(() => calculate("diff(x = 2)")).toThrow("not an equation");
    expect(() => calculate("d = diff(x^2)")).toThrow("not an expression");
  });
});

describe("linsolve", () => {
  it("solves a 2×2 and a 3×3 system", () => {
    expect(text("linsolve([[2, 1], [1, 3]], [3, 5])")).toBe("[0.8, 1.4]");
    expect(text("linsolve([[1, 1, 1], [0, 2, 5], [2, 5, -1]], [6, -4, 27])")).toBe("[5, 3, -2]");
  });

  it("refuses a singular matrix or a wrong length", () => {
    expect(() => calculate("linsolve([[1, 2], [2, 4]], [1, 2])")).toThrow();
    expect(() => calculate("linsolve([[1, 2], [3, 4]], [1, 2, 3])")).toThrow("one entry per row");
  });
});

describe("numeric fallback", () => {
  it("lists the roots of a periodic equation near zero first", () => {
    const roots = calculate("solve(sin(x) = 0.5)").value;
    expect(roots.kind === "list" && roots.items.length).toBe(7);
    expect(formatValue(roots)).toContain("0.523598775598");
  });

  it("simplifies ln(e)", () => {
    expect(text("diff(e^x)")).toBe("e^x");
  });
});
