import { describe, expect, it } from "vitest";
import { ENGINE_NAME } from "./index";

describe("package", () => {
  it("exports its name", () => {
    expect(ENGINE_NAME).toBe("@damreboot/calc-engine");
  });
});
