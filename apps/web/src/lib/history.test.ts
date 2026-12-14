import { describe, expect, it } from "vitest";
import {
  addEntry,
  clearUnpinned,
  HISTORY_LIMIT,
  ordered,
  toCsv,
  toText,
  type HistoryEntry,
} from "./history";

const entry = (n: number, pinned = false): HistoryEntry => ({
  id: String(n),
  expression: `${n}+0.5`,
  result: `${n}.5`,
  pinned,
  time: Date.UTC(2026, 11, 14, 12, 0, n),
});

describe("history", () => {
  it("keeps pinned entries past the limit", () => {
    let list: HistoryEntry[] = [entry(0, true)];
    for (let n = 1; n <= HISTORY_LIMIT + 5; n++) list = addEntry(list, entry(n));
    expect(list).toHaveLength(HISTORY_LIMIT + 1);
    expect(list.some((e) => e.id === "0")).toBe(true);
    expect(list.some((e) => e.id === "1")).toBe(false);
  });

  it("orders pinned first, then newest", () => {
    const list = [entry(1), entry(2, true), entry(3)];
    expect(ordered(list).map((e) => e.id)).toEqual(["2", "3", "1"]);
    expect(clearUnpinned(list).map((e) => e.id)).toEqual(["2"]);
  });

  it("exports CSV in the locale", () => {
    const comma = (t: string) => t.replace(/\./g, ",");
    const csv = toCsv([entry(2), entry(1)], comma, ";");
    expect(csv).toBe(
      "time;expression;result;pinned\r\n" +
        "2026-12-14T12:00:01.000Z;1+0,5;1,5;false\r\n" +
        "2026-12-14T12:00:02.000Z;2+0,5;2,5;false\r\n",
    );
    expect(toCsv([{ ...entry(1), expression: 'log(8, 2) "x"' }], (t) => t, ",")).toContain(
      '"log(8, 2) ""x"""',
    );
  });

  it("exports plain text", () => {
    expect(toText([entry(2), entry(1)], (t) => t)).toBe("1+0.5 = 1.5\n2+0.5 = 2.5\n");
  });
});
