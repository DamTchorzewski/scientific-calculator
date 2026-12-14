/** Reads a JSON value from localStorage; any failure (blocked storage, bad JSON) gives the fallback. */
export function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

/** Writes a JSON value to localStorage; a blocked or full storage is ignored (the app keeps working). */
export function writeStored(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage blocked or full: the value lives for this visit only */
  }
}
