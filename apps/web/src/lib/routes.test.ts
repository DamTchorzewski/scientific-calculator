import { describe, expect, it } from "vitest";
import manifestText from "../../public/manifest.webmanifest?raw";
import { documentTitle, NOT_FOUND, PRODUCT_NAME, resolveRoute, ROUTES } from "./routes";

describe("routes", () => {
  it("resolves every route by its path", () => {
    for (const route of ROUTES) expect(resolveRoute(route.path)).toBe(route);
  });

  it("ignores a trailing slash", () => {
    expect(resolveRoute("/graph/").path).toBe("/graph");
  });

  it("gives NOT_FOUND for an unknown path", () => {
    expect(resolveRoute("/nope")).toBe(NOT_FOUND);
  });

  it("builds the document title", () => {
    expect(documentTitle(resolveRoute("/"))).toBe("Basic calculator · Calqo");
  });

  it("keeps the PWA manifest's name in step with PRODUCT_NAME", () => {
    const manifest = JSON.parse(manifestText) as { name: string; short_name: string };
    expect(manifest.name).toBe(PRODUCT_NAME);
    expect(manifest.short_name).toBe(PRODUCT_NAME);
  });
});
