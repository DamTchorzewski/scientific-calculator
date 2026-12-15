import type { AngleUnit } from "./angle";
import { clean, Decimal, PI } from "./decimal";
import { CalcError } from "./errors";

/** Where the call is in the input, for errors. */
export interface CallSite {
  start: number;
  end: number;
}

/** The largest n for n!, nCr and nPr: bigger ones take too long to be useful in a calculator. */
export const MAX_FACTORIAL = 20000;

const domain = (site: CallSite, message: string): never => {
  throw new CalcError("domain", message, site.start, site.end);
};

const ONE = new Decimal(1);

/** An angle in the given unit, as radians; whole turns are removed exactly first. */
function toRadians(x: Decimal, unit: AngleUnit): Decimal {
  if (unit === "rad") return x;
  const turn = unit === "deg" ? 360 : 400;
  return x
    .mod(turn)
    .times(PI)
    .div(turn / 2);
}

export function fromRadians(x: Decimal, unit: AngleUnit): Decimal {
  if (unit === "rad") return x;
  return x.times(unit === "deg" ? 180 : 200).div(PI);
}

export function requireInteger(x: Decimal, site: CallSite, what: string): Decimal {
  if (!x.isInteger()) domain(site, `${what} needs a whole number`);
  return x;
}

export function factorial(n: Decimal, site: CallSite): Decimal {
  if (!n.isInteger() || n.isNegative()) domain(site, "Factorial needs a whole number ≥ 0");
  if (n.gt(MAX_FACTORIAL)) {
    throw new CalcError(
      "overflow",
      `Factorial is limited to ${MAX_FACTORIAL}!`,
      site.start,
      site.end,
    );
  }
  let result = ONE;
  for (let i = 2; n.gte(i); i++) result = result.times(i);
  return result;
}

function permutations(n: Decimal, r: Decimal, site: CallSite): Decimal {
  requireInteger(n, site, "nPr");
  requireInteger(r, site, "nPr");
  if (n.isNegative() || r.isNegative() || r.gt(n)) domain(site, "nPr needs 0 ≤ r ≤ n");
  if (r.gt(MAX_FACTORIAL)) throw new CalcError("overflow", "r is too large", site.start, site.end);
  let result = ONE;
  for (let i = 0; r.gt(i); i++) result = result.times(n.minus(i));
  return result;
}

function combinations(n: Decimal, r: Decimal, site: CallSite): Decimal {
  requireInteger(n, site, "nCr");
  requireInteger(r, site, "nCr");
  if (n.isNegative() || r.isNegative() || r.gt(n)) domain(site, "nCr needs 0 ≤ r ≤ n");
  const k = Decimal.min(r, n.minus(r));
  if (k.gt(MAX_FACTORIAL)) throw new CalcError("overflow", "r is too large", site.start, site.end);
  let result = ONE;
  for (let i = 1; k.gte(i); i++) result = result.times(n.minus(k).plus(i)).div(i);
  return result.round();
}

function gcd2(a: Decimal, b: Decimal): Decimal {
  let x = a.abs();
  let y = b.abs();
  while (!y.isZero()) [x, y] = [y, x.mod(y)];
  return x;
}

/** The n-th root, real for odd roots of negative numbers: root(-8, 3) = -2. */
export function nthRoot(x: Decimal, n: Decimal, site: CallSite): Decimal {
  if (n.isZero()) domain(site, "The 0th root is undefined");
  if (x.isNegative()) {
    if (!n.isInteger() || n.mod(2).isZero()) domain(site, "An even root of a negative number");
    return clean(x.neg().pow(ONE.div(n))).neg();
  }
  return clean(x.pow(ONE.div(n)));
}

type DecimalFunction = (args: Decimal[], angle: AngleUnit, site: CallSite) => Decimal;

const unary =
  (fn: (x: Decimal, angle: AngleUnit, site: CallSite) => Decimal): DecimalFunction =>
  (args, angle, site) =>
    fn(args[0] as Decimal, angle, site);

/** The decimal implementation of every function in names.ts. */
export const DECIMAL_FUNCTIONS: Readonly<Record<string, DecimalFunction>> = {
  sin: unary((x, a) => clean(toRadians(x, a).sin())),
  cos: unary((x, a) => clean(toRadians(x, a).cos())),
  tan: unary((x, a, site) => {
    const r = toRadians(x, a);
    const cos = clean(r.cos());
    if (cos.isZero()) domain(site, "tan is undefined here");
    return clean(r.sin().div(cos));
  }),
  asin: unary((x, a, site) => {
    if (x.abs().gt(1)) domain(site, "asin needs a value from −1 to 1");
    return clean(fromRadians(x.asin(), a));
  }),
  acos: unary((x, a, site) => {
    if (x.abs().gt(1)) domain(site, "acos needs a value from −1 to 1");
    return clean(fromRadians(x.acos(), a));
  }),
  atan: unary((x, a) => clean(fromRadians(x.atan(), a))),
  sinh: unary((x) => clean(x.sinh())),
  cosh: unary((x) => clean(x.cosh())),
  tanh: unary((x) => clean(x.tanh())),
  asinh: unary((x) => clean(x.asinh())),
  acosh: unary((x, _a, site) => {
    if (x.lt(1)) domain(site, "acosh needs a value ≥ 1");
    return clean(x.acosh());
  }),
  atanh: unary((x, _a, site) => {
    if (x.abs().gte(1)) domain(site, "atanh needs a value between −1 and 1");
    return clean(x.atanh());
  }),
  sqrt: unary((x, _a, site) => {
    if (x.isNegative()) domain(site, "The square root of a negative number");
    return x.sqrt();
  }),
  cbrt: unary((x) => clean(x.cbrt())),
  root: (args, _a, site) => nthRoot(args[0] as Decimal, args[1] as Decimal, site),
  ln: unary((x, _a, site) => {
    if (!x.isPositive() || x.isZero()) domain(site, "ln needs a value > 0");
    return clean(x.ln());
  }),
  log: (args, _a, site) => {
    const x = args[0] as Decimal;
    const base = args[1] ?? new Decimal(10);
    if (!x.isPositive() || x.isZero()) domain(site, "log needs a value > 0");
    if (!base.isPositive() || base.isZero() || base.eq(1))
      domain(site, "log needs a base > 0, not 1");
    return clean(Decimal.log(x, base));
  },
  log2: unary((x, _a, site) => {
    if (!x.isPositive() || x.isZero()) domain(site, "log2 needs a value > 0");
    return clean(Decimal.log2(x));
  }),
  exp: unary((x) => clean(x.exp())),
  abs: unary((x) => x.abs()),
  floor: unary((x) => x.floor()),
  ceil: unary((x) => x.ceil()),
  round: unary((x) => x.toDecimalPlaces(0, Decimal.ROUND_HALF_UP)),
  sign: unary((x) => new Decimal(x.isZero() ? 0 : x.isNegative() ? -1 : 1)),
  ncr: (args, _a, site) => combinations(args[0] as Decimal, args[1] as Decimal, site),
  npr: (args, _a, site) => permutations(args[0] as Decimal, args[1] as Decimal, site),
  gcd: (args, _a, site) =>
    args.map((x) => requireInteger(x, site, "gcd")).reduce((a, b) => gcd2(a, b)),
  lcm: (args, _a, site) =>
    args
      .map((x) => requireInteger(x, site, "lcm"))
      .reduce((a, b) =>
        a.isZero() || b.isZero() ? new Decimal(0) : a.times(b).abs().div(gcd2(a, b)),
      ),
  min: (args) => Decimal.min(...args),
  max: (args) => Decimal.max(...args),
  sum: (args) => sum(args),
  count: (args) => new Decimal(args.length),
  mean: (args) => sum(args).div(args.length),
  median: (args) => {
    const sorted = [...args].sort((a, b) => a.comparedTo(b));
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 1
      ? (sorted[middle] as Decimal)
      : (sorted[middle - 1] as Decimal).plus(sorted[middle] as Decimal).div(2);
  },
  var: (args, _a, site) => variance(args, true, site),
  pvar: (args, _a, site) => variance(args, false, site),
  stdev: (args, _a, site) => clean(variance(args, true, site).sqrt()),
  pstdev: (args, _a, site) => clean(variance(args, false, site).sqrt()),
  // A real number is its own real part and conjugate; its argument is 0 or a half turn.
  re: unary((x) => x),
  im: unary(() => new Decimal(0)),
  conj: unary((x) => x),
  arg: unary((x, a) => (x.isNegative() ? fromRadians(PI, a) : new Decimal(0))),
};

function sum(values: Decimal[]): Decimal {
  return values.reduce((a, b) => a.plus(b), new Decimal(0));
}

/** The variance: of a sample (divided by n − 1) or of a whole population (divided by n). */
function variance(values: Decimal[], sample: boolean, site: CallSite): Decimal {
  const n = values.length - (sample ? 1 : 0);
  if (n < 1) domain(site, "The sample variance needs at least two values");
  const mean = sum(values).div(values.length);
  return sum(values.map((x) => x.minus(mean).pow(2))).div(n);
}
