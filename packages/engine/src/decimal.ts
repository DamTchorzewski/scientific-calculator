import DecimalJs from "decimal.js";

/**
 * The Decimal class of the engine: 50 significant digits, Euclidean modulo (`a mod b` is never negative) and
 * exponents wide enough for large factorials. A clone, so the host application's decimal.js settings never change.
 */
export const Decimal = DecimalJs.clone({
  precision: 50,
  rounding: DecimalJs.ROUND_HALF_EVEN,
  modulo: DecimalJs.EUCLID,
  toExpNeg: -7,
  toExpPos: 21,
  maxE: 9e15,
  minE: -9e15,
});
export type Decimal = InstanceType<typeof Decimal>;

/** Values a caller may pass in for `ans` and variables. */
export type DecimalInput = DecimalJs | string | number;

export const PI = Decimal.acos(-1);
export const E = new Decimal(1).exp();
export const TAU = PI.times(2);
export const PHI = new Decimal(5).sqrt().plus(1).div(2);

/** Digits kept by results of transcendental functions; the last ten are noise from the 50-digit arithmetic. */
const CLEAN_DIGITS = 40;
const TINY = new Decimal(`1e-${CLEAN_DIGITS}`);

/**
 * Removes the noise of transcendental arithmetic: rounds to 40 significant digits and snaps values within 1e-40
 * of zero to zero, so sin(π) is 0 and cbrt(27) is 3.
 */
export function clean(value: Decimal): Decimal {
  if (!value.isFinite()) return value;
  if (value.abs().lt(TINY)) return new Decimal(0);
  return value.toSignificantDigits(CLEAN_DIGITS);
}

export function toDecimal(value: DecimalInput): Decimal {
  return new Decimal(value.toString());
}
