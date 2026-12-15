/** What went wrong, for messages and for tests. */
export type CalcErrorCode = "syntax" | "unknown-name" | "domain" | "divide-by-zero" | "overflow";

/** An error in an expression, with the position of its cause in the input (`start` inclusive, `end` exclusive). */
export class CalcError extends Error {
  override readonly name = "CalcError";

  constructor(
    readonly code: CalcErrorCode,
    message: string,
    readonly start = 0,
    readonly end = start,
  ) {
    super(message);
  }
}
