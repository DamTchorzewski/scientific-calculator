import { expect, test } from "@playwright/test";

test.describe("installable and offline", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "service workers in Chromium");

  test("links a valid manifest with icons", async ({ page, request }) => {
    await page.goto("/");
    const href = await page.locator('link[rel="manifest"]').getAttribute("href");
    expect(href).toBe("/manifest.webmanifest");
    const manifest = (await (await request.get(href ?? "")).json()) as {
      display: string;
      start_url: string;
      icons: { src: string; purpose?: string }[];
    };
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    expect(manifest.icons.some((i) => i.purpose === "maskable")).toBe(true);
    for (const icon of manifest.icons) {
      expect((await request.get(icon.src)).status(), icon.src).toBe(200);
    }
  });

  test("reloads offline on any route and still calculates", async ({ page, context }) => {
    await page.goto("/");
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await expect
      .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
      .toBe(true);

    await context.setOffline(true);
    await page.goto("/scientific");
    const input = page.getByRole("textbox", { name: "Expression" });
    await input.fill("sqrt(2)^2 + 0.1 + 0.2");
    await input.press("Enter");
    await expect(page.getByTestId("result")).toHaveText("2.3");

    await page.getByRole("link", { name: "Graph" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Function graphs" })).toBeVisible();
    await context.setOffline(false);
  });
});
