// Public API of @damreboot/calc-engine. Everything exported here follows SemVer from 1.0.0 (docs/engine.md).

export type { AngleUnit } from "./angle";
export type { Node } from "./ast";
export {
  calculate,
  formatValue,
  isAssignableName,
  type CalculateOptions,
  type CalculateResult,
  type FormatValueOptions,
  type Value,
} from "./calculate";
export { compile, type CompiledFunction, type CompileOptions } from "./compile";
export { Decimal, type DecimalInput } from "./decimal";
export { CalcError, type CalcErrorCode } from "./errors";
export { evaluate, type EvaluateOptions } from "./evaluate";
export { format, type FormatOptions, type Notation } from "./format";
export { CONSTANTS, FUNCTION_ARITY } from "./names";
export { parse, type ParseOptions } from "./parser";
export {
  evaluateProgrammer,
  formatProgrammer,
  toBits,
  wrap,
  type FormatProgrammerOptions,
  type ProgrammerOptions,
  type Radix,
  type WordSize,
} from "./programmer";
export {
  bitsToFloat,
  FLOAT_LAYOUT,
  floatBytes,
  floatParts,
  floatToBits,
  inspectFloat,
  roundingError,
  type FloatClass,
  type FloatFormat,
  type FloatParts,
} from "./ieee754";
export {
  derivative,
  NUMERIC_RANGES,
  print as printExpr,
  simplify as simplifyExpr,
  solveEquation,
  toExpr,
  type Expr,
  type Solution,
  type SolveOptions,
} from "./symbolic";
export { tokenize, type Token, type TokenType } from "./tokenizer";
