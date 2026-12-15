import { describe, expect, it } from "vitest";
import {
  bitsToFloat,
  floatBytes,
  floatParts,
  floatToBits,
  inspectFloat,
  roundingError,
} from "./ieee754";

describe("float64", () => {
  it("splits 1 into sign, exponent and mantissa", () => {
    const p = inspectFloat(1);
    expect(p.bits).toBe(0x3ff0000000000000n);
    expect(p).toMatchObject({ sign: 0, exponentField: 1023, exponent: 0, mantissaField: 0n });
    expect(p.kind).toBe("normal");
    expect(p.exact).toBe("1");
  });

  it("shows the exact stored value of 0.1", () => {
    const p = inspectFloat(0.1);
    expect(p.bits).toBe(0x3fb999999999999an);
    expect(p.exact).toBe("0.1000000000000000055511151231257827021181583404541015625");
    expect(roundingError("0.1", p)).toBe("5.55112e-18");
  });

  it("knows negative numbers, zeros, infinities and NaN", () => {
    expect(inspectFloat(-2).sign).toBe(1);
    expect(inspectFloat(-2).exact).toBe("-2");
    expect(inspectFloat(-0).exact).toBe("-0");
    expect(inspectFloat(0).kind).toBe("zero");
    expect(inspectFloat(Infinity).kind).toBe("infinity");
    expect(inspectFloat(-Infinity).exact).toBe("-Infinity");
    expect(inspectFloat(NaN).kind).toBe("nan");
    expect(roundingError("1", inspectFloat(NaN))).toBeUndefined();
  });

  it("classifies the smallest subnormal and the largest finite number", () => {
    const tiny = inspectFloat(Number.MIN_VALUE);
    expect(tiny.kind).toBe("subnormal");
    expect(tiny.bits).toBe(1n);
    expect(tiny.exponent).toBe(-1022);
    expect(tiny.exact.startsWith("0.000")).toBe(true);
    expect(tiny.exact.endsWith("625")).toBe(true);
    const big = inspectFloat(Number.MAX_VALUE);
    expect(big.exponentField).toBe(2046);
    expect(big.exact).toBe(BigInt(Number.MAX_VALUE).toString());
  });

  it("turns bits back into the number", () => {
    expect(bitsToFloat(0x4059000000000000n)).toBe(100);
    expect(bitsToFloat(floatToBits(Math.PI))).toBe(Math.PI);
    expect(floatParts(0x7ff8000000000000n).kind).toBe("nan");
  });
});

describe("float32", () => {
  it("rounds to single precision", () => {
    const p = inspectFloat(0.1, "float32");
    expect(p.bits).toBe(0x3dcccccdn);
    expect(p.exponentField).toBe(123);
    expect(p.exact).toBe("0.100000001490116119384765625");
  });

  it("overflows to infinity and keeps subnormals", () => {
    expect(inspectFloat(1e39, "float32").kind).toBe("infinity");
    expect(inspectFloat(1e-45, "float32").kind).toBe("subnormal");
    expect(inspectFloat(1e-45, "float32").exponent).toBe(-126);
  });
});

describe("endianness", () => {
  it("lists the bytes most or least significant first", () => {
    const bits = floatToBits(1);
    expect(floatBytes(bits, "float64", "big")).toEqual([0x3f, 0xf0, 0, 0, 0, 0, 0, 0]);
    expect(floatBytes(bits, "float64", "little")).toEqual([0, 0, 0, 0, 0, 0, 0xf0, 0x3f]);
    expect(floatBytes(0x3dcccccdn, "float32", "little")).toEqual([0xcd, 0xcc, 0xcc, 0x3d]);
  });
});
