import {
  calculate,
  CalcError,
  formatValue,
  type AngleUnit,
  type Notation,
  type Value,
} from "@damreboot/calc-engine";
import { addEntry, clearUnpinned, type HistoryEntry } from "$lib/history";
import {
  fromEngine,
  resolveSeparator,
  toEngine,
  type Separator,
  type SeparatorSetting,
} from "$lib/locale";
import { readStored, writeStored } from "$lib/storage";

export interface Settings {
  angle: AngleUnit;
  notation: Notation;
  complex: boolean;
  separator: SeparatorSetting;
}

const KEYS = {
  settings: "calc.settings",
  history: "calc.history",
  memory: "calc.memory",
  variables: "calc.variables",
  ans: "calc.ans",
} as const;

const DEFAULT_SETTINGS: Settings = {
  angle: "deg",
  notation: "auto",
  complex: false,
  separator: "auto",
};

/** Full precision for values kept between calculations (ans, memory, variables). */
const KEEP = { digits: 50 } as const;

/** A problem in the expression, with its place in the typed text. */
export interface Problem {
  message: string;
  start: number;
  end: number;
}

export type Preview = { ok: true; text: string } | { ok: false; problem: Problem } | null;

/** Reads stored engine text back as a value; anything unreadable is dropped. */
function revive(text: string): Value | undefined {
  try {
    return calculate(text).value;
  } catch {
    return undefined;
  }
}

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;
}

function sanitizeSettings(raw: Partial<Settings>): Settings {
  const s = { ...DEFAULT_SETTINGS, ...raw };
  return {
    angle: ["deg", "rad", "grad"].includes(s.angle) ? s.angle : "deg",
    notation: ["auto", "scientific", "engineering"].includes(s.notation) ? s.notation : "auto",
    complex: s.complex,
    separator: [".", ",", "auto"].includes(s.separator) ? s.separator : "auto",
  };
}

/** The state of the basic and scientific modes: the expression, settings, history, memory and variables. */
export class Calculator {
  expression = $state("");
  settings: Settings = $state(sanitizeSettings(readStored(KEYS.settings, {})));
  history: HistoryEntry[] = $state(readStored<HistoryEntry[]>(KEYS.history, []));
  /** Stored values, newest first, in engine text. */
  memory: string[] = $state(readStored<string[]>(KEYS.memory, []));
  /** User variables by name, in engine text. */
  variables: Record<string, string> = $state(readStored(KEYS.variables, {}));
  ans: string = $state(readStored(KEYS.ans, "0"));
  /** The last calculation, shown above the input until the next one. */
  last: { expression: string; result: string } | null = $state(null);
  /** The last error after `=`, announced and highlighted. */
  error: Problem | null = $state(null);
  /** The text the screen reader announces: the result after `=`, or the error. */
  announcement = $state("");

  language = typeof navigator === "undefined" ? "en" : navigator.language;
  separator: Separator = $derived(resolveSeparator(this.settings.separator, this.language));

  /** The live result of what is typed, for the soft preview and live error highlighting. */
  preview: Preview = $derived.by(() => {
    if (this.expression.trim() === "") return null;
    try {
      const { value } = calculate(toEngine(this.expression, this.separator), this.#options(true));
      return { ok: true, text: this.show(value) };
    } catch (error) {
      return { ok: false, problem: this.#problem(error) };
    }
  });

  #options(autoClose: boolean) {
    const scope: Record<string, Value> = {};
    for (const [name, text] of Object.entries(this.variables)) {
      const value = revive(text);
      if (value) scope[name] = value;
    }
    return {
      angle: this.settings.angle,
      complex: this.settings.complex,
      ans: revive(this.ans) ?? 0,
      scope,
      autoCloseBrackets: autoClose,
    };
  }

  #problem(error: unknown): Problem {
    if (error instanceof CalcError) {
      return { message: error.message, start: error.start, end: error.end };
    }
    return { message: "Something went wrong", start: 0, end: this.expression.length };
  }

  /** A value as the user reads it: 15 digits, chosen notation, locale separator. */
  show(value: Value): string {
    const text = formatValue(value, {
      notation: this.settings.notation,
      separator: this.separator === "," ? "; " : ", ",
    });
    return this.separator === "," ? text.replace(/\./g, ",") : text;
  }

  /** Engine text (history, memory) in the user's locale. */
  local = (text: string): string => fromEngine(text, this.separator);

  /** Typed text to engine text. */
  engine = (text: string): string => toEngine(text, this.separator);

  /** Evaluates the expression (the `=` key): stores the result, the history entry and an assigned variable. */
  equals(): boolean {
    const typed = this.expression.trim();
    if (typed === "") return false;
    try {
      const { value, assigned } = calculate(this.engine(typed), this.#options(true));
      const kept = formatValue(value, KEEP);
      const shown = this.show(value);
      if (assigned) {
        this.variables = { ...this.variables, [assigned]: kept };
        writeStored(KEYS.variables, this.variables);
      }
      this.ans = kept;
      writeStored(KEYS.ans, kept);
      this.history = addEntry(this.history, {
        id: newId(),
        expression: this.engine(typed),
        result: formatValue(value, { notation: this.settings.notation }),
        pinned: false,
        time: Date.now(),
      });
      writeStored(KEYS.history, this.history);
      this.last = { expression: typed, result: shown };
      this.error = null;
      this.expression = "";
      this.announcement = assigned ? `${assigned} is ${shown}` : `Result: ${shown}`;
      return true;
    } catch (error) {
      this.error = this.#problem(error);
      this.announcement = `Error: ${this.error.message}`;
      return false;
    }
  }

  clear(): void {
    this.expression = "";
    this.last = null;
    this.error = null;
  }

  setExpression(text: string): void {
    this.expression = text;
    this.error = null;
  }

  update(change: Partial<Settings>): void {
    this.settings = { ...this.settings, ...change };
    writeStored(KEYS.settings, this.settings);
  }

  // History

  togglePin(id: string): void {
    this.history = this.history.map((e) => (e.id === id ? { ...e, pinned: !e.pinned } : e));
    writeStored(KEYS.history, this.history);
  }

  removeEntry(id: string): void {
    this.history = this.history.filter((e) => e.id !== id);
    writeStored(KEYS.history, this.history);
  }

  clearHistory(): void {
    this.history = clearUnpinned(this.history);
    writeStored(KEYS.history, this.history);
  }

  // Memory: MS stores a new value, M+ and M− change the newest, MR recalls it, MC clears all.

  /** The value memory keys work with: the live preview, else the last result. */
  #current(): string | undefined {
    if (this.expression.trim() !== "") {
      try {
        return formatValue(
          calculate(this.engine(this.expression), this.#options(true)).value,
          KEEP,
        );
      } catch (error) {
        this.error = this.#problem(error);
        this.announcement = `Error: ${this.error.message}`;
        return undefined;
      }
    }
    return this.last ? this.ans : undefined;
  }

  memoryStore(): void {
    const value = this.#current();
    if (value === undefined) return;
    this.memory = [value, ...this.memory].slice(0, 20);
    this.#saveMemory(`Stored ${this.local(value)} in memory`);
  }

  memoryAdd(sign: 1 | -1, index = 0): void {
    const value = this.#current();
    if (value === undefined) return;
    const old = this.memory[index];
    if (old === undefined) {
      this.memory = [sign === 1 ? value : formatValue(calculate(`-(${value})`).value, KEEP)];
    } else {
      try {
        const sum = calculate(`(${old}) ${sign === 1 ? "+" : "-"} (${value})`).value;
        this.memory = this.memory.map((m, k) => (k === index ? formatValue(sum, KEEP) : m));
      } catch (error) {
        this.error = this.#problem(error);
        this.announcement = `Error: ${this.error.message}`;
        return;
      }
    }
    this.#saveMemory(`Memory is ${this.local(this.memory[index] ?? "0")}`);
  }

  memoryClear(index?: number): void {
    this.memory = index === undefined ? [] : this.memory.filter((_, k) => k !== index);
    this.#saveMemory(index === undefined ? "Memory cleared" : "Memory value removed");
  }

  #saveMemory(message: string): void {
    writeStored(KEYS.memory, this.memory);
    this.announcement = message;
  }

  /** A stored value as typed text, rounded like the display. */
  recall(text: string): string {
    const value = revive(text);
    return value ? `(${this.show(value)})`.replace(/^\(([\d.,e]+)\)$/, "$1") : "";
  }

  // Variables

  removeVariable(name: string): void {
    const next = Object.fromEntries(Object.entries(this.variables).filter(([n]) => n !== name));
    this.variables = next;
    writeStored(KEYS.variables, next);
  }
}

export const calculator = new Calculator();
