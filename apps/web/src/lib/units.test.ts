import { format } from "@damreboot/calc-engine";
import { describe, expect, it } from "vitest";
import { CATEGORIES, convert, findUnit } from "./units";

const category = (id: string) => {
  const c = CATEGORIES.find((x) => x.id === id);
  if (!c) throw new Error(id);
  return c;
};
const conv = (id: string, value: string, from: string, to: string) =>
  format(convert(value, category(id), from, to));

describe("unit table", () => {
  it("has the ten categories with valid defaults and unique ids", () => {
    expect(CATEGORIES.map((c) => c.id)).toEqual([
      "length",
      "mass",
      "temperature",
      "time",
      "speed",
      "data",
      "area",
      "volume",
      "energy",
      "pressure",
    ]);
    for (const c of CATEGORIES) {
      expect(new Set(c.units.map((u) => u.id)).size).toBe(c.units.length);
      expect(() => findUnit(c, c.defaults[0])).not.toThrow();
      expect(() => findUnit(c, c.defaults[1])).not.toThrow();
      for (const u of c.units) expect(Number(conv(c.id, "1", u.id, u.id))).toBe(1);
    }
  });

  it.each([
    ["length", "1", "mi", "km", "1.609344"],
    ["length", "1", "ft", "in", "12"],
    ["length", "100", "cm", "m", "1"],
    ["mass", "1", "lb", "oz", "16"],
    ["mass", "1", "kg", "lb", "2.20462262184878"],
    ["temperature", "100", "c", "f", "212"],
    ["temperature", "-40", "f", "c", "-40"],
    ["temperature", "0", "k", "c", "-273.15"],
    ["temperature", "98.6", "f", "k", "310.15"],
    ["time", "1.5", "h", "min", "90"],
    ["time", "1", "d", "s", "86400"],
    ["speed", "100", "kmh", "ms", "27.7777777777778"],
    ["speed", "60", "mph", "kmh", "96.56064"],
    ["data", "1", "GiB", "MiB", "1024"],
    ["data", "1", "MB", "KB", "1000"],
    ["data", "1", "MiB", "B", "1048576"],
    ["data", "1", "B", "bit", "8"],
    ["data", "1", "GB", "GiB", "0.931322574615479"],
    ["area", "1", "ha", "m2", "10000"],
    ["area", "1", "ft2", "in2", "144"],
    ["volume", "1", "gal", "l", "3.785411784"],
    ["volume", "1", "l", "ml", "1000"],
    ["energy", "1", "kwh", "j", "3600000"],
    ["energy", "1", "kcal", "kj", "4.184"],
    ["pressure", "1", "atm", "pa", "101325"],
    ["pressure", "1", "bar", "psi", "14.5037737730209"],
    ["pressure", "760", "mmhg", "atm", "1"],
  ])("%s: %s %s = %s %s", (id, value, from, to, expected) => {
    expect(conv(id, value, from, to)).toBe(expected);
  });

  it("converts both ways back to the start", () => {
    const there = convert("123.456", category("volume"), "floz", "galuk");
    expect(format(convert(there, category("volume"), "galuk", "floz"))).toBe("123.456");
  });
});
