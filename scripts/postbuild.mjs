// Runs after the workspace build: enforces the size budget of the web app (apps/web/dist) and writes a summary for
// GitHub Actions. Standard: reops/standards/performance.md (size budget)

import { appendFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const DIST = "apps/web/dist";
/** The whole web build (fonts included). */
const BUDGET_BYTES = 1500 * 1000;
/** The JavaScript the first screen needs (entry chunk), gzip not counted. */
const ENTRY_BUDGET_BYTES = 200 * 1000;

const files = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else
      files.push({
        file: path.relative(DIST, full).replaceAll("\\", "/"),
        size: statSync(full).size,
      });
  }
};
walk(DIST);

const total = files.reduce((sum, f) => sum + f.size, 0);
const entry = files.filter((f) => /^assets\/index-[\w-]+\.js$/.test(f.file));
const entrySize = entry.reduce((sum, f) => sum + f.size, 0);
const kb = (n) => `${(n / 1000).toFixed(1)} kB`;

console.log(`- Build: ${files.length} files, ${kb(total)} (budget ${kb(BUDGET_BYTES)})`);
console.log(`- Entry JS: ${kb(entrySize)} (budget ${kb(ENTRY_BUDGET_BYTES)})`);
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    `### Build size\n\n| | Size | Budget |\n| --- | --- | --- |\n| apps/web/dist | ${kb(total)} | ${kb(BUDGET_BYTES)} |\n| entry JS | ${kb(entrySize)} | ${kb(ENTRY_BUDGET_BYTES)} |\n`,
  );
}
if (total > BUDGET_BYTES || entrySize > ENTRY_BUDGET_BYTES) {
  console.error("Size budget exceeded.");
  process.exit(1);
}
