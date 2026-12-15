// Unified diffs: parsing, the side-by-side pairing, stats, and the patch git applies to the index for picked lines.
// The line-pick patch follows the first client's, which staged lines this way against real repositories.

export type DiffLine = { t: " " | "+" | "-" | "\\"; text: string; o: number | null; n: number | null };
export type Hunk = { header: string; context: string; lines: DiffLine[] };
export type ParsedDiff = {
  /** the lines before the first hunk: diff --git, index, ---, +++, mode lines */
  header: string[];
  hunks: Hunk[];
  binary: boolean;
};

const HUNK = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(.*)$/;

export function parseDiff(raw: string): ParsedDiff {
  const out: ParsedDiff = { header: [], hunks: [], binary: false };
  if (!raw) return out;
  let h: Hunk | null = null;
  let o = 0;
  let n = 0;
  for (const line of raw.replace(/\n$/, "").split("\n")) {
    if (line.startsWith("@@")) {
      const m = HUNK.exec(line);
      if (!m) continue;
      o = Number(m[1]);
      n = Number(m[3]);
      h = { header: line, context: m[5].trim(), lines: [] };
      out.hunks.push(h);
      continue;
    }
    if (!h) {
      out.header.push(line);
      if (line.startsWith("Binary files") || line === "GIT binary patch") out.binary = true;
      continue;
    }
    const t = line[0];
    const text = line.slice(1);
    if (t === " ") h.lines.push({ t, text, o: o++, n: n++ });
    else if (t === "-") h.lines.push({ t, text, o: o++, n: null });
    else if (t === "+") h.lines.push({ t, text, o: null, n: n++ });
    else if (t === "\\") h.lines.push({ t, text: line, o: null, n: null });
    // an empty line inside a hunk is a context line whose trailing space an editor stripped
    else if (line === "") h.lines.push({ t: " ", text: "", o: o++, n: n++ });
  }
  return out;
}

/** context lines that read the whole file: a diff read with this many has one hunk spanning the file */
export const FULL_CONTEXT = 100000;
/** lines one expand arrow shows */
export const EXPAND = 10;

/** The unchanged lines a diff leaves out, from the same diff read with FULL_CONTEXT: above[hi] holds the context lines
 *  between hunk hi-1's last new line (0 for the first hunk) and hunk hi's new start, end those after the last hunk.
 *  Keyed by new line number, so the two diffs' hunks needn't line up. */
export function contextGaps(d: ParsedDiff, full: ParsedDiff): { above: DiffLine[][]; end: DiffLine[] } {
  const ctx = new Map<number, DiffLine>();
  let last = 0;
  for (const h of full.hunks) for (const l of h.lines) {
    if (l.t !== " " || l.n === null) continue;
    ctx.set(l.n, l);
    if (l.n > last) last = l.n;
  }
  const span = (from: number, to: number) => {
    const out: DiffLine[] = [];
    for (let n = from; n < to; n++) {
      const l = ctx.get(n);
      if (l) out.push(l);
    }
    return out;
  };
  let end = 0;
  const above = d.hunks.map((h) => {
    const start = Number(HUNK.exec(h.header)?.[3] ?? 0);
    const ls = span(end + 1, start);
    for (const l of h.lines) if (l.n !== null && l.n > end) end = l.n;
    return ls;
  });
  return { above, end: span(end + 1, last + 1) };
}

/** a picked line's key: hunk index, then line index inside the hunk */
export const lineKey = (hunk: number, line: number) => `${hunk}:${line}`;

/** Side-by-side rows: context on both sides; a run of removed lines beside the run of added lines that follows it,
 *  the shorter side padded with null (a blank cell). Indices into h.lines; "\" lines are left out. */
export function splitRows(h: Hunk): { left: number | null; right: number | null }[] {
  const rows: { left: number | null; right: number | null }[] = [];
  const ls = h.lines.map((l, i) => ({ t: l.t, i })).filter((l) => l.t !== "\\");
  for (let i = 0; i < ls.length; ) {
    if (ls[i].t === " ") {
      rows.push({ left: ls[i].i, right: ls[i].i });
      i++;
      continue;
    }
    const dels: number[] = [];
    const adds: number[] = [];
    while (i < ls.length && ls[i].t === "-") dels.push(ls[i++].i);
    while (i < ls.length && ls[i].t === "+") adds.push(ls[i++].i);
    for (let j = 0; j < Math.max(dels.length, adds.length); j++) rows.push({ left: dels[j] ?? null, right: adds[j] ?? null });
  }
  return rows;
}

export function diffStats(raw: string | ParsedDiff): { add: number; del: number } {
  const d = typeof raw === "string" ? parseDiff(raw) : raw;
  let add = 0;
  let del = 0;
  for (const h of d.hunks) for (const l of h.lines) {
    if (l.t === "+") add++;
    else if (l.t === "-") del++;
  }
  return { add, del };
}

/**
 * A patch holding only the picked lines, for `git apply --cached`.
 * Forward (the diff is index → worktree, applied as is): an unpicked "+" drops out, an unpicked "-" stays as context.
 * reverse (the diff is HEAD → index, applied with --reverse to take lines back out of the index): an unpicked "+"
 * stays as context (the index has it), an unpicked "-" drops out (the index doesn't).
 * Hunk headers are recounted, and the side that moves is shifted by what earlier hunks added or dropped, so git
 * finds each hunk where it is. Returns "" when nothing is picked.
 */
export function buildPatch(raw: string, picked: string[], reverse = false): string {
  const d = parseDiff(raw);
  const sel = new Set(picked);
  const body: string[] = [];
  let shift = 0;
  let every = true;
  d.hunks.forEach((h, hi) => {
    const m = HUNK.exec(h.header);
    if (!m) return;
    const oldStart = Number(m[1]);
    const newStart = Number(m[3]);
    const has = h.lines.some((l, li) => (l.t === "+" || l.t === "-") && sel.has(lineKey(hi, li)));
    if (!has) {
      if (h.lines.some((l) => l.t === "+" || l.t === "-")) every = false;
      // a skipped hunk's change never lands, so later hunks sit where the fixed side says
      return;
    }
    const out: string[] = [];
    let lastKept = true;
    h.lines.forEach((l, li) => {
      if (l.t === " ") {
        out.push(` ${l.text}`);
        lastKept = true;
        return;
      }
      // "\ No newline at end of file" belongs to the line before it, so it goes only when that line went
      if (l.t === "\\") {
        if (lastKept) out.push(l.text);
        return;
      }
      if (sel.has(lineKey(hi, li))) {
        out.push(l.t + l.text);
        lastKept = true;
        return;
      }
      every = false;
      const toContext = reverse ? l.t === "+" : l.t === "-";
      if (toContext) {
        out.push(` ${l.text}`);
        lastKept = true;
      } else lastKept = false;
    });
    const oldLen = out.filter((s) => s[0] === " " || s[0] === "-").length;
    const newLen = out.filter((s) => s[0] === " " || s[0] === "+").length;
    // forward: the old side is the index, fixed; the new side moves. reverse: the new side is the index, fixed.
    const o = reverse ? newStart - shift : oldStart;
    const n = reverse ? newStart : oldStart + shift;
    body.push(`@@ -${o},${oldLen} +${n},${newLen} @@`, ...out);
    shift += newLen - oldLen;
  });
  if (!body.length) return "";
  let header = d.header.filter((l) => /^(diff --git |--- |\+\+\+ |new file mode |deleted file mode |index )/.test(l));
  // part of a deleted file: the file stays, so the patch can't say it goes
  if (!every && header.some((l) => l.startsWith("deleted file mode"))) {
    const path = /^diff --git a\/(.*) b\/(.*)$/.exec(header[0] ?? "")?.[2];
    header = header
      .filter((l) => !l.startsWith("deleted file mode") && !l.startsWith("index "))
      .map((l) => (l === "+++ /dev/null" && path ? `+++ b/${path}` : l));
  }
  return `${[...header, ...body].join("\n")}\n`;
}
