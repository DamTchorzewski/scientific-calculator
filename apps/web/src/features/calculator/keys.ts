import { argumentSeparator, type Separator } from "$lib/locale";

export type KeyAction = "equals" | "clear" | "backspace" | "negate";

/** One key of the keypad: it inserts text at the caret or runs an action. */
export interface Key {
  id: string;
  /** What the key shows. */
  label: string;
  /** The accessible name, read by screen readers. */
  name: string;
  insert?: string;
  action?: KeyAction;
  kind: "digit" | "op" | "fn" | "eq" | "util";
  /** Keyboard shortcut, for `aria-keyshortcuts` and the tooltip. */
  shortcut?: string;
}

const digit = (d: string): Key => ({
  id: `d${d}`,
  label: d,
  name: d,
  insert: d,
  kind: "digit",
  shortcut: d,
});

/** The keys of the basic mode, four columns. */
export function basicKeys(separator: Separator): Key[] {
  return [
    { id: "clear", label: "C", name: "Clear", action: "clear", kind: "util", shortcut: "Escape" },
    {
      id: "back",
      label: "⌫",
      name: "Delete last character",
      action: "backspace",
      kind: "util",
      shortcut: "Backspace",
    },
    { id: "open", label: "(", name: "Open bracket", insert: "(", kind: "op", shortcut: "(" },
    { id: "close", label: ")", name: "Close bracket", insert: ")", kind: "op", shortcut: ")" },
    { id: "percent", label: "%", name: "Percent", insert: "%", kind: "op", shortcut: "%" },
    { id: "sqrt", label: "√", name: "Square root", insert: "√", kind: "op" },
    { id: "square", label: "x²", name: "Square", insert: "²", kind: "op" },
    { id: "div", label: "÷", name: "Divide", insert: "÷", kind: "op", shortcut: "/" },
    digit("7"),
    digit("8"),
    digit("9"),
    { id: "mul", label: "×", name: "Multiply", insert: "×", kind: "op", shortcut: "*" },
    digit("4"),
    digit("5"),
    digit("6"),
    { id: "sub", label: "−", name: "Minus", insert: "−", kind: "op", shortcut: "-" },
    digit("1"),
    digit("2"),
    digit("3"),
    { id: "add", label: "+", name: "Plus", insert: "+", kind: "op", shortcut: "+" },
    { id: "negate", label: "±", name: "Change sign", action: "negate", kind: "op" },
    digit("0"),
    {
      id: "point",
      label: separator,
      name: "Decimal separator",
      insert: separator,
      kind: "digit",
      shortcut: separator,
    },
    { id: "equals", label: "=", name: "Equals", action: "equals", kind: "eq", shortcut: "Enter" },
  ];
}

/**
 * The extra keys of the scientific mode, five columns. `second` swaps functions for their inverses, `hyp` for
 * their hyperbolic versions.
 */
export function scientificKeys(separator: Separator, second: boolean, hyp: boolean): Key[] {
  const trig = (base: "sin" | "cos" | "tan"): Key => {
    const fn = `${second ? "a" : ""}${base}${hyp ? "h" : ""}`;
    const label = `${base}${hyp ? "h" : ""}${second ? "⁻¹" : ""}`;
    const names = { sin: "sine", cos: "cosine", tan: "tangent" };
    const name = `${second ? "inverse " : ""}${hyp ? "hyperbolic " : ""}${names[base]}`;
    return { id: base, label, name, insert: `${fn}()`, kind: "fn" };
  };
  const args = argumentSeparator(separator);
  return [
    trig("sin"),
    trig("cos"),
    trig("tan"),
    second
      ? { id: "ln", label: "eˣ", name: "e to the power", insert: "exp()", kind: "fn" }
      : { id: "ln", label: "ln", name: "Natural logarithm", insert: "ln()", kind: "fn" },
    second
      ? { id: "log", label: "10ˣ", name: "10 to the power", insert: "10^", kind: "fn" }
      : { id: "log", label: "log", name: "Logarithm base 10", insert: "log()", kind: "fn" },

    { id: "pow", label: "xʸ", name: "Power", insert: "^", kind: "op", shortcut: "^" },
    { id: "cube", label: "x³", name: "Cube", insert: "³", kind: "op" },
    { id: "root", label: "ʸ√x", name: "Root of any degree", insert: "root()", kind: "fn" },
    { id: "cbrt", label: "∛", name: "Cube root", insert: "∛", kind: "op" },
    { id: "logn", label: "logₙ", name: "Logarithm of any base", insert: "log()", kind: "fn" },

    { id: "pi", label: "π", name: "Pi", insert: "π", kind: "fn" },
    { id: "e", label: "e", name: "Euler's number", insert: "e", kind: "fn" },
    { id: "phi", label: "φ", name: "Golden ratio", insert: "φ", kind: "fn" },
    { id: "i", label: "i", name: "Imaginary unit", insert: "i", kind: "fn" },
    { id: "ans", label: "Ans", name: "Previous answer", insert: "ans", kind: "fn" },

    { id: "fact", label: "n!", name: "Factorial", insert: "!", kind: "op", shortcut: "!" },
    { id: "abs", label: "|x|", name: "Absolute value", insert: "abs()", kind: "fn" },
    { id: "inv", label: "1/x", name: "Reciprocal", insert: "^-1", kind: "op" },
    { id: "mod", label: "mod", name: "Modulo", insert: " mod ", kind: "op" },
    { id: "exp", label: "EE", name: "Times ten to the power", insert: "e", kind: "op" },

    { id: "lbr", label: "[", name: "Open list", insert: "[", kind: "op", shortcut: "[" },
    { id: "rbr", label: "]", name: "Close list", insert: "]", kind: "op", shortcut: "]" },
    { id: "comma", label: args, name: "Argument separator", insert: `${args} `, kind: "op" },
    {
      id: "quad",
      label: "ax²+bx+c",
      name: "Quadratic equation roots",
      insert: "quad()",
      kind: "fn",
    },
    { id: "det", label: "det", name: "Determinant of a matrix", insert: "det()", kind: "fn" },

    { id: "mean", label: "mean", name: "Mean", insert: "mean()", kind: "fn" },
    { id: "median", label: "med", name: "Median", insert: "median()", kind: "fn" },
    {
      id: "stdev",
      label: "σ",
      name: "Standard deviation of a sample",
      insert: "stdev()",
      kind: "fn",
    },
    { id: "matinv", label: "A⁻¹", name: "Inverse of a matrix", insert: "inv()", kind: "fn" },
    { id: "trans", label: "Aᵀ", name: "Transpose of a matrix", insert: "transpose()", kind: "fn" },
  ];
}
