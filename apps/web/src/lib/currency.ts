import { Decimal } from "@damreboot/calc-engine";
import bundled from "../data/rates.json";
import { readStored, writeStored } from "./storage";

/**
 * A table of exchange rates: how many PLN one unit of each currency is worth (the NBP's mid rates), with the date
 * the bank published them. Rates are strings, so the engine reads them exactly.
 */
export interface RateTable {
  source: "NBP" | "ECB";
  /** The bank's table number, `242/A/NBP/2026`. */
  table: string;
  /** The publication date, `YYYY-MM-DD`. */
  date: string;
  base: "PLN";
  rates: Record<string, string>;
}

/** NBP table A: about 30 currencies, mid rates in PLN. Public, no key, sends CORS headers. */
export const NBP_URL = "https://api.nbp.pl/api/exchangerates/tables/A/?format=json";
const KEY = "calc.rates";

/** The rates bundled with this build (scripts/update-rates.mjs). */
export const BUNDLED_RATES = bundled as RateTable;

function isTable(value: unknown): value is RateTable {
  if (typeof value !== "object" || value === null) return false;
  const t = value as Partial<RateTable>;
  return (
    (t.source === "NBP" || t.source === "ECB") &&
    typeof t.date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(t.date) &&
    typeof t.rates === "object" &&
    Object.values(t.rates).every((r) => typeof r === "string" && /^\d+(\.\d+)?$/.test(r))
  );
}

/** The newest rates this browser has: the ones fetched last, or the bundled snapshot when that is newer. */
export function currentRates(): RateTable {
  const stored = readStored<unknown>(KEY, null);
  if (isTable(stored) && stored.date >= BUNDLED_RATES.date) return stored;
  return BUNDLED_RATES;
}

/** Turns the NBP's answer into a table; throws on anything unexpected. */
export function parseNbp(json: unknown): RateTable {
  const first = Array.isArray(json) ? (json[0] as unknown) : undefined;
  if (typeof first !== "object" || first === null)
    throw new Error("Unexpected answer from the NBP");
  const t = first as { no?: unknown; effectiveDate?: unknown; rates?: unknown };
  if (typeof t.effectiveDate !== "string" || !Array.isArray(t.rates)) {
    throw new Error("Unexpected answer from the NBP");
  }
  const rates: Record<string, string> = { PLN: "1" };
  for (const r of t.rates as { code?: unknown; mid?: unknown }[]) {
    if (typeof r.code === "string" && /^[A-Z]{3}$/.test(r.code) && typeof r.mid === "number") {
      rates[r.code] = String(r.mid);
    }
  }
  const table: RateTable = {
    source: "NBP",
    table: typeof t.no === "string" ? t.no : "",
    date: t.effectiveDate,
    base: "PLN",
    rates,
  };
  if (!isTable(table) || Object.keys(rates).length < 2) {
    throw new Error("Unexpected answer from the NBP");
  }
  return table;
}

/**
 * Fetches today's NBP table, keeps it in this browser and returns it. Only on the user's request: nothing is sent
 * on its own (privacy.md). The request carries no data of the user.
 */
export async function fetchRates(fetcher: typeof fetch = fetch): Promise<RateTable> {
  const response = await fetcher(NBP_URL, {
    headers: { Accept: "application/json" },
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!response.ok) throw new Error(`The NBP answered ${String(response.status)}`);
  const table = parseNbp(await response.json());
  writeStored(KEY, table);
  return table;
}

/** Whether the table has a rate for a currency code (upper or lower case). */
export const hasCurrency = (table: RateTable, code: string): boolean =>
  Object.hasOwn(table.rates, code.toUpperCase());

/** PLN per one unit of the currency. */
export function rateOf(table: RateTable, code: string): Decimal {
  const rate = table.rates[code.toUpperCase()];
  if (rate === undefined) throw new Error(`No rate for ${code.toUpperCase()}`);
  return new Decimal(rate);
}

/** Converts an amount between two currencies through PLN. */
export function convertCurrency(
  amount: Decimal,
  from: string,
  to: string,
  table: RateTable,
): Decimal {
  return amount.times(rateOf(table, from)).div(rateOf(table, to));
}
