import { describe, expect, it } from "vitest";
import type { RateTable } from "./currency";
import {
  evaluateSheet,
  groupDigits,
  lineTone,
  SAMPLE_SHEET,
  sheetVariables,
  stripComment,
} from "./scratchpad";

const rates: RateTable = {
  source: "NBP",
  table: "test",
  date: "2026-12-14",
  base: "PLN",
  rates: { PLN: "1", EUR: "4.25", USD: "4" },
};

const run = (text: string) =>
  evaluateSheet(text.split("\n"), { rates }).map((r) =>
    r.kind === "value" ? r.display : r.kind === "error" ? `error: ${r.message}` : r.kind,
  );

describe("scratchpad", () => {
  it("evaluates plain math, keeps variables and skips comments", () => {
    expect(run("// costs\nx = 12\n2x + 5\n\n# done")).toEqual([
      "comment",
      "12",
      "29",
      "empty",
      "comment",
    ]);
  });

  it("carries currencies and converts with in", () => {
    expect(run("netto = 12000 PLN\ngross = netto * 1.23\nnetto in EUR\n100 USD + 50 EUR")).toEqual([
      "12,000.00 PLN",
      "14,760.00 PLN",
      "2,823.53 EUR",
      "153.13 USD",
    ]);
  });

  it("reads percentages like a sentence", () => {
    expect(run("15% of 4500\n20% off 80\n8% on 100\n100 PLN + 23%\n200 - 10%")).toEqual([
      "675",
      "64",
      "108",
      "123.00 PLN",
      "180",
    ]);
  });

  it("converts units of one dimension and refuses others", () => {
    expect(run("5 km + 300 m\n2 GiB in MB\n90 minutes in h\n3 kg in km")).toEqual([
      "5.3 km",
      "2,147.483648 MB",
      "1.5 h",
      "error: kg cannot be converted to km",
    ]);
  });

  it("divides values of one dimension into a plain ratio", () => {
    expect(run("a1 = 300 EUR\na1 / (100 EUR)")).toEqual(["300.00 EUR", "3"]);
  });

  it("lets a variable shadow a unit", () => {
    expect(run("t = 5\nt * 2")).toEqual(["5", "10"]);
  });

  it("sums the block above with total and reads ans", () => {
    expect(run("10 PLN\n20 PLN\n5 EUR\ntotal\nans * 2")).toEqual([
      "10.00 PLN",
      "20.00 PLN",
      "5.00 EUR",
      "51.25 PLN",
      "102.50 PLN",
    ]);
  });

  it("solves and differentiates", () => {
    expect(run("solve(x^2 - 5x + 6 = 0)\ndiff(x^3)\nsolve(cos(x) = x)")).toEqual([
      "x = 2, 3",
      "3x^2",
      "≈ x = 0.739085133215",
    ]);
  });

  it("reports errors per line and keeps going", () => {
    const out = run("2 +\n3 * 3\nsin = 4");
    expect(out[0]).toMatch(/^error: /);
    expect(out[1]).toBe("9");
    expect(out[2]).toMatch(/built-in/);
  });

  it("evaluates the sample sheet without errors", () => {
    const results = evaluateSheet(SAMPLE_SHEET.split("\n"), { rates });
    expect(results.filter((r) => r.kind === "error")).toEqual([]);
    expect(sheetVariables(results)).toEqual(["netto", "tax", "gross", "monthly"]);
  });

  it("strips comments and groups digits", () => {
    expect(stripComment("2 + 2 // four")).toBe("2 + 2 ");
    expect(groupDigits("1234567.891")).toBe("1,234,567.891");
    expect(groupDigits("-1000")).toBe("-1,000");
    expect(groupDigits("1.5e20")).toBe("1.5e20");
  });
});

describe("lineTone", () => {
  const tone = (line: string) => lineTone(line, evaluateSheet([line], { rates })[0]);
  it("marks a variable set to a plain value as input", () => {
    expect(tone("netto = 12000 PLN")).toBe("input");
    expect(tone("tax = 23%")).toBe("input");
    expect(tone("n = -1000.5")).toBe("input");
  });
  it("marks a variable worked out from an expression as computed", () => {
    expect(tone("a = 2 * (1 + 3)")).toBe("computed");
  });
  it("leaves plain lines, comments and errors without a tone", () => {
    expect(tone("2 + 2")).toBeUndefined();
    expect(tone("// note")).toBeUndefined();
    expect(tone("x = (")).toBeUndefined();
  });
});
