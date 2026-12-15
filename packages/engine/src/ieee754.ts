import { Decimal } from "./decimal";

/** The two binary floating-point formats of IEEE 754 that JavaScript and most hardware use. */
export type FloatFormat = "float64" | "float32";

/** The layout of a format: bit widths and the exponent bias. */
export const FLOAT_LAYOUT: Readonly<
  Record<FloatFormat, { bits: number; exponent: number; mantissa: number; bias: number }>
> = {
  float64: { bits: 64, exponent: 11, mantissa: 52, bias: 1023 },
  float32: { bits: 32, exponent: 8, mantissa: 23, bias: 127 },
};

export type FloatClass = "zero" | "subnormal" | "normal" | "infinity" | "nan";

/** Everything the inspector shows about one stored value. */
export interface FloatParts {
  format: FloatFormat;
  /** All the bits as an unsigned integer, the sign bit highest. */
  bits: bigint;
  sign: 0 | 1;
  /** The raw (biased) exponent field. */
  exponentField: number;
  /** The raw fraction (mantissa) field without the hidden bit. */
  mantissaField: bigint;
  /** The exponent after removing the bias; for subnormals the fixed minimum (−1022 or −126). */
  exponent: number;
  kind: FloatClass;
  /** The stored value as a JavaScript number (float32 values widen exactly). */
  value: number;
  /** The exact decimal value of the stored bits, every digit; `Infinity`, `-Infinity` or `NaN` for the specials. */
  exact: string;
}

/** The bits of `value` rounded to the format (round half to even, as the hardware does). */
export function floatToBits(value: number, format: FloatFormat = "float64"): bigint {
  if (format === "float64") {
    const view = new DataView(new ArrayBuffer(8));
    view.setFloat64(0, value);
    return view.getBigUint64(0);
  }
  const view = new DataView(new ArrayBuffer(4));
  view.setFloat32(0, value);
  return BigInt(view.getUint32(0));
}

/** The value stored in `bits`; bits above the format's width are ignored. */
export function bitsToFloat(bits: bigint, format: FloatFormat = "float64"): number {
  if (format === "float64") {
    const view = new DataView(new ArrayBuffer(8));
    view.setBigUint64(0, BigInt.asUintN(64, bits));
    return view.getFloat64(0);
  }
  const view = new DataView(new ArrayBuffer(4));
  view.setUint32(0, Number(BigInt.asUintN(32, bits)));
  return view.getFloat32(0);
}

/** Splits stored bits into sign, exponent and mantissa, classifies them and writes the exact value. */
export function floatParts(bits: bigint, format: FloatFormat = "float64"): FloatParts {
  const layout = FLOAT_LAYOUT[format];
  const all = BigInt.asUintN(layout.bits, bits);
  const mantissaMask = (1n << BigInt(layout.mantissa)) - 1n;
  const exponentMask = (1 << layout.exponent) - 1;
  const sign = Number(all >> BigInt(layout.bits - 1)) as 0 | 1;
  const exponentField = Number((all >> BigInt(layout.mantissa)) & BigInt(exponentMask));
  const mantissaField = all & mantissaMask;

  let kind: FloatClass;
  if (exponentField === exponentMask) kind = mantissaField === 0n ? "infinity" : "nan";
  else if (exponentField === 0) kind = mantissaField === 0n ? "zero" : "subnormal";
  else kind = "normal";

  const exponent = exponentField === 0 ? 1 - layout.bias : exponentField - layout.bias;
  const value = bitsToFloat(all, format);
  return {
    format,
    bits: all,
    sign,
    exponentField,
    mantissaField,
    exponent,
    kind,
    value,
    exact: exactValue(kind, sign, exponent, mantissaField, layout.mantissa),
  };
}

/** The parts of a number after rounding it to the format. */
export function inspectFloat(value: number, format: FloatFormat = "float64"): FloatParts {
  return floatParts(floatToBits(value, format), format);
}

/**
 * Every digit of the stored value: significand × 2^(exponent − mantissa bits). A binary fraction always has a
 * finite decimal expansion, so the string is exact (up to 767 significant digits for the smallest subnormal).
 */
function exactValue(
  kind: FloatClass,
  sign: 0 | 1,
  exponent: number,
  mantissa: bigint,
  mantissaBits: number,
): string {
  if (kind === "nan") return "NaN";
  if (kind === "infinity") return sign ? "-Infinity" : "Infinity";
  if (kind === "zero") return sign ? "-0" : "0";
  const significand = kind === "normal" ? mantissa | (1n << BigInt(mantissaBits)) : mantissa;
  const shift = exponent - mantissaBits;
  let text: string;
  if (shift >= 0) {
    text = (significand << BigInt(shift)).toString();
  } else {
    // n / 2^k = n × 5^k / 10^k: an integer scaled by a power of ten.
    const k = -shift;
    const digits = (significand * 5n ** BigInt(k)).toString().padStart(k + 1, "0");
    const whole = digits.slice(0, digits.length - k);
    const fraction = digits.slice(digits.length - k).replace(/0+$/, "");
    text = fraction ? `${whole}.${fraction}` : whole;
  }
  return sign ? `-${text}` : text;
}

/** The difference between the stored value and the decimal the user typed: the rounding error, exactly. */
export function roundingError(input: string, parts: FloatParts): string | undefined {
  if (parts.kind === "nan" || parts.kind === "infinity") return undefined;
  try {
    const typed = new Decimal(input.trim());
    if (!typed.isFinite()) return undefined;
    const stored = new Decimal(parts.exact);
    // 50 digits are plenty to show how far apart two nearby numbers are.
    return stored.minus(typed).toSignificantDigits(6).toString();
  } catch {
    return undefined;
  }
}

/** The bytes of the bits, most significant first (big-endian) or least significant first (little-endian). */
export function floatBytes(
  bits: bigint,
  format: FloatFormat = "float64",
  endian: "big" | "little" = "big",
): number[] {
  const count = FLOAT_LAYOUT[format].bits / 8;
  const all = BigInt.asUintN(count * 8, bits);
  const bytes = Array.from({ length: count }, (_, k) =>
    Number((all >> BigInt((count - 1 - k) * 8)) & 0xffn),
  );
  return endian === "big" ? bytes : bytes.reverse();
}
