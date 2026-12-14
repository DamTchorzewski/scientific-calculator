/** The decimal separator the user sees: `,` (Polish and most of Europe) or `.` (English). */
export type Separator = "." | ",";
export type SeparatorSetting = Separator | "auto";

/** The decimal separator of a language tag, from the platform's number formatting. */
export function separatorOf(language: string): Separator {
  try {
    const parts = new Intl.NumberFormat(language).formatToParts(1.5);
    return parts.find((p) => p.type === "decimal")?.value === "," ? "," : ".";
  } catch {
    return ".";
  }
}

export function resolveSeparator(setting: SeparatorSetting, language: string): Separator {
  return setting === "auto" ? separatorOf(language) : setting;
}

/**
 * Text typed with a decimal comma, as the engine reads it: `1,5` → `1.5` and the argument separator `;` → `,`.
 * Characters map one to one, so error positions from the engine point into the typed text.
 */
export function toEngine(text: string, separator: Separator): string {
  if (separator === ".") return text;
  return text.replace(/[,;]/g, (c) => (c === "," ? "." : ","));
}

/** Engine text (`1.5`, `[1, 2]`, `log(8, 2)`) as the user writes it with a decimal comma. */
export function fromEngine(text: string, separator: Separator): string {
  if (separator === ".") return text;
  return text.replace(/[.,]/g, (c) => (c === "." ? "," : ";"));
}

/** The key that separates function arguments and list items. */
export const argumentSeparator = (separator: Separator): string => (separator === "," ? ";" : ",");
