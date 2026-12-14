/** A node of the syntax tree; `start`/`end` point back into the input for error messages. */
export type Node =
  | { type: "number"; value: string; start: number; end: number; grouped?: boolean }
  | { type: "symbol"; name: string; start: number; end: number }
  | { type: "unary"; op: "-" | "+" | "√" | "∛"; arg: Node; start: number; end: number }
  | {
      type: "binary";
      op: "+" | "-" | "*" | "/" | "^" | "mod";
      left: Node;
      right: Node;
      /** True for implicit multiplication (`2π`, `3(4)`), for printing. */
      implicit?: boolean;
      start: number;
      end: number;
    }
  | { type: "postfix"; op: "!" | "%"; arg: Node; start: number; end: number }
  | { type: "call"; name: string; args: Node[]; start: number; end: number }
  /** `[1, 2, 3]` is a list, `[[1, 2], [3, 4]]` a matrix (a list of rows). */
  | { type: "list"; items: Node[]; start: number; end: number };
