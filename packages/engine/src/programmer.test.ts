import { describe, expect, it } from "vitest";
import { CalcError } from "./errors";
import {
  evaluateProgrammer,
  formatProgrammer,
  toBits,
  type ProgrammerOptions,
  type Radix,
} from "./programmer";

const run = (input: string, options: ProgrammerOptions = {}) => evaluateProgrammer(input, options);

describe("evaluateProgrammer", () => {
  it.each([
    ["1+2*3", 7n],
    ["(1+2)*3", 9n],
    ["7/2", 3n],
    ["-7/2", -3n],
    ["7%3", 1n],
    ["7 mod 3", 1n],
    ["0xFF", 255n],
    ["0b1010", 10n],
    ["0o17", 15n],
    ["0xff & 0x0f", 15n],
    ["12 | 3", 15n],
    ["12 ^ 10", 6n],
    ["12 xor 10", 6n],
    ["~0", -1n],
    ["not 0", -1n],
    ["1 << 4", 16n],
    ["256 >> 4", 16n],
    ["-16 >> 2", -4n],
    ["5 and 3", 1n],
    ["5 or 3", 7n],
    ["5 nand 3", -2n],
    ["5 nor 3", -8n],
    ["1 + 2 << 1", 6n],
    ["6 & 3 | 8", 10n],
    ["1 | 2 ^ 3 & 4", 3n],
    ["1_000", 1000n],
    ["--5", 5n],
  ])("%s = %d (64-bit signed)", (input, expected) => {
    expect(run(input)).toBe(expected);
  });

  it("reads numbers in the current base", () => {
    expect(run("ff + 1", { base: 16 })).toBe(256n);
    expect(run("FF", { base: 16 })).toBe(255n);
    expect(run("101", { base: 2 })).toBe(5n);
    expect(run("17", { base: 8 })).toBe(15n);
    expect(run("10 + 0x10", { base: 2 })).toBe(18n);
  });

  it("keeps word operators recognisable in hex", () => {
    expect(run("a and f", { base: 16 })).toBe(10n);
    expect(run("add", { base: 16 })).toBe(0xaddn);
  });

  it("wraps around the word", () => {
    expect(run("127 + 1", { wordSize: 8 })).toBe(-128n);
    expect(run("255 + 1", { wordSize: 8, signed: false })).toBe(0n);
    expect(run("0 - 1", { wordSize: 8, signed: false })).toBe(255n);
    expect(run("0xFFFF", { wordSize: 16 })).toBe(-1n);
    expect(run("0x7FFFFFFFFFFFFFFF + 1")).toBe(-9223372036854775808n);
    expect(run("2147483647 + 1", { wordSize: 32 })).toBe(-2147483648n);
    expect(run("1 << 64")).toBe(0n);
  });

  it("is exact for 64-bit values", () => {
    expect(run("0xFFFFFFFFFFFFFFFF", { signed: false })).toBe(18446744073709551615n);
    expect(run("9007199254740993")).toBe(9007199254740993n);
  });

  it("shifts unsigned words logically", () => {
    expect(run("0x80 >> 1", { wordSize: 8, signed: false })).toBe(64n);
    expect(run("0x80 >> 1", { wordSize: 8, signed: true })).toBe(-64n);
  });

  it.each([
    ["", "syntax"],
    ["1/0", "divide-by-zero"],
    ["1 %0", "divide-by-zero"],
    ["2 +", "syntax"],
    ["(1", "syntax"],
    ["1)", "syntax"],
    ["12a", "syntax"],
    ["zz", "unknown-name"],
    ["1 << -1", "domain"],
    ["0x", "syntax"],
    ["1.5", "syntax"],
  ])("%s gives a %s error", (input, code) => {
    try {
      run(input);
      expect.fail("should throw");
    } catch (e) {
      expect(e).toBeInstanceOf(CalcError);
      expect((e as CalcError).code).toBe(code);
    }
  });

  it("rejects a digit outside the base with its position", () => {
    try {
      run("1012", { base: 2 });
      expect.fail("should throw");
    } catch (e) {
      expect((e as CalcError).start).toBe(3);
    }
  });
});

describe("formatProgrammer", () => {
  it.each<[bigint, Radix, string]>([
    [255n, 16, "FF"],
    [255n, 2, "11111111"],
    [255n, 8, "377"],
    [255n, 10, "255"],
    [-1n, 16, "FFFFFFFFFFFFFFFF"],
    [-1n, 10, "-1"],
    [-1n, 2, "1".repeat(64)],
  ])("%d in base %d is %s", (value, radix, expected) => {
    expect(formatProgrammer(value, radix)).toBe(expected);
  });

  it("uses the word size and signedness", () => {
    expect(formatProgrammer(-1n, 16, { wordSize: 8 })).toBe("FF");
    expect(formatProgrammer(-1n, 10, { wordSize: 8, signed: false })).toBe("255");
    expect(formatProgrammer(200n, 10, { wordSize: 8 })).toBe("-56");
  });

  it("groups digits", () => {
    expect(formatProgrammer(0xabcdefn, 16, { group: true })).toBe("AB CDEF");
    expect(formatProgrammer(10n, 2, { group: true })).toBe("1010");
    expect(formatProgrammer(0b110101n, 2, { group: true })).toBe("11 0101");
    expect(formatProgrammer(-1234567n, 10, { group: true })).toBe("-1 234 567");
  });
});

describe("toBits", () => {
  it("lists the bits, most significant first", () => {
    expect(toBits(5n, 8)).toEqual([false, false, false, false, false, true, false, true]);
    expect(toBits(-1n, 8).every(Boolean)).toBe(true);
    expect(toBits(0n).length).toBe(64);
  });
});

describe("evaluateProgrammer: rotation", () => {
  const byte = { wordSize: 8 as const, signed: false };
  it.each([
    ["0b10000001 rol 1", 0b00000011n],
    ["0b10000001 ror 1", 0b11000000n],
    ["0b00000001 ror 1", 0b10000000n],
    ["0x0F rol 4", 0xf0n],
    ["0xF0 rol 12", 0x0fn],
    ["5 rol 0", 5n],
    ["5 rol 8", 5n],
    ["1 rol -1", 0x80n],
  ])("%s", (input, expected) => {
    expect(evaluateProgrammer(input, byte)).toBe(expected);
  });

  it("keeps the sign bit meaning for signed words", () => {
    expect(evaluateProgrammer("1 ror 1", { wordSize: 8, signed: true })).toBe(-128n);
    expect(evaluateProgrammer("-1 rol 3", { wordSize: 16 })).toBe(-1n);
    expect(evaluateProgrammer("0x8000000000000000 rol 1", { wordSize: 64, signed: false })).toBe(
      1n,
    );
  });
});
