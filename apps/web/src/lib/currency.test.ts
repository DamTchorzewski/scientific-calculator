import { Decimal } from "@damreboot/calc-engine";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  BUNDLED_RATES,
  convertCurrency,
  currentRates,
  fetchRates,
  NBP_URL,
  parseNbp,
} from "./currency";

const answer = [
  {
    table: "A",
    no: "243/A/NBP/2099",
    effectiveDate: "2099-12-15",
    rates: [
      { currency: "euro", code: "EUR", mid: 4.25 },
      { currency: "dolar", code: "USD", mid: 4 },
    ],
  },
];

describe("currency", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("bundles a dated NBP or ECB snapshot with PLN as the base", () => {
    expect(BUNDLED_RATES.rates.PLN).toBe("1");
    expect(BUNDLED_RATES.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Object.keys(BUNDLED_RATES.rates).length).toBeGreaterThan(20);
    expect(currentRates()).toBe(BUNDLED_RATES);
  });

  it("parses the NBP answer and refuses anything else", () => {
    const table = parseNbp(answer);
    expect(table).toMatchObject({ source: "NBP", date: "2099-12-15", table: "243/A/NBP/2099" });
    expect(table.rates).toEqual({ PLN: "1", EUR: "4.25", USD: "4" });
    expect(() => parseNbp({})).toThrow();
    expect(() => parseNbp([{ effectiveDate: "x", rates: [] }])).toThrow();
  });

  it("converts through PLN exactly", () => {
    const table = parseNbp(answer);
    expect(convertCurrency(new Decimal(100), "USD", "EUR", table).toFixed(4)).toBe("94.1176");
    expect(convertCurrency(new Decimal(17), "eur", "pln", table).toString()).toBe("72.25");
  });

  it("fetches on request, keeps the table and prefers it when newer", async () => {
    const fetcher = vi.fn(() => Promise.resolve(new Response(JSON.stringify(answer))));
    const table = await fetchRates(fetcher);
    expect(fetcher).toHaveBeenCalledWith(NBP_URL, expect.objectContaining({ credentials: "omit" }));
    expect(table.date).toBe("2099-12-15");
    expect(currentRates().date).toBe("2099-12-15");
  });

  it("fails on an error answer and keeps the old table", async () => {
    const fetcher = vi.fn(() => Promise.resolve(new Response("", { status: 503 })));
    await expect(fetchRates(fetcher)).rejects.toThrow("503");
    expect(currentRates()).toBe(BUNDLED_RATES);
  });
});
