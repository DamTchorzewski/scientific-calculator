// Raw screenshots for the README boards: desktop at 1440x900 scale 2, phone at 390x844 scale 3, dark theme.
// Run: pnpm readme:shots (live site; SITE_URL=http://localhost:4173 for a local preview), then pnpm readme:showcase.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(path.join(process.cwd(), "package.json"));
const { chromium } = require("@playwright/test");
const URL = process.env.SITE_URL ?? "https://scientific-calculator.damreboot.pl";
const OUT = process.argv[2] ?? ".scratch/readme-shots";
fs.mkdirSync(OUT, { recursive: true });

const desk = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };
const mob = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
};

const browser = await chromium.launch();
async function shoot(opts, route, name, act) {
  const ctx = await browser.newContext({ ...opts, colorScheme: "dark", reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto(URL + route, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  if (act) {
    await act(page);
    await page.waitForTimeout(500);
  }
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await ctx.close();
  console.log("shot", name);
}

const scientific = async (page) => {
  const input = page.getByRole("textbox", { name: "Expression" });
  for (const e of ["quad(1, -5, 6)", "sqrt(2) * sin(pi/4)", "12!", "0.1 + 0.2"]) {
    await input.fill(e);
    await input.press("Enter");
  }
  await input.fill("ln(e^3) + 2^10");
};
const programmer = async (page) => {
  const input = page.getByRole("textbox", { name: "Expression" });
  await input.fill("0xC0FFEE xor 0b1010");
  await input.press("Enter");
};
const converter = async (page) => {
  await page
    .getByRole("tab", { name: "Data" })
    .click()
    .catch(() => {});
  await page.getByRole("textbox", { name: "Value" }).fill("2.5");
};

for (const [route, act] of [
  ["workbench"],
  ["scratchpad"],
  ["scientific", scientific],
  ["programmer", programmer],
  ["graph"],
  ["converter", converter],
])
  await shoot(desk, `/${route}`, `desk-${route}`, act);
for (const [route, act] of [["graph"], ["programmer", programmer], ["scientific", scientific]])
  await shoot(mob, `/${route}`, `mob-${route}`, act);
await browser.close();
