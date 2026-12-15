import { describe, expect, it } from "vitest";
import { Decimal } from "./decimal";
import { format } from "./format";
import { parse } from "./parser";

describe("format", () => {
  it.each([
    ["0", "0"],
    ["-0", "0"],
    ["1", "1"],
    ["-1.5", "-1.5"],
    ["1.50000", "1.5"],
    ["123456789012345", "123456789012345"],
    ["1234567890123456", "1.23456789012346e15"],
    ["0.0000001", "0.0000001"],
    ["0.00000001", "1e-8"],
    ["0.000001234", "0.000001234"],
    ["0.00000001234", "1.234e-8"],
    ["1e100", "1e100"],
    ["-2.5e-20", "-2.5e-20"],
    ["0.1234567890123456789", "0.123456789012346"],
    ["99999999999999.95", "100000000000000"],
    ["99999999999999.94", "99999999999999.9"],
    ["999999999999999.5", "1e15"],
  ])("%s → %s", (input, expected) => {
    expect(format(new Decimal(input))).toBe(expected);
  });

  it("takes the number of digits", () => {
    expect(format(new Decimal(2).div(3), { digits: 4 })).toBe("0.6667");
    expect(format(Math.PI, { digits: 3 })).toBe("3.14");
  });

  it("takes the exponent limits", () => {
    expect(format("123456", { maxExponent: 5 })).toBe("1.23456e5");
    expect(format("0.001", { minExponent: 2 })).toBe("1e-3");
  });

  it("writes non-finite numbers", () => {
    expect(format(Infinity)).toBe("Infinity");
    expect(format(-Infinity)).toBe("-Infinity");
    expect(format(NaN)).toBe("NaN");
  });

  it.each(["1.5e20", "-2e-9", "0.000001234", "123.456"])(
    "writes %s so the parser reads it back",
    (text) => {
      expect(() => parse(format(text))).not.toThrow();
    },
  );
});

describe("format: notation", () => {
  it.each([
    ["12345", "12.345e3"],
    ["0.00012", "120e-6"],
    ["1", "1"],
    ["999", "999"],
    ["1000", "1e3"],
    ["-4500000", "-4.5e6"],
  ])("engineering %s → %s", (input, expected) => {
    expect(format(input, { notation: "engineering" })).toBe(expected);
  });

  it.each([
    ["12345", "1.2345e4"],
    ["0.5", "5e-1"],
    ["1", "1e0"],
  ])("scientific %s → %s", (input, expected) => {
    expect(format(input, { notation: "scientific" })).toBe(expected);
  });

  it("keeps zero plain", () => {
    expect(format(0, { notation: "engineering" })).toBe("0");
    expect(format(0, { notation: "scientific" })).toBe("0");
  });
});
