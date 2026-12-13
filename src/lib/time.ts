// Dates as the preview writes them (kit.mjs's when, dayGroup, full, iso). Times are unix seconds, as git gives them.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const pad = (n: number) => String(n).padStart(2, "0");
const nowSec = () => Date.now() / 1000;
const yesterday = (now: Date) => {
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  return y;
};

/** a short time for a row: "5 min ago", "14:02" today, "yesterday", a weekday this week, else "3 Dec" */
export function when(ts: number, now = nowSec()): string {
  const d = new Date(ts * 1000);
  const n = new Date(now * 1000);
  const s = now - ts;
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))} min ago`;
  if (d.toDateString() === n.toDateString()) return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (d.toDateString() === yesterday(n).toDateString()) return "yesterday";
  if (s < 6 * 86400) return DAYS[d.getDay()];
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** the heading a row sits under in a list by date */
export function dayGroup(ts: number, now = nowSec()): "Today" | "Yesterday" | "This week" | "Earlier" {
  const d = new Date(ts * 1000);
  const n = new Date(now * 1000);
  if (d.toDateString() === n.toDateString()) return "Today";
  if (d.toDateString() === yesterday(n).toDateString()) return "Yesterday";
  if (now - ts < 6 * 86400) return "This week";
  return "Earlier";
}

/** the whole date, for a tooltip or a commit's head: "Fri 11 Dec 2026, 18:40" */
export function full(ts: number): string {
  const d = new Date(ts * 1000);
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** for <time dateTime> */
export const iso = (ts: number) => new Date(ts * 1000).toISOString();

/** a clock time with seconds, for the command log (its entries are unix milliseconds) */
export function clock(ms: number): string {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
