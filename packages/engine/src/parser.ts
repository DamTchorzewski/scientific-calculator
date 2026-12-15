import type { Node } from "./ast";
import { CalcError } from "./errors";
import {
  canonicalFunction,
  CONSTANTS,
  FUNCTION_ARITY,
  isFunctionName,
  KEYWORDS,
  splitName,
} from "./names";
import { tokenize, type Token } from "./tokenizer";

export interface ParseOptions {
  /** Names of variables the expression may use besides the constants and `ans` (graphs pass `["x"]`). */
  variables?: readonly string[];
  /** Close brackets left open at the end (`sin(30` reads as `sin(30)`), like a pocket calculator. */
  autoCloseBrackets?: boolean;
}

/**
 * Binding powers, loosest first. A Pratt parser keeps reading operators while their binding power is greater
 * than the one it was called with. See docs/engine.md for the table.
 */
const BP = {
  additive: 10,
  multiplicative: 20,
  prefix: 30,
  power: 40,
  postfix: 50,
} as const;

/** Parses an expression into a syntax tree. Throws CalcError with the position of the first problem. */
export function parse(input: string, options: ParseOptions = {}): Node {
  return new Parser(input, options).parseAll();
}

class Parser {
  readonly #tokens: Token[];
  #pos = 0;
  readonly #variables: ReadonlySet<string>;
  readonly #autoClose: boolean;

  constructor(input: string, options: ParseOptions) {
    this.#tokens = tokenize(input);
    this.#variables = new Set((options.variables ?? []).map((v) => v.toLowerCase()));
    this.#autoClose = options.autoCloseBrackets ?? false;
  }

  parseAll(): Node {
    if (this.#peek().type === "eof") throw new CalcError("syntax", "The expression is empty", 0, 0);
    const node = this.#expression(0);
    const next = this.#peek();
    if (next.type === "rparen" || next.type === "rbracket") {
      throw new CalcError("syntax", "This bracket closes nothing", next.start, next.end);
    }
    if (next.type !== "eof") {
      throw new CalcError("syntax", `Unexpected “${next.value}”`, next.start, next.end);
    }
    return node;
  }

  #peek(): Token {
    return this.#tokens[this.#pos] as Token;
  }

  #next(): Token {
    const token = this.#peek();
    if (token.type !== "eof") this.#pos++;
    return token;
  }

  #isKnown = (name: string): boolean =>
    isFunctionName(name) ||
    (CONSTANTS as readonly string[]).includes(name) ||
    name === "ans" ||
    this.#variables.has(name);

  /** Replaces a name token that is not known by the known names it is made of (`pix` → `pi` `x`). */
  #splitUnknownName(token: Token): void {
    if (token.type !== "name" || this.#isKnown(token.value) || KEYWORDS.has(token.value)) return;
    const parts = splitName(token.value, this.#isKnown);
    if (!parts) {
      throw new CalcError("unknown-name", `Unknown name “${token.value}”`, token.start, token.end);
    }
    let offset = token.start;
    const replacement = parts.map((part) => {
      const t: Token = { type: "name", value: part, start: offset, end: offset + part.length };
      offset += part.length;
      return t;
    });
    this.#tokens.splice(this.#pos, 1, ...replacement);
  }

  #expression(minBp: number): Node {
    let left = this.#prefix();
    for (;;) {
      const token = this.#peek();
      this.#splitUnknownName(token);
      const bp = this.#infixPower(token, left);
      if (bp <= minBp) break;
      left = this.#infix(left);
    }
    return left;
  }

  /** The binding power of the token after `left`, 0 when it ends the expression. */
  #infixPower(token: Token, left: Node): number {
    switch (token.type) {
      case "operator":
        switch (token.value) {
          case "+":
          case "-":
            return BP.additive;
          case "*":
          case "/":
            return BP.multiplicative;
          case "^":
            return BP.power;
          case "!":
          case "%":
            return BP.postfix;
          case "√":
          case "∛":
            return BP.multiplicative; // implicit: 2√3
          default:
            return 0;
        }
      case "name":
        return BP.multiplicative; // `mod`, or implicit multiplication: 2pi, 3sin(x)
      case "number":
        if (left.type === "number" && !left.grouped) {
          throw new CalcError(
            "syntax",
            "Two numbers in a row: add an operator",
            token.start,
            token.end,
          );
        }
        return BP.multiplicative;
      case "lparen":
      case "lbracket":
        return BP.multiplicative; // 2(3), (1)(2), 2[1, 2]
      default:
        return 0;
    }
  }

  #infix(left: Node): Node {
    const token = this.#peek();
    if (token.type === "operator") {
      switch (token.value) {
        case "!":
        case "%":
          this.#next();
          return { type: "postfix", op: token.value, arg: left, start: left.start, end: token.end };
        case "^": {
          this.#next();
          const right = this.#expression(BP.power - 1); // right-associative
          return { type: "binary", op: "^", left, right, start: left.start, end: right.end };
        }
        case "+":
        case "-":
        case "*":
        case "/": {
          this.#next();
          const power =
            token.value === "+" || token.value === "-" ? BP.additive : BP.multiplicative;
          const right = this.#operand(power, token);
          return {
            type: "binary",
            op: token.value,
            left,
            right,
            start: left.start,
            end: right.end,
          };
        }
      }
    }
    if (token.type === "name" && token.value === "mod") {
      this.#next();
      const right = this.#operand(BP.multiplicative, token);
      return { type: "binary", op: "mod", left, right, start: left.start, end: right.end };
    }
    // Implicit multiplication: the next token starts an operand.
    const right = this.#expression(BP.multiplicative);
    return {
      type: "binary",
      op: "*",
      left,
      right,
      implicit: true,
      start: left.start,
      end: right.end,
    };
  }

  /** The right operand of a binary operator, with a clear message when it is missing. */
  #operand(power: number, operator: Token): Node {
    const next = this.#peek();
    if (
      next.type === "eof" ||
      next.type === "rparen" ||
      next.type === "rbracket" ||
      next.type === "comma"
    ) {
      throw new CalcError(
        "syntax",
        `“${operator.value}” needs a number after it`,
        operator.start,
        operator.end,
      );
    }
    return this.#expression(power);
  }

  #prefix(): Node {
    const first = this.#peek();
    this.#splitUnknownName(first);
    const token = this.#next();
    switch (token.type) {
      case "number":
        return { type: "number", value: token.value, start: token.start, end: token.end };
      case "name":
        return this.#name(token);
      case "lparen": {
        const inner = this.#expression(0);
        const end = this.#closeBracket(token);
        return inner.type === "number"
          ? { ...inner, start: token.start, end, grouped: true }
          : { ...inner, start: token.start, end };
      }
      case "lbracket": {
        const items: Node[] = [];
        if (this.#peek().type !== "rbracket") {
          for (;;) {
            items.push(this.#expression(0));
            if (this.#peek().type !== "comma") break;
            this.#next();
          }
        }
        const close = this.#peek();
        if (close.type !== "rbracket") {
          if (close.type === "eof" && this.#autoClose) {
            return { type: "list", items, start: token.start, end: close.end };
          }
          throw new CalcError(
            "syntax",
            close.type === "eof"
              ? "A square bracket is not closed"
              : `Expected “]” instead of “${close.value}”`,
            close.type === "eof" ? token.start : close.start,
            close.type === "eof" ? token.end : close.end,
          );
        }
        this.#next();
        if (items.length === 0) {
          throw new CalcError("syntax", "The list is empty", token.start, close.end);
        }
        return { type: "list", items, start: token.start, end: close.end };
      }
      case "rbracket":
        throw new CalcError("syntax", "This bracket closes nothing", token.start, token.end);
      case "operator":
        if (
          token.value === "-" ||
          token.value === "+" ||
          token.value === "√" ||
          token.value === "∛"
        ) {
          const arg = this.#operand(BP.prefix, token);
          return { type: "unary", op: token.value, arg, start: token.start, end: arg.end };
        }
        throw new CalcError(
          "syntax",
          `“${token.value}” needs a number before it`,
          token.start,
          token.end,
        );
      case "rparen":
        throw new CalcError("syntax", "Expected a number before “)”", token.start, token.end);
      case "comma":
        throw new CalcError("syntax", "Unexpected “,”", token.start, token.end);
      case "eof":
        throw new CalcError("syntax", "The expression ends too early", token.start, token.end);
    }
  }

  #name(token: Token): Node {
    if (KEYWORDS.has(token.value)) {
      throw new CalcError(
        "syntax",
        `“${token.value}” needs a number before it`,
        token.start,
        token.end,
      );
    }
    if (!isFunctionName(token.value)) {
      return { type: "symbol", name: token.value, start: token.start, end: token.end };
    }
    const name = canonicalFunction(token.value);
    const [min, max] = FUNCTION_ARITY[name] ?? [1, 1];
    if (this.#peek().type !== "lparen") {
      // `sin 30`: the function applies to the next operand, binding like a prefix minus.
      if (min > 1) {
        throw new CalcError("syntax", `${name} needs brackets: ${name}(…)`, token.start, token.end);
      }
      const arg = this.#operand(BP.prefix, token);
      return { type: "call", name, args: [arg], start: token.start, end: arg.end };
    }
    const open = this.#next();
    const args: Node[] = [];
    if (this.#peek().type !== "rparen") {
      for (;;) {
        args.push(this.#expression(0));
        if (this.#peek().type !== "comma") break;
        this.#next();
      }
    }
    const end = this.#closeBracket(open);
    if (args.length < min || args.length > max) {
      const expected =
        min === max ? `${min}` : max === Infinity ? `at least ${min}` : `${min} or ${max}`;
      throw new CalcError(
        "syntax",
        `${name} takes ${expected} argument${min === 1 && max === 1 ? "" : "s"}, got ${args.length}`,
        token.start,
        end,
      );
    }
    return { type: "call", name, args, start: token.start, end };
  }

  /** Consumes the `)` that closes `open` and returns the end position. */
  #closeBracket(open: Token): number {
    const token = this.#peek();
    if (token.type === "rparen") {
      this.#next();
      return token.end;
    }
    if (token.type === "eof" && this.#autoClose) return token.end;
    if (token.type === "eof") {
      throw new CalcError("syntax", "A bracket is not closed", open.start, open.end);
    }
    throw new CalcError(
      "syntax",
      `Expected “)” instead of “${token.value}”`,
      token.start,
      token.end,
    );
  }
}
