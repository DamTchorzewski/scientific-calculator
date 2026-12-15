import { CalcError } from "./errors";

export type WordSize = 8 | 16 | 32 | 64;
export type Radix = 2 | 8 | 10 | 16;

export interface ProgrammerOptions {
  /** Bits in a word. Default 64. */
  wordSize?: WordSize;
  /** Two's complement signed words (default) or unsigned. */
  signed?: boolean;
  /** The base numbers are typed in when they have no prefix. Default 10. */
  base?: Radix;
}

type Token =
  | { type: "number"; value: bigint; start: number; end: number }
  | { type: "op"; value: string; start: number; end: number }
  | { type: "lparen" | "rparen" | "eof"; value: string; start: number; end: number };

const WORD_OPERATORS: Record<string, string> = {
  and: "&",
  or: "|",
  xor: "^",
  not: "~",
  nand: "nand",
  nor: "nor",
  mod: "%",
  shl: "<<",
  shr: ">>",
  rol: "rol",
  ror: "ror",
};

const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz";

function parseDigits(text: string, radix: Radix, start: number): bigint {
  let value = 0n;
  const big = BigInt(radix);
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] as string;
    if (ch === "_") continue;
    const digit = DIGITS.indexOf(ch.toLowerCase());
    if (digit < 0 || digit >= radix) {
      throw new CalcError(
        "syntax",
        `“${ch}” is not a digit in base ${radix}`,
        start + i,
        start + i + 1,
      );
    }
    value = value * big + BigInt(digit);
  }
  return value;
}

function tokenize(input: string, base: Radix): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < input.length) {
    const c = input[i] as string;
    const start = i;
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (/[0-9a-zA-Z_]/.test(c)) {
      while (i < input.length && /[0-9a-zA-Z_]/.test(input[i] as string)) i++;
      const word = input.slice(start, i);
      const lower = word.toLowerCase();
      const op = WORD_OPERATORS[lower];
      if (op) {
        tokens.push({ type: "op", value: op, start, end: i });
        continue;
      }
      const prefix = /^0([xbo])/i.exec(word)?.[1]?.toLowerCase();
      if (prefix) {
        const radix: Radix = prefix === "x" ? 16 : prefix === "b" ? 2 : 8;
        if (word.length === 2) throw new CalcError("syntax", "A prefix without digits", start, i);
        tokens.push({
          type: "number",
          value: parseDigits(word.slice(2), radix, start + 2),
          start,
          end: i,
        });
        continue;
      }
      if (/^[0-9]/.test(word) || base === 16) {
        tokens.push({ type: "number", value: parseDigits(word, base, start), start, end: i });
        continue;
      }
      throw new CalcError("unknown-name", `Unknown word “${word}”`, start, i);
    }
    const two = input.slice(i, i + 2);
    if (two === "<<" || two === ">>") {
      tokens.push({ type: "op", value: two, start, end: i + 2 });
      i += 2;
      continue;
    }
    if ("+-*/%&|^~".includes(c) || c === "×" || c === "÷" || c === "−") {
      const value = c === "×" ? "*" : c === "÷" ? "/" : c === "−" ? "-" : c;
      tokens.push({ type: "op", value, start, end: i + 1 });
      i++;
      continue;
    }
    if (c === "(" || c === ")") {
      tokens.push({ type: c === "(" ? "lparen" : "rparen", value: c, start, end: i + 1 });
      i++;
      continue;
    }
    throw new CalcError("syntax", `Unexpected character “${c}”`, start, start + 1);
  }
  tokens.push({ type: "eof", value: "", start: input.length, end: input.length });
  return tokens;
}

/** C-like binding powers of the binary operators, loosest first. */
const BINARY_POWER: Record<string, number> = {
  "|": 10,
  nor: 10,
  "^": 20,
  "&": 30,
  nand: 30,
  "<<": 40,
  ">>": 40,
  rol: 40,
  ror: 40,
  "+": 50,
  "-": 50,
  "*": 60,
  "/": 60,
  "%": 60,
};
const PREFIX_POWER = 70;

/** Wraps a value to a word: two's complement for signed words, modulo 2^bits for unsigned ones. */
export function wrap(value: bigint, wordSize: WordSize = 64, signed = true): bigint {
  return signed ? BigInt.asIntN(wordSize, value) : BigInt.asUintN(wordSize, value);
}

/**
 * Evaluates an integer expression on fixed-size words with bitwise operators. Every intermediate result wraps to
 * the word; division truncates toward zero. Throws CalcError.
 */
export function evaluateProgrammer(input: string, options: ProgrammerOptions = {}): bigint {
  const wordSize = options.wordSize ?? 64;
  const signed = options.signed ?? true;
  const tokens = tokenize(input, options.base ?? 10);
  let pos = 0;
  const peek = () => tokens[pos] as Token;
  const next = () => tokens[pos++] as Token;
  const w = (v: bigint) => wrap(v, wordSize, signed);

  const prefix = (): bigint => {
    const token = next();
    if (token.type === "number") return w(token.value);
    if (token.type === "lparen") {
      const value = expression(0);
      const close = next();
      if (close.type !== "rparen") {
        throw new CalcError("syntax", "A bracket is not closed", token.start, token.end);
      }
      return value;
    }
    if (
      token.type === "op" &&
      (token.value === "-" || token.value === "~" || token.value === "+")
    ) {
      if (peek().type === "eof") {
        throw new CalcError(
          "syntax",
          `“${token.value}” needs a number after it`,
          token.start,
          token.end,
        );
      }
      const arg = expression(PREFIX_POWER);
      return token.value === "-" ? w(-arg) : token.value === "~" ? w(~arg) : arg;
    }
    if (token.type === "eof") {
      throw new CalcError("syntax", "The expression ends too early", token.start, token.end);
    }
    throw new CalcError("syntax", `Unexpected “${token.value}”`, token.start, token.end);
  };

  const expression = (minPower: number): bigint => {
    let left = prefix();
    for (;;) {
      const token = peek();
      if (token.type !== "op") break;
      const power = BINARY_POWER[token.value];
      if (power === undefined || power <= minPower) break;
      next();
      if (peek().type === "eof") {
        throw new CalcError(
          "syntax",
          `“${token.value}” needs a number after it`,
          token.start,
          token.end,
        );
      }
      const right = expression(power);
      left = apply(token.value, left, right, token);
    }
    return left;
  };

  const apply = (op: string, a: bigint, b: bigint, token: Token): bigint => {
    switch (op) {
      case "+":
        return w(a + b);
      case "-":
        return w(a - b);
      case "*":
        return w(a * b);
      case "/":
      case "%":
        if (b === 0n)
          throw new CalcError("divide-by-zero", "Division by zero", token.start, token.end);
        return w(op === "/" ? a / b : a % b);
      case "&":
        return w(a & b);
      case "|":
        return w(a | b);
      case "^":
        return w(a ^ b);
      case "nand":
        return w(~(a & b));
      case "nor":
        return w(~(a | b));
      case "<<":
      case ">>": {
        if (b < 0n) throw new CalcError("domain", "A negative shift", token.start, token.end);
        const shift = b >= BigInt(wordSize) ? BigInt(wordSize) : b;
        if (op === "<<") return w(a << shift);
        // Arithmetic shift for signed words (the sign is kept), logical for unsigned ones.
        return w(signed ? a >> shift : BigInt.asUintN(wordSize, a) >> shift);
      }
      case "rol":
      case "ror": {
        // Rotation inside the word: bits that leave one end come back at the other.
        const size = BigInt(wordSize);
        const n = ((b % size) + size) % size;
        const left = op === "rol" ? n : (size - n) % size;
        const u = BigInt.asUintN(wordSize, a);
        return w(BigInt.asUintN(wordSize, (u << left) | (u >> ((size - left) % size))));
      }
    }
    throw new CalcError("syntax", `Unknown operator “${op}”`, token.start, token.end);
  };

  if (peek().type === "eof") throw new CalcError("syntax", "The expression is empty", 0, 0);
  const result = expression(0);
  const rest = peek();
  if (rest.type !== "eof") {
    throw new CalcError("syntax", `Unexpected “${rest.value}”`, rest.start, rest.end);
  }
  return result;
}

export interface FormatProgrammerOptions {
  wordSize?: WordSize;
  signed?: boolean;
  /** Puts a space between groups of digits (4 for bases 2 and 16, 3 for 8 and 10). Default false. */
  group?: boolean;
}

/**
 * Writes a word in a base. Bases 2, 8 and 16 show the word's bits (two's complement for negative values, like
 * the Windows calculator); base 10 shows the signed or unsigned value.
 */
export function formatProgrammer(
  value: bigint,
  radix: Radix,
  options: FormatProgrammerOptions = {},
): string {
  const wordSize = options.wordSize ?? 64;
  const signed = options.signed ?? true;
  const word = wrap(value, wordSize, signed);
  const text =
    radix === 10 ? word.toString(10) : BigInt.asUintN(wordSize, word).toString(radix).toUpperCase();
  if (!options.group) return text;
  const size = radix === 2 || radix === 16 ? 4 : 3;
  const negative = text.startsWith("-");
  const digits = negative ? text.slice(1) : text;
  const groups: string[] = [];
  for (let end = digits.length; end > 0; end -= size)
    groups.unshift(digits.slice(Math.max(0, end - size), end));
  return (negative ? "-" : "") + groups.join(" ");
}

/** The bits of a word, most significant first, for a bit-toggle view. */
export function toBits(value: bigint, wordSize: WordSize = 64): boolean[] {
  const unsigned = BigInt.asUintN(wordSize, value);
  return Array.from(
    { length: wordSize },
    (_, i) => ((unsigned >> BigInt(wordSize - 1 - i)) & 1n) === 1n,
  );
}
