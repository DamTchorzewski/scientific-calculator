// Refreshes the exchange rates bundled with the app (apps/web/src/data/rates.json): the snapshot the currency
// conversion uses until the user fetches newer rates. Source: NBP table A (mid rates in PLN, public, no key); the
// ECB reference rates (EUR based) are the fallback, converted to PLN through their EUR/PLN rate.
// Run: `pnpm rates:update` (needs a connection). See docs/architecture.md, "Currency rates".

import { writeFileSync } from "node:fs";

const OUT = new URL("../apps/web/src/data/rates.json", import.meta.url);
const NBP = "https://api.nbp.pl/api/exchangerates/tables/A/?format=json";
const ECB = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";

async function fromNbp() {
  const response = await fetch(NBP, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`NBP answered ${response.status}`);
  const [table] = await response.json();
  const rates = { PLN: "1" };
  for (const r of table.rates) rates[r.code] = String(r.mid);
  return { source: "NBP", table: table.no, date: table.effectiveDate, base: "PLN", rates };
}

async function fromEcb() {
  const response = await fetch(ECB);
  if (!response.ok) throw new Error(`ECB answered ${response.status}`);
  const xml = await response.text();
  const date = /time=['"](\d{4}-\d{2}-\d{2})['"]/.exec(xml)?.[1];
  const perEuro = Object.fromEntries(
    [...xml.matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([\d.]+)['"]/g)].map((m) => [
      m[1],
      Number(m[2]),
    ]),
  );
  const pln = perEuro.PLN;
  if (!date || !pln) throw new Error("ECB rates without a date or PLN");
  // PLN per unit of X = (PLN per EUR) / (X per EUR); 6 significant digits, like the source.
  const rates = { PLN: "1", EUR: String(pln) };
  for (const [code, rate] of Object.entries(perEuro)) {
    if (code !== "PLN") rates[code] = String(Number((pln / rate).toPrecision(6)));
  }
  return { source: "ECB", table: `eurofxref ${date}`, date, base: "PLN", rates };
}

let snapshot;
try {
  snapshot = await fromNbp();
} catch (error) {
  console.warn(`NBP failed (${error.message}), using the ECB rates`);
  snapshot = await fromEcb();
}
writeFileSync(OUT, `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(
  `${snapshot.source} ${snapshot.date}: ${Object.keys(snapshot.rates).length} currencies`,
);
