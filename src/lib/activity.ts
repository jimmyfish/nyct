// Home's activity grid: commits per local calendar day from the reflog times home_heads reads (HomeHead.activity).
// Pure: no DOM, no store.

/** Home's activity grid: this many weeks, a column each */
export const WEEKS = 11;

/** the local calendar day of a unix time, as a day count: local date parts through Date.UTC, so DST never shifts a day */
const dayNo = (t: number) => {
  const d = new Date(t * 1000);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
};

/** commits per local calendar day, oldest first, the last entry is the local day of `now` (unix seconds). Length weeks * 7. Times outside the window are ignored. */
export function activityDays(times: number[], now: number, weeks = WEEKS): number[] {
  const span = Math.max(0, Math.floor(weeks)) * 7;
  const days: number[] = Array(span).fill(0);
  const today = dayNo(now);
  for (const t of times) {
    if (!Number.isFinite(t)) continue;
    const i = span - 1 - (today - dayNo(t));
    if (i >= 0 && i < span) days[i]++;
  }
  return days;
}

/** a day's shade: 0 none, 1 one commit, 2 two or three, 3 four or more */
export function activityLevel(n: number): 0 | 1 | 2 | 3 {
  if (n <= 0) return 0;
  if (n === 1) return 1;
  if (n <= 3) return 2;
  return 3;
}
