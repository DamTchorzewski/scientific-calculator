import { expect, test } from "@playwright/test";
import { trackErrors } from "./helpers";

test.describe("unit converter", () => {
  test("converts both ways with swap", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/converter");
    await page.getByRole("radio", { name: "Length" }).check({ force: true });
    await page.getByLabel("From", { exact: true }).selectOption("mi");
    await page.getByLabel("To", { exact: true }).selectOption("km");
    await page.getByRole("textbox", { name: "Value" }).fill("1");
    await expect(page.getByTestId("convert-result")).toHaveText("1.609344");
    await page.getByRole("button", { name: "Swap units" }).click();
    await expect(page.getByLabel("From", { exact: true })).toHaveValue("km");
    await expect(page.getByTestId("convert-result")).toHaveText("1");
    errors.check();
  });

  test("converts temperature and binary data units exactly", async ({ page }) => {
    await page.goto("/converter");
    await page.getByRole("radio", { name: "Temperature" }).check({ force: true });
    await page.getByLabel("From", { exact: true }).selectOption("c");
    await page.getByLabel("To", { exact: true }).selectOption("f");
    await page.getByRole("textbox", { name: "Value" }).fill("100");
    await expect(page.getByTestId("convert-result")).toHaveText("212");
    await page.getByRole("radio", { name: "Data" }).check({ force: true });
    await page.getByLabel("From", { exact: true }).selectOption("MiB");
    await page.getByLabel("To", { exact: true }).selectOption("KiB");
    await page.getByRole("textbox", { name: "Value" }).fill("1");
    await expect(page.getByTestId("convert-result")).toHaveText("1024");
  });

  test("copies the result", async ({ page, context, browserName }) => {
    test.skip(browserName !== "chromium", "clipboard permission");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/converter");
    await page.getByRole("textbox", { name: "Value" }).fill("2");
    await page.getByRole("button", { name: "Copy result" }).click();
    await expect(page.getByText(/^Copied /)).toBeVisible();
  });
});
