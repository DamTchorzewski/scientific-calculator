import { describe, expect, it } from "vitest";
import { findIntersections, findZeros, tidy } from "./roots";

describe("findZeros", () => {
  it("finds simple zeros", () => {
    expect(findZeros((x) => x * x - 4, -10, 10)).toEqual([-2, 2]);
    expect(findZeros((x) => x - 1.5, -10, 10)).toEqual([1.5]);
  });

  it("finds the zeros of sin in a window", () => {
    const zeros = findZeros(Math.sin, -7, 7);
    expect(zeros).toHaveLength(5);
    expect(zeros[0]).toBeCloseTo(-2 * Math.PI, 8);
    expect(zeros[2]).toBe(0);
  });

  it("finds a touching zero", () => {
    expect(findZeros((x) => (x - 1) ** 2, -10, 10)).toEqual([1]);
  });

  it("does not take a pole for a zero", () => {
    expect(findZeros((x) => 1 / x, -10, 10)).toEqual([]);
    expect(findZeros((x) => Math.tan(x), -1.5, 1.5)).toEqual([0]);
  });

  it("skips undefined parts", () => {
    expect(findZeros((x) => (x < 0 ? Number.NaN : Math.sqrt(x) - 2), -10, 10)).toEqual([4]);
  });
});

describe("findIntersections", () => {
  it("finds where two functions meet", () => {
    expect(
      findIntersections(
        (x) => x * x,
        (x) => x + 2,
        -10,
        10,
      ),
    ).toEqual([-1, 2]);
    expect(
      findIntersections(
        (x) => x,
        (x) => x + 1,
        -10,
        10,
      ),
    ).toEqual([]);
  });
});

describe("tidy", () => {
  it("rounds float noise", () => {
    expect(tidy(-1.0000000000000002, 20)).toBe(-1);
    expect(tidy(1e-17, 20)).toBe(0);
    expect(tidy(1.23456789, 20)).toBe(1.23456789);
  });
});
