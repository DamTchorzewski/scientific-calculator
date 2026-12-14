/** One calculation in the history. Texts are kept in engine form (decimal point) and shown in the user's locale. */
export interface HistoryEntry {
  id: string;
  expression: string;
  result: string;
  pinned: boolean;
  /** When it was calculated, ms since 1970. */
  time: number;
}

/** How many unpinned entries are kept. */
export const HISTORY_LIMIT = 100;

/** Adds an entry on top; the oldest unpinned entries go past the limit, pinned ones always stay. */
export function addEntry(entries: readonly HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  const next = [entry, ...entries];
  let unpinned = 0;
  return next.filter((e) => e.pinned || ++unpinned <= HISTORY_LIMIT);
}

/** Pinned entries first, each group newest first. */
export function ordered(entries: readonly HistoryEntry[]): HistoryEntry[] {
  return [...entries].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.time - a.time);
}

/** Clears the history but keeps pinned entries. */
export const clearUnpinned = (entries: readonly HistoryEntry[]): HistoryEntry[] =>
  entries.filter((e) => e.pinned);

const csvField = (value: string, delimiter: string): string =>
  /["\r\n]/.test(value) || value.includes(delimiter) ? `"${value.replace(/"/g, '""')}"` : value;

/**
 * The history as CSV, oldest first. With a decimal comma the delimiter is `;`, as spreadsheets in those locales
 * expect. `show` writes a text in the user's locale.
 */
export function toCsv(
  entries: readonly HistoryEntry[],
  show: (text: string) => string,
  delimiter: "," | ";",
): string {
  const rows = [["time", "expression", "result", "pinned"]];
  for (const e of [...entries].sort((a, b) => a.time - b.time)) {
    rows.push([
      new Date(e.time).toISOString(),
      show(e.expression),
      show(e.result),
      String(e.pinned),
    ]);
  }
  return (
    rows.map((row) => row.map((f) => csvField(f, delimiter)).join(delimiter)).join("\r\n") + "\r\n"
  );
}

/** The history as plain text, one `expression = result` per line, oldest first. */
export function toText(entries: readonly HistoryEntry[], show: (text: string) => string): string {
  return (
    [...entries]
      .sort((a, b) => a.time - b.time)
      .map((e) => `${show(e.expression)} = ${show(e.result)}`)
      .join("\n") + "\n"
  );
}
