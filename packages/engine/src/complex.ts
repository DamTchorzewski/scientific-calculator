import { clean, Decimal } from "./decimal";
import { CalcError } from "./errors";
import type { CallSite } from "./functions";

/** A complex number a + bi with decimal parts. */
export interface Complex {
  re: Decimal;
  im: Decimal;
}

const ZERO = new Decimal(0);
const ONE = new Decimal(1);

export const complex = (re: Decimal | number, im: Decimal | number = 0): Complex => ({
  re: new Decimal(re),
  im: new Decimal(im),
});

export const I: Complex = complex(0, 1);

/** Rounds away the noise of transcendental arithmetic in both parts (see `clean`). */
export const tidy = (z: Complex): Complex => ({ re: clean(z.re), im: clean(z.im) });

export const add = (a: Complex, b: Complex): Complex => ({
  re: a.re.plus(b.re),
  im: a.im.plus(b.im),
});

export const sub = (a: Complex, b: Complex): Complex => ({
  re: a.re.minus(b.re),
  im: a.im.minus(b.im),
});

export const mul = (a: Complex, b: Complex): Complex => ({
  re: a.re.times(b.re).minus(a.im.times(b.im)),
  im: a.re.times(b.im).plus(a.im.times(b.re)),
});

export const neg = (a: Complex): Complex => ({ re: a.re.neg(), im: a.im.neg() });

export const conj = (a: Complex): Complex => ({ re: a.re, im: a.im.neg() });

export function div(a: Complex, b: Complex, site: CallSite): Complex {
  const d = b.re.pow(2).plus(b.im.pow(2));
  if (d.isZero()) throw new CalcError("divide-by-zero", "Division by zero", site.start, site.end);
  return {
    re: a.re.times(b.re).plus(a.im.times(b.im)).div(d),
    im: a.im.times(b.re).minus(a.re.times(b.im)).div(d),
  };
}

/** |z|, the distance from 0. */
export const abs = (z: Complex): Decimal =>
  z.im.isZero() ? z.re.abs() : clean(z.re.pow(2).plus(z.im.pow(2)).sqrt());

/** The angle of z in radians, from −π to π. */
export const arg = (z: Complex): Decimal => clean(Decimal.atan2(z.im, z.re));

export function exp(z: Complex): Complex {
  const r = z.re.exp();
  return tidy({ re: r.times(z.im.cos()), im: r.times(z.im.sin()) });
}

/** The principal natural logarithm. */
export const ln = (z: Complex, site: CallSite): Complex => tidy(lnExact(z, site));

/** ln with all 50 digits, for further arithmetic. */
function lnExact(z: Complex, site: CallSite): Complex {
  if (z.re.isZero() && z.im.isZero()) {
    throw new CalcError("domain", "ln needs a value other than 0", site.start, site.end);
  }
  return { re: z.re.pow(2).plus(z.im.pow(2)).sqrt().ln(), im: Decimal.atan2(z.im, z.re) };
}

/** The principal square root, exact where the parts allow it: sqrt(-4) = 2i. */
export function sqrt(z: Complex): Complex {
  if (z.im.isZero()) {
    return z.re.isNegative() ? { re: ZERO, im: z.re.neg().sqrt() } : { re: z.re.sqrt(), im: ZERO };
  }
  const r = abs(z);
  const re = r.plus(z.re).div(2).sqrt();
  const im = r.minus(z.re).div(2).sqrt();
  return tidy({ re, im: z.im.isNegative() ? im.neg() : im });
}

/** z^w: repeated multiplication for small whole exponents (exact), exp(w·ln z) otherwise. */
export function pow(z: Complex, w: Complex, site: CallSite): Complex {
  if (w.im.isZero() && w.re.isInteger() && w.re.abs().lte(1024)) {
    let n = w.re.abs().toNumber();
    let base = z;
    let result: Complex = { re: ONE, im: ZERO };
    while (n > 0) {
      if (n % 2 === 1) result = mul(result, base);
      base = mul(base, base);
      n = Math.floor(n / 2);
    }
    return w.re.isNegative() ? div({ re: ONE, im: ZERO }, result, site) : result;
  }
  if (z.re.isZero() && z.im.isZero()) {
    if (w.re.isPositive() && !w.re.isZero()) return { re: ZERO, im: ZERO };
    throw new CalcError("divide-by-zero", "0 to this power is undefined", site.start, site.end);
  }
  return exp(mul(w, lnExact(z, site)));
}

/** The two roots of a·x² + b·x + c = 0, real or complex; one root when a = 0. */
export function quadratic(a: Decimal, b: Decimal, c: Decimal, site: CallSite): Complex[] {
  if (a.isZero()) {
    if (b.isZero()) {
      throw new CalcError("domain", "quad needs a or b other than 0", site.start, site.end);
    }
    return [{ re: c.neg().div(b), im: ZERO }];
  }
  const discriminant = b.pow(2).minus(a.times(c).times(4));
  const root = sqrt({ re: discriminant, im: ZERO });
  const twoA = a.times(2);
  const first = { re: b.neg().plus(root.re).div(twoA), im: root.im.div(twoA) };
  const second = { re: b.neg().minus(root.re).div(twoA), im: root.im.neg().div(twoA) };
  return [tidy(first), tidy(second)];
}
