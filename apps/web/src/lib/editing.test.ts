import { describe, expect, it } from "vitest";
import { backspace, cleanPaste, continuesFromAnswer, insertAt, toggleNegation } from "./editing";

describe("editing", () => {
  it("inserts at the caret and over a selection", () => {
    expect(insertAt("12", 1, 1, "+")).toEqual({ text: "1+2", caret: 2 });
    expect(insertAt("1234", 1, 3, "0")).toEqual({ text: "104", caret: 2 });
  });

  it("puts the caret inside the brackets of a function", () => {
    expect(insertAt("2", 1, 1, "sin()")).toEqual({ text: "2sin()", caret: 5 });
  });

  it("deletes backwards", () => {
    expect(backspace("123", 3, 3)).toEqual({ text: "12", caret: 2 });
    expect(backspace("123", 0, 0)).toEqual({ text: "123", caret: 0 });
    expect(backspace("123", 0, 2)).toEqual({ text: "3", caret: 0 });
  });

  it("knows which keys continue from the answer", () => {
    expect(continuesFromAnswer("+")).toBe(true);
    expect(continuesFromAnswer("×")).toBe(true);
    expect(continuesFromAnswer("^2")).toBe(true);
    expect(continuesFromAnswer("mod ")).toBe(true);
    expect(continuesFromAnswer("7")).toBe(false);
    expect(continuesFromAnswer("sin()")).toBe(false);
  });

  it("negates and un-negates", () => {
    expect(toggleNegation("2+3")).toBe("-(2+3)");
    expect(toggleNegation("-(2+3)")).toBe("2+3");
    expect(toggleNegation("-(1)+(2)")).toBe("-(-(1)+(2))");
    expect(toggleNegation("")).toBe("-");
  });

  it("cleans pasted text", () => {
    expect(cleanPaste("  2 + 3\n× 4 =\n")).toBe("2 + 3 × 4");
    expect(cleanPaste("=SUM")).toBe("SUM");
  });
});
