/** A real function of x for graphs; NaN where it is undefined. */
export type Fn = (x: number) => number;

/** Bisection between a and b where f changes sign; undefined when the jump is a pole, not a zero. */
function bisect(f: Fn, a: number, b: number, fa: number): number | undefined {
  let lo = a;
  let hi = b;
  let flo = fa;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    const fm = f(mid);
    if (!Number.isFinite(fm)) return undefined;
    if (fm === 0) return mid;
    if (Math.sign(fm) === Math.sign(flo)) {
      lo = mid;
      flo = fm;
    } else {
      hi = mid;
    }
  }
  const x = (lo + hi) / 2;
  const fx = Math.abs(f(x));
  // A sign change across a pole (1/x at 0) ends with a huge value: that is no zero.
  const scale = Math.max(1, Math.abs(f(a)), Math.abs(f(b)));
  return fx <= 1e-6 * scale ? x : undefined;
}

/** Rounds away float noise in a found x, so −1.0000000000000002 reads −1 and 1e-17 reads 0. */
export function tidy(x: number, span: number): number {
  const digits = Math.max(0, 10 - Math.ceil(Math.log10(Math.max(span, 1e-12))));
  const rounded = Number(x.toFixed(Math.min(digits, 15)));
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * The zeros of f between a and b: sign changes found on `samples` steps, refined by bisection, plus samples
 * that are exactly 0 and touching zeros (a local minimum of |f| that is ~0, like x² at 0).
 */
export function findZeros(f: Fn, a: number, b: number, samples = 1000): number[] {
  const step = (b - a) / samples;
  const found: number[] = [];
  let x0 = a;
  let y0 = f(a);
  let yPrev = Number.NaN;
  for (let i = 1; i <= samples; i++) {
    const x1 = a + i * step;
    const y1 = f(x1);
    if (Number.isFinite(y0) && Number.isFinite(y1)) {
      if (y0 === 0) found.push(x0);
      else if (Math.sign(y0) !== Math.sign(y1) && y1 !== 0) {
        const root = bisect(f, x0, x1, y0);
        if (root !== undefined) found.push(root);
      } else if (
        Number.isFinite(yPrev) &&
        Math.abs(y0) < Math.abs(yPrev) &&
        Math.abs(y0) <= Math.abs(y1) &&
        Math.sign(yPrev) === Math.sign(y0) &&
        Math.sign(y1) === Math.sign(y0)
      ) {
        const touch = touching(f, x0 - step, x0 + step);
        if (touch !== undefined) found.push(touch);
      }
    }
    yPrev = y0;
    x0 = x1;
    y0 = y1;
  }
  if (y0 === 0) found.push(x0);
  const unique: number[] = [];
  for (const x of found.map((r) => tidy(r, b - a)).sort((p, q) => p - q)) {
    const last = unique.at(-1);
    if (last === undefined || Math.abs(x - last) > step / 2) unique.push(x);
  }
  return unique;
}

/** A minimum of |f| by golden-section search, kept when |f| is about 0 there. */
function touching(f: Fn, a: number, b: number): number | undefined {
  const g = (Math.sqrt(5) - 1) / 2;
  let lo = a;
  let hi = b;
  for (let i = 0; i < 100; i++) {
    const c = hi - g * (hi - lo);
    const d = lo + g * (hi - lo);
    if (Math.abs(f(c)) < Math.abs(f(d))) hi = d;
    else lo = c;
  }
  const x = (lo + hi) / 2;
  return Math.abs(f(x)) < 1e-9 ? x : undefined;
}

/** The points where f and g meet between a and b. */
export function findIntersections(f: Fn, g: Fn, a: number, b: number, samples = 1000): number[] {
  return findZeros((x) => f(x) - g(x), a, b, samples);
}
