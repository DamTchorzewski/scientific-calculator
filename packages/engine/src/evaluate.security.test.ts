import { describe, expect, it } from "vitest";
import type { Node } from "./ast";
import { compile } from "./compile";
import { CalcError } from "./errors";
import { evaluate } from "./evaluate";

describe("names never reach the object prototype", () => {
  const symbol = (name: string): Node => ({ type: "symbol", name, start: 0, end: name.length });
  const call = (name: string): Node => ({
    type: "call",
    name,
    args: [{ type: "number", value: "1", start: 0, end: 1 }],
    start: 0,
    end: 1,
  });

  it.each(["constructor", "__proto__", "toString", "hasOwnProperty"])(
    "rejects the symbol %s in a hand-made tree",
    (name) => {
      expect(() => evaluate(symbol(name))).toThrow(CalcError);
      expect(compile(symbol(name))()).toBeNaN();
    },
  );

  it.each(["constructor", "toString", "valueOf"])("rejects the function %s", (name) => {
    expect(() => evaluate(call(name))).toThrow(CalcError);
    expect(() => compile(call(name))).toThrow(CalcError);
  });
});
