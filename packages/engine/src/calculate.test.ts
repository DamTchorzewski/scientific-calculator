import { describe, expect, it } from "vitest";
import {
  calculate,
  formatValue,
  isAssignableName,
  type CalculateOptions,
  type Value,
} from "./calculate";
import { Decimal } from "./decimal";
import { CalcError, type CalcErrorCode } from "./errors";

const calc = (input: string, options: CalculateOptions = {}) =>
  formatValue(calculate(input, options).value);
const complexCalc = (input: string) => calc(input, { complex: true });
const errorOf = (input: string, options: CalculateOptions = {}): CalcError => {
  try {
    calculate(input, options);
  } catch (e) {
    if (e instanceof CalcError) return e;
    throw e;
  }
  throw new Error(`${input} did not throw`);
};
const codeOf = (input: string, options: CalculateOptions = {}): CalcErrorCode =>
  errorOf(input, options).code;

describe("calculate: real numbers as evaluate", () => {
  it.each([
    ["0.1 + 0.2", "0.3"],
    ["2^10", "1024"],
    ["5!", "120"],
    ["50%", "0.5"],
    ["-2^2", "-4"],
    ["abs(-3)", "3"],
    ["log(8, 2)", "3"],
    ["root(27, 3)", "3"],
    ["2φ - 1", "2.23606797749979"],
  ])("%s = %s", (input, expected) => {
    expect(calc(input)).toBe(expected);
  });

  it("uses the angle unit", () => {
    expect(calc("sin(30)", { angle: "deg" })).toBe("0.5");
    expect(calc("cos(200)", { angle: "grad" })).toBe("-1");
  });

  it("reads ans", () => {
    expect(calc("ans * 2", { ans: 21 })).toBe("42");
    const previous: Value = { kind: "complex", re: new Decimal(1), im: new Decimal(1) };
    expect(calc("ans * 2", { ans: previous })).toBe("2 + 2i");
  });
});

describe("calculate: variables", () => {
  it("assigns a value and names the variable", () => {
    const result = calculate("x = 12");
    expect(result.assigned).toBe("x");
    expect(formatValue(result.value)).toBe("12");
  });

  it("uses stored variables with implicit multiplication", () => {
    expect(calc("2x + 5", { scope: { x: 12 } })).toBe("29");
    expect(calc("rate * hours", { scope: { rate: "12.5", hours: 8 } })).toBe("100");
  });

  it("assigns the result of an expression and keeps the case-insensitive name", () => {
    const result = calculate("Total = 2x", { scope: { x: 4 } });
    expect(result.assigned).toBe("total");
    expect(formatValue(result.value)).toBe("8");
  });

  it("stores complex numbers and matrices", () => {
    const m = calculate("m = [[1, 2], [3, 4]]");
    expect(calc("det(m)", { scope: { m: m.value } })).toBe("-2");
  });

  it.each([["pi = 3"], ["sin = 2"], ["ans = 1"], ["i = 2"], ["mod = 1"]])(
    "%s is refused",
    (input) => {
      expect(codeOf(input)).toBe("syntax");
    },
  );

  it("reports errors at their place in the whole input", () => {
    const error = errorOf("x = 2 +");
    expect(error.code).toBe("syntax");
    expect(error.start).toBe(6);
    expect(errorOf("x =").code).toBe("syntax");
  });

  it("does not take == as an assignment", () => {
    expect(codeOf("x == 2")).toBe("syntax");
  });

  it("knows which names can be assigned", () => {
    expect(isAssignableName("x")).toBe(true);
    expect(isAssignableName("my_rate2")).toBe(true);
    expect(isAssignableName("e")).toBe(false);
    expect(isAssignableName("log")).toBe(false);
    expect(isAssignableName("2x")).toBe(false);
  });
});

describe("calculate: complex numbers", () => {
  it.each([
    ["2 + 3i", "2 + 3i"],
    ["(2 + 3i)(1 - i)", "5 + i"],
    ["(1 + i)^2", "2i"],
    ["i^2", "-1"],
    ["i^3", "-i"],
    ["1 / i", "-i"],
    ["(3 + 4i) / (1 - 2i)", "-1 + 2i"],
    ["abs(3 + 4i)", "5"],
    ["conj(2 - 5i)", "2 + 5i"],
    ["re(2 - 5i)", "2"],
    ["im(2 - 5i)", "-5"],
    ["sqrt(-2i)", "1 - i"],
    ["sqrt(3 + 4i)", "2 + i"],
    ["exp(i pi)", "-1"],
    ["2i * 3i", "-6"],
    ["-(1 + i)", "-1 - i"],
    ["(1 + i) * 50%", "0.5 + 0.5i"],
  ])("%s = %s", (input, expected) => {
    expect(calc(input)).toBe(expected);
  });

  it("gives the argument in the angle unit", () => {
    expect(calc("arg(i)", { angle: "deg" })).toBe("90");
    expect(calc("arg(-1)", { angle: "deg" })).toBe("180");
  });

  it("gives complex results of real input only when asked", () => {
    expect(codeOf("sqrt(-4)")).toBe("domain");
    expect(complexCalc("sqrt(-4)")).toBe("2i");
    expect(complexCalc("√-9")).toBe("3i");
    expect(complexCalc("ln(-1)")).toBe("3.14159265358979i");
    expect(complexCalc("(-4)^0.5")).toBe("2i");
    expect(complexCalc("root(-16, 4)")).toBe("1.4142135623731 + 1.4142135623731i");
    expect(complexCalc("log(-100)")).toBe("2 + 1.36437635384184i");
  });

  it("keeps real-only functions real", () => {
    expect(codeOf("sin(i)")).toBe("domain");
    expect(codeOf("(2i)!")).toBe("domain");
    expect(codeOf("i mod 2")).toBe("domain");
  });

  it("divides by complex zero as an error", () => {
    expect(codeOf("1 / (0i)")).toBe("divide-by-zero");
  });
});

describe("calculate: quadratic equations", () => {
  it.each([
    ["quad(1, -3, 2)", "[2, 1]"],
    ["quad(1, 2, 1)", "[-1, -1]"],
    ["quad(1, 0, 1)", "[i, -i]"],
    ["quad(1, 2, 5)", "[-1 + 2i, -1 - 2i]"],
    ["quad(2, -4, -6)", "[3, -1]"],
    ["quad(0, 2, -4)", "[2]"],
    ["quad(1, 0, -2)", "[1.4142135623731, -1.4142135623731]"],
  ])("%s = %s", (input, expected) => {
    expect(calc(input)).toBe(expected);
  });

  it("needs a or b", () => {
    expect(codeOf("quad(0, 0, 1)")).toBe("domain");
  });
});

describe("calculate: statistics", () => {
  it.each([
    ["mean(1, 2, 3, 4)", "2.5"],
    ["mean([2, 4, 9])", "5"],
    ["median(5, 1, 3)", "3"],
    ["median([4, 1, 3, 2])", "2.5"],
    ["sum([0.1, 0.2])", "0.3"],
    ["count([1, 2, 3], 4)", "4"],
    ["stdev(2, 4, 4, 4, 5, 5, 7, 9)", "2.1380899352994"],
    ["pstdev(2, 4, 4, 4, 5, 5, 7, 9)", "2"],
    ["var(1, 2, 3, 4)", "1.66666666666667"],
    ["pvar(1, 2, 3, 4)", "1.25"],
    ["min([3, -1, 2])", "-1"],
    ["max([[1, 9], [3, 4]])", "9"],
    ["avg(1, 2)", "1.5"],
  ])("%s = %s", (input, expected) => {
    expect(calc(input)).toBe(expected);
  });

  it("needs two values for a sample deviation", () => {
    expect(codeOf("stdev(5)")).toBe("domain");
  });

  it("works on a stored list", () => {
    const data = calculate("data = [10, 20, 30]").value;
    expect(calc("mean(data) + count(data)", { scope: { data } })).toBe("23");
  });
});

describe("calculate: lists", () => {
  it.each([
    ["[1, 2] + [3, 4]", "[4, 6]"],
    ["2[1, 2.5]", "[2, 5]"],
    ["[2, 4] / 2", "[1, 2]"],
    ["-[1, 2]", "[-1, -2]"],
  ])("%s = %s", (input, expected) => {
    expect(calc(input)).toBe(expected);
  });

  it("refuses lists of different lengths", () => {
    expect(codeOf("[1, 2] + [1]")).toBe("domain");
    expect(codeOf("[1, [2]]")).toBe("domain");
  });
});

describe("calculate: matrices", () => {
  it.each([
    ["[[1, 2], [3, 4]] + [[1, 1], [1, 1]]", "[[2, 3], [4, 5]]"],
    ["[[1, 2], [3, 4]] - [[1, 2], [3, 4]]", "[[0, 0], [0, 0]]"],
    ["[[1, 2], [3, 4]] * [[5, 6], [7, 8]]", "[[19, 22], [43, 50]]"],
    ["2 * [[1, 2], [3, 4]]", "[[2, 4], [6, 8]]"],
    ["[[1, 2], [3, 4]] / 2", "[[0.5, 1], [1.5, 2]]"],
    ["det([[1, 2], [3, 4]])", "-2"],
    ["det([[1, 2, 3], [0, 1, 4], [5, 6, 0]])", "1"],
    ["det([[2, 0, 1], [1, 3, 2], [1, 1, 1]])", "0"],
    ["det([[6, 1, 1], [4, -2, 5], [2, 8, 7]])", "-306"],
    ["inv([[4, 7], [2, 6]])", "[[0.6, -0.7], [-0.2, 0.4]]"],
    ["inv([[1, 2, 3], [0, 1, 4], [5, 6, 0]])", "[[-24, 18, 5], [20, -15, -4], [-5, 4, 1]]"],
    ["[[1, 2], [3, 4]]^2", "[[7, 10], [15, 22]]"],
    ["[[4, 7], [2, 6]]^-1", "[[0.6, -0.7], [-0.2, 0.4]]"],
    ["transpose([[1, 2, 3], [4, 5, 6]])", "[[1, 4], [2, 5], [3, 6]]"],
    ["[[1, 2], [3, 4]] * [[1], [1]]", "[[3], [7]]"],
    ["inv(4)", "0.25"],
  ])("%s = %s", (input, expected) => {
    expect(calc(input)).toBe(expected);
  });

  it("checks sizes and invertibility", () => {
    expect(codeOf("[[1, 2], [3, 4]] + [[1, 2, 3], [4, 5, 6]]")).toBe("domain");
    expect(codeOf("[[1, 2]] * [[1, 2]]")).toBe("domain");
    expect(codeOf("inv([[1, 2], [2, 4]])")).toBe("domain");
    expect(codeOf("det([[1, 2, 3], [4, 5, 6]])")).toBe("domain");
    expect(codeOf("[[1, 2], [3]]")).toBe("domain");
    expect(codeOf("[[1, 2], [3, 4]]^0.5")).toBe("domain");
    expect(codeOf("[[i]]")).toBe("domain");
  });

  it("limits the size", () => {
    const row = `[${Array(7).fill(1).join(", ")}]`;
    expect(codeOf(`[${row}]`)).toBe("domain");
  });
});

describe("formatValue", () => {
  it("uses the notation and separator it is given", () => {
    const value = calculate("[12345, 0.5]").value;
    expect(formatValue(value, { notation: "engineering", separator: "; " })).toBe(
      "[12.345e3; 500e-3]",
    );
  });

  it("writes output that calculate reads back", () => {
    for (const input of ["2 - 3i", "[[1.5, 2], [3, 4]]", "quad(1, 2, 5)", "[1e20, 1e-9]"]) {
      const text = calc(input);
      expect(calc(text)).toBe(text);
    }
  });
});
