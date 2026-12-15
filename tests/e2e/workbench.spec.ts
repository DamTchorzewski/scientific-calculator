import { expect, test } from "@playwright/test";
import { trackErrors } from "./helpers";

test.describe("workbench", () => {
  test("shows the scratchpad, the plotter and the IEEE-754 inspector together", async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.goto("/workbench");
    await expect(page.getByRole("heading", { level: 1, name: "Workbench" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Scratchpad" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Plotter" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "IEEE-754 inspector" })).toBeVisible();
    await expect(page.getByTestId("pad-results")).toContainText("Line 2: 12,000.00 PLN");
    await expect(page.locator("canvas")).toBeVisible();
    errors.check();
  });

  test("puts the three panes in one row on a wide screen", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "a wide-screen layout");
    await page.setViewportSize({ width: 1680, height: 1000 });
    await page.goto("/workbench");
    const tops = await page
      .locator(".workbench .slot")
      .evaluateAll((slots) => slots.map((s) => Math.round(s.getBoundingClientRect().top)));
    expect(tops).toHaveLength(3);
    expect(new Set(tops).size).toBe(1);
  });
});
