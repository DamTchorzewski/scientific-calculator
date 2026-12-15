import { expect, test } from "@playwright/test";
import { blockExternalRequests, trackErrors } from "./helpers";

test.describe("math scratchpad", () => {
  test("evaluates the example sheet line by line", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/scratchpad");
    const results = page.getByTestId("pad-results");
    await expect(results).toContainText("Line 2: 12,000.00 PLN");
    await expect(results).toContainText("Line 4: 14,760.00 PLN");
    await expect(results).toContainText("Line 9: 675");
    await expect(results).toContainText("x = 2, 3");
    await expect(page.getByTestId("pad-variables")).toHaveText(
      "Variables: netto, tax, gross, monthly",
    );
    await expect(page.locator(".cm-result").first()).toBeVisible();
    errors.check();
  });

  test("typing updates the results and survives a reload", async ({ page }) => {
    await page.goto("/scratchpad");
    await page.getByRole("button", { name: "New sheet" }).click();
    const editor = page.getByRole("textbox", { name: "Scratchpad: one calculation per line" });
    await editor.click();
    for (const line of ["price = 80 EUR", "20% off price", "solve(2x + 1 = 7)", "// note"]) {
      await page.keyboard.type(line);
      // insertText: emulated Android sends Enter as a key, which CodeMirror leaves to the (absent) IME.
      await page.keyboard.insertText("\n");
    }
    const results = page.getByTestId("pad-results");
    await expect(results).toContainText("Line 1: 80.00 EUR");
    await expect(results).toContainText("Line 2: 64.00 EUR");
    await expect(results).toContainText("Line 3: x = 3");
    await expect(page.locator(".cm-result")).toHaveCount(3);
    await page.reload();
    await expect(page.getByTestId("pad-results")).toContainText("Line 2: 64.00 EUR");
  });

  test("shows an error on its line only", async ({ page, isMobile }) => {
    await page.goto("/scratchpad");
    await page.getByRole("button", { name: "New sheet" }).click();
    await page.getByRole("textbox", { name: "Scratchpad: one calculation per line" }).click();
    await page.keyboard.type("2 +");
    // The Enter key itself on desktop; see above for the emulated phone.
    if (isMobile) await page.keyboard.insertText("\n");
    else await page.keyboard.press("Enter");
    await page.keyboard.type("3 * 3");
    await expect(page.locator(".cm-result-error")).toHaveCount(1);
    await expect(page.getByTestId("pad-results")).toContainText("Line 2: 9");
  });

  test("works offline with the bundled rates and asks nothing on its own", async ({
    page,
    baseURL,
  }) => {
    const network = blockExternalRequests(page, baseURL ?? "");
    await page.goto("/scratchpad");
    await expect(page.getByTestId("rates-date")).toContainText(/NBP|ECB/);
    await expect(page.getByTestId("pad-results")).toContainText("EUR");
    network.check();
  });

  test("updates the rates from the NBP on request", async ({ page }) => {
    await page.route("https://api.nbp.pl/**", (route) =>
      route.fulfill({
        contentType: "application/json",
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify([
          {
            table: "A",
            no: "999/A/NBP/2099",
            effectiveDate: "2099-01-02",
            rates: [{ currency: "euro", code: "EUR", mid: 5 }],
          },
        ]),
      }),
    );
    await page.goto("/scratchpad");
    await page.getByRole("button", { name: "Update rates" }).click();
    await expect(page.getByTestId("rates-status")).toContainText("999/A/NBP/2099");
    await expect(page.getByTestId("rates-date")).toContainText("2 Jan 2099");
    // netto = 12000 PLN in EUR at 5 PLN per euro
    await expect(page.getByTestId("pad-results")).toContainText("Line 5: 2,400.00 EUR");
  });
});
