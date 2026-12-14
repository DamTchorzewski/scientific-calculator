import { expect, test } from "@playwright/test";
import { trackErrors } from "./helpers";

test.describe("programmer mode", () => {
  test("shows all four bases at once and wraps to the word", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/programmer");
    const input = page.getByRole("textbox", { name: "Expression" });
    await input.fill("0xFF + 1");
    await input.press("Enter");
    await expect(page.getByTestId("base-dec")).toHaveText("256");
    await expect(page.getByTestId("base-hex")).toContainText("100");
    await expect(page.getByTestId("base-bin")).toContainText("1 0000 0000");
    await page.getByRole("radio", { name: "BYTE" }).check({ force: true });
    await expect(page.getByTestId("base-dec")).toHaveText("0");
    errors.check();
  });

  test("two's complement and rotation", async ({ page }) => {
    await page.goto("/programmer");
    await page.getByRole("radio", { name: "BYTE" }).check({ force: true });
    const input = page.getByRole("textbox", { name: "Expression" });
    await input.fill("0 - 1");
    await input.press("Enter");
    await expect(page.getByTestId("base-hex")).toHaveText("FF");
    await expect(page.getByTestId("base-dec")).toHaveText("-1");
    await input.fill("0x81 rol 1");
    await input.press("Enter");
    await expect(page.getByTestId("base-hex")).toHaveText("3");
  });

  test("clicking a bit changes the value at once", async ({ page }) => {
    await page.goto("/programmer");
    await page.getByRole("radio", { name: "BYTE" }).check({ force: true });
    await page.getByRole("button", { name: /^Bit 3 [01]$/ }).click();
    await expect(page.getByTestId("base-dec")).toHaveText("8");
    await page.getByRole("button", { name: /^Bit 0 [01]$/ }).click();
    await expect(page.getByTestId("base-dec")).toHaveText("9");
    await expect(page.getByRole("button", { name: /^Bit 0 [01]$/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});
