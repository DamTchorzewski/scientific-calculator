import { Decimal, evaluate } from "@damreboot/calc-engine";

/** A unit: its symbol, its name and how many base units one of it is (an exact expression). */
export interface Unit {
  id: string;
  symbol: string;
  name: string;
  /** The size in the category's base unit, as an expression the engine reads exactly: `1609.344`, `1000/3600`. */
  factor: string;
}

export interface Category {
  id: string;
  name: string;
  units: Unit[];
  /** The units picked first. */
  defaults: [string, string];
}

const u = (id: string, name: string, factor: string, symbol = id): Unit => ({
  id,
  symbol,
  name,
  factor,
});

/** The unit table. Factors are exact definitions (the international yard and pound, the US gallon). */
export const CATEGORIES: Category[] = [
  {
    id: "length",
    name: "Length",
    defaults: ["m", "ft"],
    units: [
      u("km", "kilometre", "1000"),
      u("m", "metre", "1"),
      u("cm", "centimetre", "0.01"),
      u("mm", "millimetre", "0.001"),
      u("um", "micrometre", "1e-6", "µm"),
      u("nm", "nanometre", "1e-9"),
      u("mi", "mile", "1609.344"),
      u("yd", "yard", "0.9144"),
      u("ft", "foot", "0.3048"),
      u("in", "inch", "0.0254"),
      u("nmi", "nautical mile", "1852"),
    ],
  },
  {
    id: "mass",
    name: "Mass",
    defaults: ["kg", "lb"],
    units: [
      u("t", "tonne", "1000"),
      u("kg", "kilogram", "1"),
      u("g", "gram", "0.001"),
      u("mg", "milligram", "1e-6"),
      u("lb", "pound", "0.45359237"),
      u("oz", "ounce", "0.45359237/16"),
      u("st", "stone", "0.45359237*14"),
    ],
  },
  {
    id: "temperature",
    name: "Temperature",
    defaults: ["c", "f"],
    units: [
      u("c", "degree Celsius", "1", "°C"),
      u("f", "degree Fahrenheit", "5/9", "°F"),
      u("k", "kelvin", "1", "K"),
    ],
  },
  {
    id: "time",
    name: "Time",
    defaults: ["h", "min"],
    units: [
      u("ns", "nanosecond", "1e-9"),
      u("us", "microsecond", "1e-6", "µs"),
      u("ms", "millisecond", "0.001"),
      u("s", "second", "1"),
      u("min", "minute", "60"),
      u("h", "hour", "3600"),
      u("d", "day", "86400"),
      u("wk", "week", "604800"),
      u("yr", "year (365.25 days)", "31557600"),
    ],
  },
  {
    id: "speed",
    name: "Speed",
    defaults: ["kmh", "mph"],
    units: [
      u("ms", "metre per second", "1", "m/s"),
      u("kmh", "kilometre per hour", "1000/3600", "km/h"),
      u("mph", "mile per hour", "1609.344/3600"),
      u("kn", "knot", "1852/3600"),
      u("fts", "foot per second", "0.3048", "ft/s"),
    ],
  },
  {
    id: "data",
    name: "Data",
    defaults: ["MB", "MiB"],
    units: [
      u("bit", "bit", "1/8"),
      u("B", "byte", "1"),
      u("KB", "kilobyte (1000 B)", "1e3", "kB"),
      u("MB", "megabyte", "1e6"),
      u("GB", "gigabyte", "1e9"),
      u("TB", "terabyte", "1e12"),
      u("KiB", "kibibyte (1024 B)", "1024"),
      u("MiB", "mebibyte", "1024^2"),
      u("GiB", "gibibyte", "1024^3"),
      u("TiB", "tebibyte", "1024^4"),
    ],
  },
  {
    id: "area",
    name: "Area",
    defaults: ["m2", "ft2"],
    units: [
      u("km2", "square kilometre", "1e6", "km²"),
      u("ha", "hectare", "1e4"),
      u("a", "are", "100"),
      u("m2", "square metre", "1", "m²"),
      u("cm2", "square centimetre", "1e-4", "cm²"),
      u("mm2", "square millimetre", "1e-6", "mm²"),
      u("mi2", "square mile", "1609.344^2", "mi²"),
      u("ac", "acre", "4046.8564224"),
      u("ft2", "square foot", "0.3048^2", "ft²"),
      u("in2", "square inch", "0.0254^2", "in²"),
    ],
  },
  {
    id: "volume",
    name: "Volume",
    defaults: ["l", "gal"],
    units: [
      u("m3", "cubic metre", "1", "m³"),
      u("l", "litre", "0.001", "L"),
      u("ml", "millilitre", "1e-6", "mL"),
      u("cm3", "cubic centimetre", "1e-6", "cm³"),
      u("gal", "US gallon", "0.003785411784"),
      u("qt", "US quart", "0.003785411784/4"),
      u("pt", "US pint", "0.003785411784/8"),
      u("floz", "US fluid ounce", "0.003785411784/128", "fl oz"),
      u("galuk", "imperial gallon", "0.00454609", "gal (UK)"),
      u("ft3", "cubic foot", "0.3048^3", "ft³"),
      u("in3", "cubic inch", "0.0254^3", "in³"),
    ],
  },
  {
    id: "energy",
    name: "Energy",
    defaults: ["kwh", "kcal"],
    units: [
      u("j", "joule", "1", "J"),
      u("kj", "kilojoule", "1000", "kJ"),
      u("cal", "calorie", "4.184"),
      u("kcal", "kilocalorie", "4184"),
      u("wh", "watt-hour", "3600", "Wh"),
      u("kwh", "kilowatt-hour", "3.6e6", "kWh"),
      u("ev", "electronvolt", "1.602176634e-19", "eV"),
      u("btu", "British thermal unit", "1055.05585262", "BTU"),
    ],
  },
  {
    id: "pressure",
    name: "Pressure",
    defaults: ["bar", "psi"],
    units: [
      u("pa", "pascal", "1", "Pa"),
      u("hpa", "hectopascal", "100", "hPa"),
      u("kpa", "kilopascal", "1000", "kPa"),
      u("bar", "bar", "1e5"),
      u("atm", "standard atmosphere", "101325"),
      u("mmhg", "millimetre of mercury", "101325/760", "mmHg"),
      u("psi", "pound per square inch", "0.45359237*9.80665/0.0254^2"),
    ],
  },
];

const factors = new Map<string, Decimal>();
function factorOf(unit: Unit): Decimal {
  let f = factors.get(unit.factor);
  if (!f) {
    f = evaluate(unit.factor);
    factors.set(unit.factor, f);
  }
  return f;
}

/** Temperatures as kelvin and back: they have an offset, not only a factor. */
function toKelvin(value: Decimal, unit: string): Decimal {
  if (unit === "c") return value.plus("273.15");
  if (unit === "f") return value.minus(32).times(5).div(9).plus("273.15");
  return value;
}
function fromKelvin(value: Decimal, unit: string): Decimal {
  if (unit === "c") return value.minus("273.15");
  if (unit === "f") return value.minus("273.15").times(9).div(5).plus(32);
  return value;
}

export function findUnit(category: Category, id: string): Unit {
  const unit = category.units.find((x) => x.id === id);
  if (!unit) throw new Error(`Unknown unit ${id}`);
  return unit;
}

/** Converts a value exactly (50 digits) between two units of one category. */
export function convert(
  value: Decimal | string | number,
  category: Category,
  from: string,
  to: string,
): Decimal {
  const v = new Decimal(value);
  if (category.id === "temperature") return fromKelvin(toKelvin(v, from), to);
  return v.times(factorOf(findUnit(category, from))).div(factorOf(findUnit(category, to)));
}
