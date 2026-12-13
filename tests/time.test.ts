// Commit times (src/lib/time.ts), as the preview's kit.mjs words them. The functions take unix seconds and read the
// clock themselves, so the clock is pinned with setSystemTime to the preview's own "now": Friday 11 December 2026,
// 18:40 local time. Dates are built in local time too, so the tests hold in any time zone.
// Outside src/ on purpose so tsc (include: ["src"]) doesn't see bun:test. Run: bun test tests/

import { afterAll, beforeAll, describe, expect, setSystemTime, test } from "bun:test";
import { dayGroup, full, iso, when } from "../src/lib/time";

/** unix seconds for a local date; month is 0-based, as Date's */
const at = (y: number, mo: number, d: number, h: number, mi: number) => new Date(y, mo, d, h, mi).getTime() / 1000;
const NOW = at(2026, 11, 11, 18, 40);

beforeAll(() => setSystemTime(new Date(NOW * 1000)));
afterAll(() => setSystemTime());

describe("when", () => {
  test("under an hour: minutes ago, never 0", () => {
    expect(when(NOW - 5 * 60)).toBe("5 min ago");
    expect(when(NOW - 59 * 60)).toBe("59 min ago");
    expect(when(NOW - 20)).toBe("1 min ago");
  });
  test("earlier today: the clock time", () => {
    expect(when(at(2026, 11, 11, 9, 5))).toBe("09:05");
  });
  test("yesterday", () => {
    expect(when(at(2026, 11, 10, 23, 30))).toBe("yesterday");
    expect(when(at(2026, 11, 10, 0, 1))).toBe("yesterday");
  });
  test("within six days: the weekday", () => {
    expect(when(at(2026, 11, 7, 10, 0))).toBe("Mon");
    expect(when(at(2026, 11, 6, 12, 0))).toBe("Sun");
  });
  test("older: day and month", () => {
    expect(when(at(2026, 11, 1, 12, 0))).toBe("1 Dec");
    expect(when(at(2026, 10, 23, 8, 0))).toBe("23 Nov");
  });
});

describe("dayGroup", () => {
  test("Today, Yesterday, This week, Earlier", () => {
    expect(dayGroup(NOW - 60)).toBe("Today");
    expect(dayGroup(at(2026, 11, 11, 0, 5))).toBe("Today");
    expect(dayGroup(at(2026, 11, 10, 23, 59))).toBe("Yesterday");
    expect(dayGroup(at(2026, 11, 10, 0, 0))).toBe("Yesterday");
    expect(dayGroup(at(2026, 11, 9, 12, 0))).toBe("This week");
    expect(dayGroup(at(2026, 11, 7, 10, 0))).toBe("This week");
    expect(dayGroup(at(2026, 11, 1, 12, 0))).toBe("Earlier");
    expect(dayGroup(at(2025, 11, 11, 18, 40))).toBe("Earlier");
  });
});

describe("full and iso", () => {
  test("full: weekday, date, year and clock", () => {
    expect(full(NOW)).toBe("Fri 11 Dec 2026, 18:40");
    expect(full(at(2026, 0, 2, 7, 3))).toBe("Fri 2 Jan 2026, 07:03");
  });
  test("iso: UTC, for the title attribute", () => {
    expect(iso(NOW)).toBe(new Date(NOW * 1000).toISOString());
  });
});
