/** Text editing for the keypad: what a key inserts and where the caret goes. */
export interface Edit {
  text: string;
  caret: number;
}

/** Inserts `insert` over the selection; the caret goes after it, or inside the brackets of `sin()`-like keys. */
export function insertAt(text: string, start: number, end: number, insert: string): Edit {
  const before = text.slice(0, start);
  const after = text.slice(end);
  const caretInside = insert.endsWith("()") ? insert.length - 1 : insert.length;
  return { text: before + insert + after, caret: start + caretInside };
}

/** Deletes the selection, or the character before the caret. */
export function backspace(text: string, start: number, end: number): Edit {
  if (start !== end) return { text: text.slice(0, start) + text.slice(end), caret: start };
  if (start === 0) return { text, caret: 0 };
  return { text: text.slice(0, start - 1) + text.slice(start), caret: start - 1 };
}

/** Starts that continue from the previous result: typing `+ 2` after `=` means `ans + 2`. */
const CONTINUES = /^\s*([+\-*/^!%×÷−·²³]|mod\b)/;

export function continuesFromAnswer(insert: string): boolean {
  return CONTINUES.test(insert);
}

/** Turns `expr` into `-(expr)` and back. */
export function toggleNegation(text: string): string {
  const trimmed = text.trim();
  if (trimmed === "") return "-";
  const wrapped = /^-\((.*)\)$/.exec(trimmed);
  if (wrapped && balanced(wrapped[1] as string)) return wrapped[1] as string;
  return `-(${trimmed})`;
}

function balanced(text: string): boolean {
  let depth = 0;
  for (const c of text) {
    if (c === "(") depth++;
    if (c === ")" && --depth < 0) return false;
  }
  return depth === 0;
}

/** A pasted expression on one line: no line breaks, no `=` at either end, common symbols kept. */
export function cleanPaste(text: string): string {
  return text
    .replace(/[\r\n\t]+/g, " ")
    .replace(/^\s*=+|=+\s*$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}
