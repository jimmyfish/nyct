// What a git command printed, read for the command log (CommandLog.tsx): each line's kind, the links in it, what the
// remote said, the error git gave and the way on when a push met commits it lacks. After the preview's kit.mjs
// (logNote, outLine, linkify, prLink, host). Pure: no React, no store.

export type LineKind = "err" | "hint" | "remote" | "plain";

/** a line of output: git's error (error:, fatal:, a rejected ref " ! ["), its hint, the remote's words, or plain */
export function lineKind(line: string): LineKind {
  if (/^(error|fatal):/.test(line) || /^ ! \[/.test(line)) return "err";
  if (/^hint:/.test(line)) return "hint";
  if (/^remote:/.test(line)) return "remote";
  return "plain";
}

export type Chunk = { text: string } | { url: string };

const URL_RE = /https?:\/\/[^\s'"<>]+/g;

/** a line split into its text and its http(s) links, in order; no empty text between them */
export function chunks(line: string): Chunk[] {
  const out: Chunk[] = [];
  let at = 0;
  for (const m of line.matchAll(URL_RE)) {
    const i = m.index ?? 0;
    if (i > at) out.push({ text: line.slice(at, i) });
    out.push({ url: m[0] });
    at = i + m[0].length;
  }
  if (at < line.length) out.push({ text: line.slice(at) });
  return out;
}

/** the page a push offers for a pull request (GitHub), merge request (GitLab) or pull request (Bitbucket) */
export function prLink(out: string): string | null {
  return (out.match(URL_RE) ?? []).find((u) => /\/pull\/new\/|\/merge_requests\/new|\/pull-requests\/new/.test(u)) ?? null;
}

/** who the remote is, by the links it printed */
export function hostName(out: string): string {
  return /github\.com/.test(out) ? "GitHub" : /gitlab/.test(out) ? "GitLab" : /bitbucket/.test(out) ? "Bitbucket" : "origin";
}

/** what the remote said: its non-empty remote: lines, without the prefix */
export function remoteSaid(out: string): string[] {
  return out
    .split("\n")
    .filter((l) => /^remote:\s*\S/.test(l))
    .map((l) => l.replace(/^remote:\s*/, ""));
}

/** what git said of a failure: its error lines without error:/fatal:, and its hints run together */
export function gitSaid(out: string): { errors: string[]; hint: string } {
  const lines = out.split("\n");
  return {
    errors: lines.filter((l) => lineKind(l) === "err").map((l) => l.replace(/^(error|fatal):\s*/, "").trim()),
    hint: lines
      .filter((l) => lineKind(l) === "hint")
      .map((l) => l.replace(/^hint:\s?/, ""))
      .join(" "),
  };
}

/** a push origin turned away because it has commits this branch lacks ("fetch first", "non-fast-forward"): the ref
 *  it named, or "the branch"; null for any other failure */
export function behind(out: string): { ref: string } | null {
  if (!/\((fetch first|non-fast-forward)\)/.test(out)) return null;
  return { ref: out.match(/->\s+(\S+)\s+\(/)?.[1] ?? "the branch" };
}

/** the git subcommand: the first word after git that isn't an option (-c and -C take the next word with them) */
export function verb(args: string): string {
  const w = args.trim().split(/\s+/);
  let i = w[0] === "git" ? 1 : 0;
  while (i < w.length && w[i].startsWith("-")) i += w[i] === "-c" || w[i] === "-C" ? 2 : 1;
  return w[i] ?? "";
}

const DONE: Record<string, [string, string]> = {
  push: ["pushed", "Pushed"],
  pull: ["pulled", "Pulled"],
  fetch: ["fetched", "Fetched"],
  commit: ["committed", "Committed"],
};
const FAILED: Record<string, string> = { push: "Push rejected", pull: "Pull failed", fetch: "Fetch failed" };
const own = <T>(o: Record<string, T>, k: string): T | undefined => (Object.keys(o).includes(k) ? o[k] : undefined);

/** the word at the end of a row: what it did, "rejected" for a failed push, else the exit code */
export function resultWord(e: { args: string; code: number }): string {
  const v = verb(e.args);
  if (e.code === 0) return own(DONE, v)?.[0] ?? "done";
  return v === "push" ? "rejected" : `exit ${e.code}`;
}

/** the head of an opened row's outcome */
export function headline(e: { args: string; code: number }): string {
  const v = verb(e.args);
  if (e.code === 0) return own(DONE, v)?.[1] ?? "Done";
  return own(FAILED, v) ?? "Failed";
}

/** how long it took: ms under a second, else seconds to two places */
export function took(ms: number): string {
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(2)} s`;
}

/** who started the commands the log shows: everyone, only you, or only nyct */
export type Who = "all" | "you" | "nyct";

/** whether the log shows a command: a read only with the Reads chip on (a failed read always, as the log showed
 *  it before), only failures with Failed on, and only who the Started by switch picked */
export function shows(e: { by: "you" | "nyct"; write: boolean; code: number }, f: { who: Who; reads: boolean; failed: boolean }): boolean {
  return !((!e.write && e.code === 0 && !f.reads) || (f.failed && e.code === 0) || (f.who !== "all" && e.by !== f.who));
}
