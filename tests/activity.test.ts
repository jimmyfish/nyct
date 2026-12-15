// The home screen's commit activity strip (src/lib/activity.ts): commits per local calendar day over the last weeks,
// and the level each count shades to. "now" is the preview's own: Friday 11 December 2026, 18:40 local time. Dates are
// built in local time, so the tests hold in any time zone.
// Outside src/ on purpose so tsc (include: ["src"]) doesn't see bun:test. Run: bun test tests/

import { describe, expect, test } from "bun:test";
import { WEEKS, activityDays, activityLevel } from "../src/lib/activity";

/** unix seconds for a local date; month is 0-based, as Date's */
const at = (y: number, mo: number, d: number, h: number, mi: number) => new Date(y, mo, d, h, mi).getTime() / 1000;
const NOW = at(2026, 11, 11, 18, 40);
const sum = (days: number[]) => days.reduce((a, b) => a + b, 0);

describe("activityDays", () => {
  test("77 days by default, weeks * 7 when given", () => {
    expect(WEEKS).toBe(11);
    expect(activityDays([], NOW)).toHaveLength(77);
    expect(activityDays([], NOW, 4)).toHaveLength(28);
    expect(activityDays([], NOW, 1)).toHaveLength(7);
  });

  test("no times: every day is zero", () => {
    expect(activityDays([], NOW).every((n) => n === 0)).toBe(true);
  });

  test("a commit at now lands in the last slot", () => {
    const days = activityDays([NOW], NOW);
    expect(days[76]).toBe(1);
    expect(sum(days)).toBe(1);
  });

  test("earlier the same local day lands in the last slot too", () => {
    const days = activityDays([at(2026, 11, 11, 0, 1), at(2026, 11, 11, 9, 30)], NOW);
    expect(days[76]).toBe(2);
    expect(sum(days)).toBe(2);
  });

  test("yesterday, local, lands in the second-to-last slot", () => {
    const days = activityDays([at(2026, 11, 10, 23, 59), at(2026, 11, 10, 0, 0)], NOW);
    expect(days[75]).toBe(2);
    expect(days[76]).toBe(0);
    expect(sum(days)).toBe(2);
  });

  test("the first slot is the day 76 days back; one day earlier is outside", () => {
    // 11 Dec minus 76 days is 26 Sep
    const days = activityDays([at(2026, 8, 26, 0, 5), at(2026, 8, 26, 23, 55), at(2026, 8, 25, 23, 55)], NOW);
    expect(days[0]).toBe(2);
    expect(sum(days)).toBe(2);
  });

  test("times older than the window and times in the future are ignored", () => {
    const days = activityDays([at(2026, 0, 1, 12, 0), at(2025, 11, 11, 18, 40), at(2026, 11, 12, 10, 0), at(2027, 0, 5, 9, 0)], NOW);
    expect(sum(days)).toBe(0);
  });

  test("several commits on one day add up, other days stay apart", () => {
    const days = activityDays(
      [at(2026, 11, 8, 9, 0), at(2026, 11, 8, 11, 0), at(2026, 11, 8, 17, 0), at(2026, 11, 9, 10, 0), NOW],
      NOW,
    );
    expect(days[73]).toBe(3); // 8 Dec
    expect(days[74]).toBe(1); // 9 Dec
    expect(days[75]).toBe(0); // 10 Dec
    expect(days[76]).toBe(1); // 11 Dec
    expect(sum(days)).toBe(5);
  });

  test("a shorter window counts back from now's day", () => {
    const days = activityDays([at(2026, 11, 5, 12, 0), at(2026, 11, 4, 12, 0)], NOW, 1);
    expect(days[0]).toBe(1); // 5 Dec, 6 days back
    expect(sum(days)).toBe(1);
  });
});

describe("activityLevel", () => {
  test("0 none, 1 one, 2 two or three, 3 four or more", () => {
    expect([0, 1, 2, 3, 4, 10].map(activityLevel)).toEqual([0, 1, 2, 2, 3, 3]);
  });
});
