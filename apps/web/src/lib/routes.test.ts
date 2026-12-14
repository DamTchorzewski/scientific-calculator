import { describe, expect, it } from "vitest";
import { documentTitle, NOT_FOUND, resolveRoute, ROUTES } from "./routes";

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
    expect(documentTitle(resolveRoute("/"))).toBe("Basic calculator · Scientific Calculator");
  });
});
