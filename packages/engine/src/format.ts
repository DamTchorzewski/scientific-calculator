import { Decimal } from "./decimal";

export interface FormatOptions {
  /** Significant digits shown. Default 15. */
  digits?: number;
  /** Values at or above 10^this switch to scientific notation. Default: `digits`. */
  maxExponent?: number;
  /** Values below 10^-this switch to scientific notation. Default 7. */
  minExponent?: number;
  /**
   * `auto` (default): plain digits, scientific for very large or small values. `scientific`: always `1.2345e4`.
   * `engineering`: always an exponent that is a multiple of 3, `12.345e3`.
   */
  notation?: Notation;
}

export type Notation = "auto" | "scientific" | "engineering";

/**
 * Writes a result for display: rounded to `digits` significant digits, no trailing zeros, scientific notation
 * (`1.5e20`, `-2e-9`) for very large or small values. The output is valid input for the parser.
 */
export function format(value: Decimal | number | string, options: FormatOptions = {}): string {
  const digits = options.digits ?? 15;
  const maxExponent = options.maxExponent ?? digits;
  const minExponent = options.minExponent ?? 7;
  const d = new Decimal(value);
  if (d.isNaN()) return "NaN";
  if (!d.isFinite()) return d.isNegative() ? "-Infinity" : "Infinity";
  if (d.isZero()) return "0";
  const rounded = d.toSignificantDigits(digits, Decimal.ROUND_HALF_UP);
  const exponent = rounded.e;
  if (options.notation === "engineering") {
    const step = Math.floor(exponent / 3) * 3;
    const mantissa = rounded.div(new Decimal(10).pow(step)).toFixed();
    return step === 0 ? mantissa : `${mantissa}e${step}`;
  }
  if (options.notation === "scientific") {
    return rounded.toExponential().replace("e+", "e");
  }
  if (exponent >= maxExponent || exponent < -minExponent) {
    return rounded.toExponential().replace("e+", "e");
  }
  return rounded.toFixed();
}
