import { expect, test } from "@playwright/test";
import { trackErrors } from "./helpers";

test.describe("function graphs", () => {
  test("draws sin(x) and lists its zeros", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/graph");
    const f1 = page.getByRole("textbox", { name: "f1(x) =" });
    await f1.fill("sin(x)");
    await page.getByRole("button", { name: "Remove f2" }).click();
    const points = page.getByTestId("points");
    await expect(points).toContainText("f1 zero at x = 0");
    await expect(points).toContainText("f1 zero at x = 3.14159265");
    errors.check();
  });

  test("finds where two functions meet", async ({ page }) => {
    await page.goto("/graph");
    await page.getByRole("textbox", { name: "f1(x) =" }).fill("x");
    await page.getByRole("textbox", { name: "f2(x) =" }).fill("2 - x");
    await expect(page.getByTestId("points")).toContainText("f1 and f2 meet at (1, 1)");
  });

  test("shows coordinates under the cursor", async ({ page, isMobile }) => {
    test.skip(isMobile, "hover needs a mouse");
    await page.goto("/graph");
    const canvas = page.locator("canvas");
    const box = await canvas.boundingBox();
    if (!box) throw new Error("no canvas");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.getByTestId("cursor")).toContainText("x = ");
  });

  test("traces a function with the keyboard", async ({ page, isMobile }) => {
    test.skip(isMobile, "keyboard flow");
    await page.goto("/graph");
    await page.getByRole("textbox", { name: "f1(x) =" }).fill("x^2");
    await page.getByRole("button", { name: "Remove f2" }).click();
    await page.getByRole("button", { name: "Trace" }).click();
    await expect(page.getByRole("button", { name: "Trace" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const trace = page.getByTestId("trace");
    await expect(trace).toContainText("f1(0) = 0");
    await page.locator("canvas").press("Shift+ArrowRight");
    await expect(trace).toContainText("f1(1) = 1");
    await page.locator("canvas").press("Shift+ArrowRight");
    await expect(trace).toContainText("f1(2) = 4");
  });

  test("exports PNG and SVG", async ({ page }) => {
    await page.goto("/graph");
    const [png] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Export PNG" }).click(),
    ]);
    expect(png.suggestedFilename()).toMatch(/\.png$/);
    const [svg] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Export SVG" }).click(),
    ]);
    expect(svg.suggestedFilename()).toMatch(/\.svg$/);
  });
});
