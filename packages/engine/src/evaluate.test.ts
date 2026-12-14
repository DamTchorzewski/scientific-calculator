import { describe, expect, it } from "vitest";
import type { AngleUnit } from "./angle";
import { CalcError, type CalcErrorCode } from "./errors";
import { evaluate } from "./evaluate";
import { format } from "./format";

const calc = (input: string, angle: AngleUnit = "rad") => format(evaluate(input, { angle }));
const errorCode = (input: string, angle: AngleUnit = "rad"): CalcErrorCode | undefined => {
  try {
    evaluate(input, { angle });
  } catch (e) {
    if (e instanceof CalcError) return e.code;
    throw e;
  }
  return undefined;
};

describe("exact decimal arithmetic", () => {
  it.each([
    ["0.1+0.2", "0.3"],
    ["0.3-0.1", "0.2"],
    ["1.1*1.1", "1.21"],
    ["0.7/0.1", "7"],
    ["1/3*3", "1"],
    ["2/3", "0.666666666666667"],
    ["1-0.9", "0.1"],
    ["123456789*987654321", "1.21932631112635e17"],
    ["9999999999999999+1", "1e16"],
    ["0.1*3", "0.3"],
    ["100-99.99", "0.01"],
    ["1e-5*1e-5", "1e-10"],
    ["-0", "0"],
    ["10/4", "2.5"],
    ["7 mod 3", "1"],
    ["-7 mod 3", "2"],
    ["7.5 mod 2", "1.5"],
    ["50%", "0.5"],
    ["200*10%", "20"],
    ["2^10", "1024"],
    ["2^0.5", "1.4142135623731"],
    ["2^-2", "0.25"],
    ["(-2)^3", "-8"],
    ["(-8)^(1/3)", "-2"],
    ["0^0", "1"],
    ["2^3^2", "512"],
    ["-2^2", "-4"],
    ["(-2)^2", "4"],
    ["2^100", "1.26765060022823e30"],
    ["1e300*1e300", "1e600"],
  ])("%s = %s", (input, expected) => {
    expect(calc(input)).toBe(expected);
  });
});

describe("precedence in results", () => {
  it.each([
    ["1+2*3", "7"],
    ["(1+2)*3", "9"],
    ["2*(3+4)*5", "70"],
    ["10-2-3", "5"],
    ["100/10/5", "2"],
    ["2+3!", "8"],
    ["3!^2", "36"],
    ["2pi", "6.28318530717959"],
    ["2(3)(4)", "24"],
    ["-3^2+10", "1"],
    ["4/2(1+1)", "4"],
    ["√16+√9", "7"],
    ["2√9", "6"],
  ])("%s = %s", (input, expected) => {
    expect(calc(input)).toBe(expected);
  });
});

describe("constants and ans", () => {
  it.each([
    ["pi", "3.14159265358979"],
    ["π", "3.14159265358979"],
    ["e", "2.71828182845905"],
    ["tau", "6.28318530717959"],
    ["phi", "1.61803398874989"],
  ])("%s = %s", (input, expected) => {
    expect(calc(input)).toBe(expected);
  });

  it("reads ans", () => {
    expect(format(evaluate("ans*2", { ans: "21" }))).toBe("42");
    expect(format(evaluate("ans"))).toBe("0");
  });

  it("keeps the full precision of ans", () => {
    const third = evaluate("1/3");
    expect(format(evaluate("ans*3", { ans: third }))).toBe("1");
  });

  it("reads variables from the scope", () => {
    expect(format(evaluate("2x+y", { scope: { x: 3, y: "0.5" } }))).toBe("6.5");
  });
});

describe("trigonometry", () => {
  it.each([
    ["sin(0)", "0"],
    ["sin(30)", "0.5"],
    ["sin(90)", "1"],
    ["sin(180)", "0"],
    ["sin(270)", "-1"],
    ["sin(360)", "0"],
    ["sin(-30)", "-0.5"],
    ["sin(390)", "0.5"],
    ["cos(0)", "1"],
    ["cos(60)", "0.5"],
    ["cos(90)", "0"],
    ["cos(180)", "-1"],
    ["tan(45)", "1"],
    ["tan(135)", "-1"],
    ["tan(0)", "0"],
    ["asin(0.5)", "30"],
    ["acos(0.5)", "60"],
    ["atan(1)", "45"],
    ["asin(1)", "90"],
    ["sin(30)^2+cos(30)^2", "1"],
    ["sin(1e6)", "-0.984807753012208"],
  ])("%s = %s in degrees", (input, expected) => {
    expect(calc(input, "deg")).toBe(expected);
  });

  it.each([
    ["sin(pi)", "0"],
    ["sin(pi/2)", "1"],
    ["cos(pi)", "-1"],
    ["sin(pi/6)", "0.5"],
    ["tan(pi/4)", "1"],
    ["atan(1)*4", "3.14159265358979"],
    ["sin(1)", "0.841470984807897"],
    ["cos(2pi)", "1"],
  ])("%s = %s in radians", (input, expected) => {
    expect(calc(input, "rad")).toBe(expected);
  });

  it.each([
    ["sin(100)", "1"],
    ["cos(200)", "-1"],
    ["sin(50)", "0.707106781186548"],
    ["asin(1)", "100"],
  ])("%s = %s in gradians", (input, expected) => {
    expect(calc(input, "grad")).toBe(expected);
  });

  it.each([
    ["sinh(0)", "0"],
    ["cosh(0)", "1"],
    ["tanh(0)", "0"],
    ["sinh(1)", "1.1752011936438"],
    ["asinh(0)", "0"],
    ["acosh(1)", "0"],
    ["atanh(0.5)", "0.549306144334055"],
  ])("%s = %s (hyperbolic, no angle unit)", (input, expected) => {
    expect(calc(input, "deg")).toBe(expected);
  });

  it("does not depend on the unit for hyperbolic functions", () => {
    expect(calc("sinh(2)", "deg")).toBe(calc("sinh(2)", "rad"));
  });
});

describe("other functions", () => {
  it.each([
    ["sqrt(16)", "4"],
    ["sqrt(2)", "1.4142135623731"],
    ["√2*√2", "2"],
    ["cbrt(27)", "3"],
    ["cbrt(-27)", "-3"],
    ["∛64", "4"],
    ["root(16, 4)", "2"],
    ["root(-32, 5)", "-2"],
    ["ln(e)", "1"],
    ["ln(1)", "0"],
    ["log(1000)", "3"],
    ["log(0.01)", "-2"],
    ["log(8, 2)", "3"],
    ["log2(1024)", "10"],
    ["exp(0)", "1"],
    ["exp(1)", "2.71828182845905"],
    ["exp(ln(5))", "5"],
    ["abs(-3.5)", "3.5"],
    ["floor(2.7)", "2"],
    ["floor(-2.5)", "-3"],
    ["ceil(2.1)", "3"],
    ["round(2.5)", "3"],
    ["round(-2.5)", "-3"],
    ["round(2.4)", "2"],
    ["sign(-4)", "-1"],
    ["sign(0)", "0"],
    ["0!", "1"],
    ["5!", "120"],
    ["20!", "2.43290200817664e18"],
    ["17!", "355687428096000"],
    ["25!", "1.5511210043331e25"],
    ["nCr(5, 2)", "10"],
    ["nCr(52, 5)", "2598960"],
    ["nCr(10, 0)", "1"],
    ["nPr(5, 2)", "20"],
    ["nPr(10, 10)", "3628800"],
    ["gcd(12, 18)", "6"],
    ["gcd(12, 18, 8)", "2"],
    ["lcm(4, 6)", "12"],
    ["lcm(0, 5)", "0"],
    ["min(3, 1, 2)", "1"],
    ["max(3, 1, 2)", "3"],
  ])("%s = %s", (input, expected) => {
    expect(calc(input)).toBe(expected);
  });

  it("computes a large factorial quickly", () => {
    expect(calc("1000!")).toBe("4.02387260077094e2567");
  });
});

describe("errors", () => {
  it.each([
    ["1/0", "divide-by-zero"],
    ["5 mod 0", "divide-by-zero"],
    ["0^-1", "divide-by-zero"],
    ["sqrt(-1)", "domain"],
    ["√-4", "domain"],
    ["ln(0)", "domain"],
    ["ln(-1)", "domain"],
    ["log(-5)", "domain"],
    ["log(5, 1)", "domain"],
    ["log2(0)", "domain"],
    ["asin(2)", "domain"],
    ["acos(-1.5)", "domain"],
    ["acosh(0.5)", "domain"],
    ["atanh(1)", "domain"],
    ["2.5!", "domain"],
    ["(-1)!", "domain"],
    ["100000!", "overflow"],
    ["(-8)^0.25", "domain"],
    ["root(-16, 2)", "domain"],
    ["root(4, 0)", "domain"],
    ["nCr(2, 5)", "domain"],
    ["nCr(5.5, 2)", "domain"],
    ["nPr(-1, 0)", "domain"],
    ["gcd(1.5, 3)", "domain"],
    ["10^(10^20)", "overflow"],
    ["exp(1e20)", "overflow"],
  ])("%s gives a %s error", (input, code) => {
    expect(errorCode(input)).toBe(code);
  });

  it.each([["tan(90)"], ["tan(270)"], ["tan(-90)"]])("%s is undefined in degrees", (input) => {
    expect(errorCode(input, "deg")).toBe("domain");
  });

  it("points at the divisor of a division by zero", () => {
    try {
      evaluate("1 + 2/(1-1)");
    } catch (e) {
      expect((e as CalcError).start).toBe(6);
      expect((e as CalcError).end).toBe(11);
      return;
    }
    expect.fail("should throw");
  });

  it("never runs input as code", () => {
    expect(errorCode("alert(1)")).toBe("unknown-name");
    expect(errorCode("constructor")).toBe("unknown-name");
    expect(errorCode("__proto__")).toBe("unknown-name");
  });
});

describe("statistics and complex helpers on real numbers", () => {
  it.each([
    ["mean(1, 2, 3)", "2"],
    ["median(3, 1, 2)", "2"],
    ["pstdev(1, 3)", "1"],
    ["sum(1, 2, 3.5)", "6.5"],
    ["re(5)", "5"],
    ["im(5)", "0"],
    ["conj(5)", "5"],
  ])("%s = %s", (input, expected) => {
    expect(calc(input)).toBe(expected);
  });

  it("gives the argument of a negative number as a half turn", () => {
    expect(calc("arg(-2)", "deg")).toBe("180");
  });

  it.each([["[1, 2]"], ["quad(1, 2, 1)"], ["det([[1]])"]])("%s is not one number", (input) => {
    expect(errorCode(input)).toBe("domain");
  });
});
