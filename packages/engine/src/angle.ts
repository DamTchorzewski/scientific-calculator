/** The unit of angles for trigonometric functions. */
export type AngleUnit = "deg" | "rad" | "grad";

/** How many units make a full turn. */
export const FULL_TURN: Record<AngleUnit, number> = { deg: 360, rad: 2 * Math.PI, grad: 400 };
