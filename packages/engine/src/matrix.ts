import { clean, Decimal } from "./decimal";
import { CalcError } from "./errors";
import type { CallSite } from "./functions";

/** A matrix as rows of real numbers; every row has the same length. */
export type Matrix = Decimal[][];

/** The largest matrix the calculator works with. */
export const MAX_MATRIX_SIZE = 6;

const fail = (site: CallSite, message: string): never => {
  throw new CalcError("domain", message, site.start, site.end);
};

export const rows = (m: Matrix): number => m.length;
export const cols = (m: Matrix): number => m[0]?.length ?? 0;

const at = (m: Matrix, r: number, c: number): Decimal => (m[r] as Decimal[])[c] as Decimal;

function sameShape(a: Matrix, b: Matrix, site: CallSite, what: string): void {
  if (rows(a) !== rows(b) || cols(a) !== cols(b)) {
    fail(site, `${what} needs matrices of the same size`);
  }
}

export function add(a: Matrix, b: Matrix, site: CallSite): Matrix {
  sameShape(a, b, site, "Adding");
  return a.map((row, r) => row.map((x, c) => x.plus(at(b, r, c))));
}

export function sub(a: Matrix, b: Matrix, site: CallSite): Matrix {
  sameShape(a, b, site, "Subtracting");
  return a.map((row, r) => row.map((x, c) => x.minus(at(b, r, c))));
}

export const scale = (m: Matrix, k: Decimal): Matrix => m.map((row) => row.map((x) => x.times(k)));

export function mul(a: Matrix, b: Matrix, site: CallSite): Matrix {
  if (cols(a) !== rows(b)) {
    fail(site, `A ${rows(a)}×${cols(a)} matrix cannot multiply a ${rows(b)}×${cols(b)} matrix`);
  }
  return a.map((_, r) =>
    Array.from({ length: cols(b) }, (_, c) => {
      let total = new Decimal(0);
      for (let k = 0; k < cols(a); k++) total = total.plus(at(a, r, k).times(at(b, k, c)));
      return total;
    }),
  );
}

export const transpose = (m: Matrix): Matrix =>
  Array.from({ length: cols(m) }, (_, c) => m.map((row) => row[c] as Decimal));

function requireSquare(m: Matrix, site: CallSite, what: string): void {
  if (rows(m) !== cols(m)) fail(site, `${what} needs a square matrix`);
}

const minor = (m: Matrix, skipRow: number, skipCol: number): Matrix =>
  m.filter((_, r) => r !== skipRow).map((row) => row.filter((_, c) => c !== skipCol));

/** The determinant by cofactor expansion: exact for decimal entries, fast enough up to 6×6. */
export function det(m: Matrix, site: CallSite): Decimal {
  requireSquare(m, site, "det");
  const n = rows(m);
  if (n === 1) return at(m, 0, 0);
  if (n === 2)
    return at(m, 0, 0)
      .times(at(m, 1, 1))
      .minus(at(m, 0, 1).times(at(m, 1, 0)));
  let total = new Decimal(0);
  for (let c = 0; c < n; c++) {
    if (at(m, 0, c).isZero()) continue;
    const term = at(m, 0, c).times(det(minor(m, 0, c), site));
    total = c % 2 === 0 ? total.plus(term) : total.minus(term);
  }
  return total;
}

/** The inverse as the adjugate divided by the determinant. */
export function inverse(m: Matrix, site: CallSite): Matrix {
  requireSquare(m, site, "inv");
  const d = det(m, site);
  if (d.isZero()) fail(site, "This matrix has no inverse (its determinant is 0)");
  const n = rows(m);
  if (n === 1) return [[new Decimal(1).div(d)]];
  return Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => {
      const cofactor = det(minor(m, c, r), site);
      return clean(((r + c) % 2 === 0 ? cofactor : cofactor.neg()).div(d));
    }),
  );
}

export function identity(n: number): Matrix {
  return Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => new Decimal(r === c ? 1 : 0)),
  );
}

/** M^n for a whole n; n = −1 is the inverse. */
export function power(m: Matrix, n: Decimal, site: CallSite): Matrix {
  requireSquare(m, site, "A matrix power");
  if (!n.isInteger()) fail(site, "A matrix power needs a whole exponent");
  if (n.abs().gt(1024)) fail(site, "A matrix power is limited to ±1024");
  let base = n.isNegative() ? inverse(m, site) : m;
  let k = n.abs().toNumber();
  let result = identity(rows(m));
  while (k > 0) {
    if (k % 2 === 1) result = mul(result, base, site);
    base = mul(base, base, site);
    k = Math.floor(k / 2);
  }
  return result;
}
