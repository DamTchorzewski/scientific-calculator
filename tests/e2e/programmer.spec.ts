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

test.describe("IEEE-754 inspector", () => {
  test("shows the bits, the exact value and both byte orders", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/programmer");
    const input = page.getByRole("textbox", { name: "Decimal value" });
    await input.fill("100");
    await expect(page.getByTestId("float-hex")).toHaveText("0x4059000000000000");
    await expect(page.getByTestId("float-big")).toHaveText("40 59 00 00 00 00 00 00");
    await expect(page.getByTestId("float-little")).toHaveText("00 00 00 00 00 00 59 40");
    await input.fill("0.1");
    await expect(page.getByTestId("float-exact")).toHaveText(
      "0.1000000000000000055511151231257827021181583404541015625",
    );
    await page.getByRole("radio", { name: "float32 · single" }).check({ force: true });
    await expect(page.getByTestId("float-hex")).toHaveText("0x3DCCCCCD");
    errors.check();
  });

  test("flips a bit with a click and the sign changes", async ({ page }) => {
    await page.goto("/programmer");
    await page.getByRole("textbox", { name: "Decimal value" }).fill("2");
    await page.getByRole("button", { name: /bit 63, sign/ }).click();
    await expect(page.getByTestId("float-value")).toHaveText("-2");
    await page.getByRole("button", { name: /next value up/ }).click();
    await expect(page.getByTestId("float-value")).toHaveText("-1.9999999999999998");
  });
});
