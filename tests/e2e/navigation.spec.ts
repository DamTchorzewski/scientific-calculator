import { expect, test } from "@playwright/test";
import { trackErrors } from "./helpers";

test("the mode switcher changes the page without a reload", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/");
  await page.evaluate(() => {
    (window as unknown as { marker: boolean }).marker = true;
  });
  const modes = page.getByRole("navigation", { name: "Modes" });
  await modes.getByRole("link", { name: "Graph" }).click();
  await expect(page).toHaveURL(/\/graph$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Function graphs");
  await expect(modes.getByRole("link", { name: "Graph" })).toHaveAttribute("aria-current", "page");
  await expect(page).toHaveTitle(/Function graphs/);
  expect(await page.evaluate(() => (window as unknown as { marker?: boolean }).marker)).toBe(true);
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Basic calculator");
  errors.check();
});
