import { expect, test, type Page } from "@playwright/test";
import { trackErrors } from "./helpers";

const expression = (page: Page) => page.getByRole("textbox", { name: "Expression" });
const result = (page: Page) => page.getByTestId("result");
const announcement = (page: Page) => page.getByTestId("announcement");

async function open(page: Page, path = "/", separator: "." | "," = "."): Promise<void> {
  await page.goto(path);
  await page.getByRole("combobox", { name: "Decimal" }).selectOption(separator);
}

test.describe("basic calculator", () => {
  test("types an expression with the keyboard and announces the exact result", async ({ page }) => {
    const errors = trackErrors(page);
    await open(page);
    await expression(page).fill("0.1 + 0.2");
    await expect(result(page)).toContainText("= 0.3");
    await expression(page).press("Enter");
    await expect(result(page)).toHaveText("0.3");
    await expect(announcement(page)).toHaveText("Result: 0.3");
    await expect(page.getByTestId("previous")).toHaveText("0.1 + 0.2 =");
    errors.check();
  });

  test("clicks keys and continues from the answer", async ({ page }) => {
    await open(page);
    for (const key of ["7", "Multiply", "6", "Equals"]) {
      await page.getByRole("button", { name: key, exact: true }).click();
    }
    await expect(result(page)).toHaveText("42");
    await page.getByRole("button", { name: "Plus", exact: true }).click();
    await expect(expression(page)).toHaveValue("ans+");
    await page.getByRole("button", { name: "8", exact: true }).click();
    await page.getByRole("button", { name: "Equals" }).click();
    await expect(result(page)).toHaveText("50");
  });

  test("highlights a syntax error while typing", async ({ page }) => {
    await open(page);
    await expression(page).fill("2 + * 3");
    await expect(expression(page)).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#expression-error")).toBeVisible();
    await expect(page.locator(".mirror mark")).toHaveText("*");
    await expression(page).fill("2 + 3");
    await expect(expression(page)).not.toHaveAttribute("aria-invalid", "true");
  });

  test("uses a decimal comma, also from the numpad", async ({ page }) => {
    await open(page, "/", ",");
    await expression(page).click();
    await page.keyboard.type("1");
    await page.keyboard.press("NumpadDecimal");
    await page.keyboard.type("5*2");
    await expect(expression(page)).toHaveValue("1,5*2");
    await page.keyboard.press("Enter");
    await expect(result(page)).toHaveText("3");
    await expression(page).fill("1/4");
    await expression(page).press("Enter");
    await expect(result(page)).toHaveText("0,25");
  });

  test("pastes an expression with Ctrl+V", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "clipboard permissions");
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await open(page);
    await page.evaluate(() => navigator.clipboard.writeText("(2 + 3) × 4 =\n"));
    await expression(page).click();
    await page.keyboard.press("ControlOrMeta+V");
    await expect(expression(page)).toHaveValue("(2 + 3) × 4");
    await page.keyboard.press("Enter");
    await expect(result(page)).toHaveText("20");
    // Clean text goes through the browser's own paste (no paste blocking); an operator still continues from Ans.
    await page.evaluate(() => navigator.clipboard.writeText("*2"));
    await page.keyboard.press("ControlOrMeta+V");
    await expect(expression(page)).toHaveValue("ans*2");
    await expression(page).fill("");
    await page.evaluate(() => navigator.clipboard.writeText("7-2"));
    await page.keyboard.press("ControlOrMeta+V");
    await expect(expression(page)).toHaveValue("7-2");
  });

  test("history inserts an expression or a result, pins and exports", async ({ page }) => {
    await open(page);
    await expression(page).fill("6*7");
    await expression(page).press("Enter");
    await expression(page).fill("1+1");
    await expression(page).press("Enter");
    const history = page.getByRole("tabpanel", { name: "History" });
    await history.getByRole("button", { name: "Insert result 42" }).click();
    await expect(expression(page)).toHaveValue("42");
    await page.getByRole("button", { name: "C, Clear" }).click();
    await history.getByRole("button", { name: "Insert 6*7" }).click();
    await expect(expression(page)).toHaveValue("6*7");
    await history.getByRole("button", { name: "Pin 6*7" }).click();
    await expect(history.locator("li").first()).toContainText("6*7");
    const [csv] = await Promise.all([
      page.waitForEvent("download"),
      history.getByRole("button", { name: "Export CSV" }).click(),
    ]);
    expect(csv.suggestedFilename()).toMatch(/\.csv$/);
    const [txt] = await Promise.all([
      page.waitForEvent("download"),
      history.getByRole("button", { name: "Export TXT" }).click(),
    ]);
    expect(txt.suggestedFilename()).toMatch(/\.txt$/);
    await history.getByRole("button", { name: "Clear" }).click();
    await expect(history.locator("li")).toHaveCount(1);
  });

  test("memory stores, adds and recalls", async ({ page }) => {
    await open(page);
    await expression(page).fill("10");
    await page.getByRole("button", { name: "MS" }).click();
    await expression(page).fill("5");
    await page.getByRole("button", { name: "M+" }).click();
    await expect(announcement(page)).toHaveText("Memory is 15");
    await page.getByRole("tab", { name: /Memory/ }).click();
    await expect(page.getByRole("tabpanel", { name: /Memory/ })).toContainText("15");
    await page.getByRole("button", { name: "C, Clear" }).click();
    await page.getByRole("button", { name: "MR" }).click();
    await expect(expression(page)).toHaveValue("15");
  });

  test("keeps history between visits", async ({ page }) => {
    await open(page);
    await expression(page).fill("2^10");
    await expression(page).press("Enter");
    await page.reload();
    await expect(page.getByRole("tabpanel", { name: "History" })).toContainText("1024");
  });
});

test.describe("scientific calculator", () => {
  test("uses the angle unit and inverse keys", async ({ page }) => {
    await open(page, "/scientific");
    await page.getByRole("radio", { name: "Degrees" }).check();
    await page.getByRole("button", { name: "sin, sine", exact: true }).click();
    await expect(expression(page)).toHaveValue("sin()");
    await expression(page).fill("sin(30)");
    await expression(page).press("Enter");
    await expect(result(page)).toHaveText("0.5");
    await page.getByRole("radio", { name: "Radians", exact: true }).check();
    await expression(page).fill("cos(pi)");
    await expression(page).press("Enter");
    await expect(result(page)).toHaveText("-1");
    await page.getByRole("button", { name: "2nd" }).click();
    await expect(page.getByRole("button", { name: "sin⁻¹, inverse sine" })).toBeVisible();
  });

  test("assigns a variable and uses it", async ({ page }) => {
    await open(page, "/scientific");
    await expression(page).fill("x = 12");
    await expression(page).press("Enter");
    await expect(announcement(page)).toHaveText("x is 12");
    await expression(page).fill("2x + 5");
    await expression(page).press("Enter");
    await expect(result(page)).toHaveText("29");
    await page.getByRole("tab", { name: "Variables" }).click();
    await expect(page.getByRole("tabpanel", { name: "Variables" })).toContainText("x = 12");
  });

  test("calculates complex numbers, roots, statistics and matrices", async ({ page }) => {
    await open(page, "/scientific");
    const cases: [string, string][] = [
      ["(2+3i)(1-i)", "5 + i"],
      ["quad(1, 2, 5)", "[-1 + 2i, -1 - 2i]"],
      ["mean([2, 4, 9])", "5"],
      ["det([[1, 2], [3, 4]])", "-2"],
      ["log(8, 2)", "3"],
    ];
    for (const [input, output] of cases) {
      await expression(page).fill(input);
      await expression(page).press("Enter");
      await expect(result(page)).toHaveText(output);
    }
    await page.getByLabel("Complex results").check();
    await expression(page).fill("sqrt(-4)");
    await expression(page).press("Enter");
    await expect(result(page)).toHaveText("2i");
  });

  test("switches to engineering notation", async ({ page }) => {
    await open(page, "/scientific");
    await page.getByRole("combobox", { name: "Notation" }).selectOption("engineering");
    await expression(page).fill("12345");
    await expression(page).press("Enter");
    await expect(result(page)).toHaveText("12.345e3");
  });
});
