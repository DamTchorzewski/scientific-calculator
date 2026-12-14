/** How many arguments each function takes: [minimum, maximum]. The implementations are in functions.ts. */
export const FUNCTION_ARITY: Readonly<Record<string, readonly [number, number]>> = {
  sin: [1, 1],
  cos: [1, 1],
  tan: [1, 1],
  asin: [1, 1],
  acos: [1, 1],
  atan: [1, 1],
  sinh: [1, 1],
  cosh: [1, 1],
  tanh: [1, 1],
  asinh: [1, 1],
  acosh: [1, 1],
  atanh: [1, 1],
  sqrt: [1, 1],
  cbrt: [1, 1],
  root: [2, 2],
  ln: [1, 1],
  log: [1, 2],
  log2: [1, 1],
  exp: [1, 1],
  abs: [1, 1],
  floor: [1, 1],
  ceil: [1, 1],
  round: [1, 1],
  sign: [1, 1],
  ncr: [2, 2],
  npr: [2, 2],
  gcd: [2, Infinity],
  lcm: [2, Infinity],
  min: [1, Infinity],
  max: [1, Infinity],
};

/** Other spellings of a function name. */
export const FUNCTION_ALIASES: Readonly<Record<string, string>> = {
  arcsin: "asin",
  arccos: "acos",
  arctan: "atan",
  lg: "log",
  sgn: "sign",
  comb: "ncr",
  perm: "npr",
};

export const CONSTANTS = ["pi", "e", "tau", "phi"] as const;
export type ConstantName = (typeof CONSTANTS)[number];

/** Words the parser treats as operators, never as names. */
export const KEYWORDS = new Set(["mod"]);

export function isFunctionName(name: string): boolean {
  return Object.hasOwn(FUNCTION_ARITY, name) || Object.hasOwn(FUNCTION_ALIASES, name);
}

export function canonicalFunction(name: string): string {
  return FUNCTION_ALIASES[name] ?? name;
}

/**
 * Splits a run of letters into known names, longest first: `pix` → `pi`, `x`; `sinx` → `sin`, `x`.
 * Returns undefined when the run cannot be split completely.
 */
export function splitName(name: string, isKnown: (part: string) => boolean): string[] | undefined {
  if (name === "") return [];
  for (let length = name.length; length > 0; length--) {
    const head = name.slice(0, length);
    if (!isKnown(head)) continue;
    const rest = splitName(name.slice(length), isKnown);
    if (rest) return [head, ...rest];
  }
  return undefined;
}
