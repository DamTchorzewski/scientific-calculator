import { describe, expect, it } from "vitest";
import { argumentSeparator, fromEngine, resolveSeparator, separatorOf, toEngine } from "./locale";

describe("locale separator", () => {
  it("knows the separator of a language", () => {
    expect(separatorOf("pl-PL")).toBe(",");
    expect(separatorOf("de")).toBe(",");
    expect(separatorOf("en-US")).toBe(".");
    expect(resolveSeparator("auto", "pl")).toBe(",");
    expect(resolveSeparator(".", "pl")).toBe(".");
  });

  it("turns comma input into engine input with the same length", () => {
    const typed = "log(1,5; 2) + [1,5; 2]";
    const engine = toEngine(typed, ",");
    expect(engine).toBe("log(1.5, 2) + [1.5, 2]");
    expect(engine).toHaveLength(typed.length);
    expect(toEngine("log(8, 2)", ".")).toBe("log(8, 2)");
  });

  it("writes engine output with a decimal comma", () => {
    expect(fromEngine("[1.5, -2.25e-9]", ",")).toBe("[1,5; -2,25e-9]");
    expect(fromEngine("1.5", ".")).toBe("1.5");
    expect(argumentSeparator(",")).toBe(";");
    expect(argumentSeparator(".")).toBe(",");
  });
});
