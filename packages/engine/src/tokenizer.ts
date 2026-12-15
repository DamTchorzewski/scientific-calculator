import { CalcError } from "./errors";

export type TokenType =
  "number" | "name" | "operator" | "lparen" | "rparen" | "lbracket" | "rbracket" | "comma" | "eof";

export interface Token {
  type: TokenType;
  /** The normalised text: `×` becomes `*`, `π` becomes `pi`, `²` becomes `^2` (as two tokens). */
  value: string;
  start: number;
  end: number;
}

/** Characters with the same meaning as an ASCII operator. */
const OPERATOR_ALIASES: Record<string, string> = {
  "×": "*",
  "·": "*",
  "⋅": "*",
  "÷": "/",
  "∕": "/",
  "−": "-",
  "–": "-",
  "√": "√",
  "∛": "∛",
};
const OPERATORS = new Set(["+", "-", "*", "/", "^", "!", "%"]);
/** Symbols that are names. */
const NAME_SYMBOLS: Record<string, string> = { π: "pi", τ: "tau", φ: "phi", ℯ: "e" };
const SUPERSCRIPTS: Record<string, string> = { "²": "2", "³": "3" };

const isDigit = (c: string | undefined): boolean => c !== undefined && c >= "0" && c <= "9";
const isLetter = (c: string | undefined): boolean => c !== undefined && /[A-Za-z_]/.test(c);

/** Splits an expression into tokens. Whitespace separates tokens and is otherwise ignored. */
export function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const push = (type: TokenType, value: string, start: number, end: number) => {
    tokens.push({ type, value, start, end });
  };

  while (i < input.length) {
    const c = input[i] as string;
    const start = i;

    if (/\s/.test(c)) {
      i++;
      continue;
    }

    if (isDigit(c) || (c === "." && isDigit(input[i + 1]))) {
      while (isDigit(input[i])) i++;
      if (input[i] === ".") {
        i++;
        while (isDigit(input[i])) i++;
      }
      if (input[i] === ".") {
        throw new CalcError("syntax", "A number has two decimal points", i, i + 1);
      }
      // An exponent only when digits follow: `2e3` is 2000, `2e` is 2 times e.
      if (input[i] === "e" || input[i] === "E") {
        const sign = input[i + 1] === "+" || input[i + 1] === "-" ? 1 : 0;
        if (isDigit(input[i + 1 + sign])) {
          i += 1 + sign;
          while (isDigit(input[i])) i++;
        }
      }
      push("number", input.slice(start, i), start, i);
      continue;
    }

    if (isLetter(c)) {
      while (isLetter(input[i]) || isDigit(input[i])) i++;
      push("name", input.slice(start, i).toLowerCase(), start, i);
      continue;
    }

    const symbol = NAME_SYMBOLS[c];
    if (symbol) {
      push("name", symbol, start, i + 1);
      i++;
      continue;
    }

    const superscript = SUPERSCRIPTS[c];
    if (superscript) {
      push("operator", "^", start, i + 1);
      push("number", superscript, start, i + 1);
      i++;
      continue;
    }

    if (c === "*" && input[i + 1] === "*") {
      push("operator", "^", start, i + 2);
      i += 2;
      continue;
    }

    const operator = OPERATOR_ALIASES[c] ?? (OPERATORS.has(c) ? c : undefined);
    if (operator) {
      push("operator", operator, start, i + 1);
      i++;
      continue;
    }

    if (c === "(" || c === ")") {
      push(c === "(" ? "lparen" : "rparen", c, start, i + 1);
      i++;
      continue;
    }
    // Square brackets build lists and matrices: [1, 2, 3], [[1, 2], [3, 4]].
    if (c === "[" || c === "]") {
      push(c === "[" ? "lbracket" : "rbracket", c, start, i + 1);
      i++;
      continue;
    }
    if (c === "," || c === ";") {
      push("comma", ",", start, i + 1);
      i++;
      continue;
    }

    throw new CalcError("syntax", `Unexpected character “${c}”`, start, start + 1);
  }

  push("eof", "", input.length, input.length);
  return tokens;
}
