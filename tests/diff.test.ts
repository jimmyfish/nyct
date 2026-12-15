// Diff parsing, the side-by-side pairing and line staging (src/lib/diff.ts). The diffs are real git output: the first
// three come from the preview's demo repository (.hallmark/build/mock-data.js, as .hallmark/build/data.mjs reads it), the last
// two from git in a throwaway repo, for the cases the demo lacks (two hunks, a run of removed lines longer than the
// added run, "\ No newline at end of file").
// Outside src/ on purpose so tsc (include: ["src"]) doesn't see bun:test. Run: bun test tests/

import { describe, expect, test } from "bun:test";
import { buildPatch, contextGaps, diffStats, EXPAND, FULL_CONTEXT, type Hunk, lineKey, parseDiff, splitRows } from "../src/lib/diff";

/** worktree diff of src/export/csv.rs: two added lines, then one line changed. The blank context line is git's single
 * space, written ${" "} so an editor that strips trailing spaces can't empty it. */
const CSV = `diff --git a/src/export/csv.rs b/src/export/csv.rs
index 3f4b8fd..21e0aa8 100644
--- a/src/export/csv.rs
+++ b/src/export/csv.rs
@@ -9,9 +9,11 @@ pub async fn write_ledger_csv(
     while let Some(row) = rows.try_next().await? {
         w.serialize(row).await?;
     }
+    w.flush().await.map_err(ExportError::Write)?;
+    tracing::debug!(period = %period, "csv export finished");
     Ok(())
 }
${" "}
-fn header(schema: &AccountSchema) -> Vec<&str> {
+fn header(schema: &AccountSchema) -> Vec<&'static str> {
     schema.columns().map(|c| c.name).collect()
 }
`;

/** commit 85052e3, src/export/csv.rs: a hunk with no context text, a 1:1 change then a 5:5 block */
const CSV_REWRITE = `diff --git a/src/export/csv.rs b/src/export/csv.rs
index 4be45cc..3f4b8fd 100644
--- a/src/export/csv.rs
+++ b/src/export/csv.rs
@@ -1,13 +1,13 @@
 pub async fn write_ledger_csv(
     pool: &PgPool,
     period: &Period,
-    out: &mut Vec<u8>,
+    out: impl AsyncWrite + Unpin,
 ) -> Result<(), ExportError> {
-    let rows = fetch_entries(pool, period).await?;
-    let mut w = csv::Writer::from_writer(out);
-    w.write_record(header(&schema))?;
-    for row in rows {
-        w.serialize(row)?;
+    let mut rows = stream_entries(pool, period);
+    let mut w = AsyncSerializer::from_writer(out);
+    w.write_record(header(&schema)).await?;
+    while let Some(row) = rows.try_next().await? {
+        w.serialize(row).await?;
     }
     Ok(())
 }
`;

/** commit 968fc76, src/error.rs: one removed line beside four added */
const ERROR_RS = `diff --git a/src/error.rs b/src/error.rs
index e4fa2ee..17bb728 100644
--- a/src/error.rs
+++ b/src/error.rs
@@ -1,7 +1,10 @@
 impl IntoResponse for ApiError {
     fn into_response(self) -> Response {
         match self {
-            ApiError::Invalid(_) => StatusCode::UNPROCESSABLE_ENTITY.into_response(),
+            ApiError::Invalid(field) => (
+                StatusCode::UNPROCESSABLE_ENTITY,
+                Json(json!({ "field": field })),
+            ).into_response(),
         }
     }
 }
`;

/** two hunks; the second removes three lines and adds one */
const LIST = `diff --git a/list.txt b/list.txt
index ac9837c..d0ae08d 100644
--- a/list.txt
+++ b/list.txt
@@ -1,6 +1,6 @@
 line 1
 line 2
-line 3
+line three
 line 4
 line 5
 line 6
@@ -22,9 +22,7 @@ line 21
 line 22
 line 23
 line 24
-line 25
-line 26
-line 27
+line twenty-five
 line 28
 line 29
 line 30
`;

/** the last line changes in a file with no final newline */
const NO_NL = `diff --git a/greeting.txt b/greeting.txt
index 9db7df0..fe5bed5 100644
--- a/greeting.txt
+++ b/greeting.txt
@@ -1,2 +1,2 @@
 hello
-world
\\ No newline at end of file
+world!
\\ No newline at end of file
`;

const types = (h: Hunk) => h.lines.map((l) => l.t).join("");
const nums = (h: Hunk) => h.lines.map((l) => [l.o, l.n]);
const pairs = (h: Hunk) => splitRows(h).map((r) => [r.left, r.right]);
/** the patch's hunks: each "@@" line and the body lines under it */
const hunksOf = (patch: string) => {
  const out: { at: string; body: string[] }[] = [];
  for (const line of patch.replace(/\n$/, "").split("\n")) {
    if (line.startsWith("@@")) out.push({ at: line, body: [] });
    else if (out.length) out[out.length - 1].body.push(line);
  }
  return out;
};

describe("parseDiff", () => {
  test("one hunk: its header, context text and line numbers", () => {
    const { hunks } = parseDiff(CSV);
    expect(hunks).toHaveLength(1);
    const h = hunks[0];
    expect(h.header.startsWith("@@ -9,9 +9,11 @@")).toBe(true);
    expect(h.context).toBe("pub async fn write_ledger_csv(");
    expect(types(h)).toBe("   ++   -+  ");
    expect(nums(h)).toEqual([
      [9, 9], [10, 10], [11, 11],
      [null, 12], [null, 13],
      [12, 14], [13, 15], [14, 16],
      [15, null], [null, 17],
      [16, 18], [17, 19],
    ]);
    expect(h.lines[3].text).toBe("    w.flush().await.map_err(ExportError::Write)?;");
    // a blank context line keeps an empty text
    expect(h.lines[7].text).toBe("");
    expect(h.lines[8].text).toBe("fn header(schema: &AccountSchema) -> Vec<&str> {");
  });

  test("a header with nothing after the second @@ has empty context", () => {
    const h = parseDiff(CSV_REWRITE).hunks[0];
    expect(h.context).toBe("");
    expect(h.lines).toHaveLength(19);
  });

  test("two hunks, numbered from their own headers", () => {
    const { hunks } = parseDiff(LIST);
    expect(hunks).toHaveLength(2);
    expect(hunks[0].context).toBe("");
    expect(hunks[1].context).toBe("line 21");
    expect(hunks[1].lines[0]).toEqual({ t: " ", text: "line 22", o: 22, n: 22 });
    expect(hunks[1].lines[6]).toEqual({ t: "+", text: "line twenty-five", o: null, n: 25 });
    expect(hunks[1].lines[9]).toEqual({ t: " ", text: "line 30", o: 30, n: 28 });
  });

  test('"\\ No newline" is its own line, numbered on neither side', () => {
    const h = parseDiff(NO_NL).hunks[0];
    expect(types(h)).toBe(" -\\+\\");
    expect(nums(h)).toEqual([[1, 1], [2, null], [null, null], [null, 2], [null, null]]);
    expect(h.lines[1].text).toBe("world");
    expect(h.lines[3].text).toBe("world!");
  });

  test("an empty diff has no hunks", () => {
    expect(parseDiff("").hunks).toEqual([]);
  });
});

describe("lineKey", () => {
  test('"hunk:line"', () => {
    expect(lineKey(0, 3)).toBe("0:3");
    expect(lineKey(2, 11)).toBe("2:11");
  });
});

describe("splitRows", () => {
  test("context sits on both sides; added lines with nothing removed before them get a blank left", () => {
    expect(pairs(parseDiff(CSV).hunks[0])).toEqual([
      [0, 0], [1, 1], [2, 2],
      [null, 3], [null, 4],
      [5, 5], [6, 6], [7, 7],
      [8, 9],
      [10, 10], [11, 11],
    ]);
  });

  test("a run of removed lines sits beside the run of added lines after it", () => {
    expect(pairs(parseDiff(CSV_REWRITE).hunks[0])).toEqual([
      [0, 0], [1, 1], [2, 2],
      [3, 4],
      [5, 5],
      [6, 11], [7, 12], [8, 13], [9, 14], [10, 15],
      [16, 16], [17, 17], [18, 18],
    ]);
  });

  test("the shorter side of a pair of runs is padded with blanks", () => {
    // more added than removed: the left side runs out
    expect(pairs(parseDiff(ERROR_RS).hunks[0])).toEqual([
      [0, 0], [1, 1], [2, 2],
      [3, 4], [null, 5], [null, 6], [null, 7],
      [8, 8], [9, 9], [10, 10],
    ]);
    // more removed than added: the right side runs out
    expect(pairs(parseDiff(LIST).hunks[1])).toEqual([
      [0, 0], [1, 1], [2, 2],
      [3, 6], [4, null], [5, null],
      [7, 7], [8, 8], [9, 9],
    ]);
  });

  test('"\\ No newline" lines take no row', () => {
    expect(pairs(parseDiff(NO_NL).hunks[0])).toEqual([[0, 0], [1, 3]]);
  });
});

describe("diffStats", () => {
  test("counts added and removed lines, not the ---/+++ file header", () => {
    expect(diffStats(CSV)).toEqual({ add: 3, del: 1 });
    expect(diffStats(CSV_REWRITE)).toEqual({ add: 6, del: 6 });
    expect(diffStats(LIST)).toEqual({ add: 2, del: 4 });
    expect(diffStats(NO_NL)).toEqual({ add: 1, del: 1 });
    expect(diffStats("")).toEqual({ add: 0, del: 0 });
  });
});

describe("buildPatch", () => {
  test("keeps the file header git apply needs", () => {
    const p = buildPatch(CSV, [lineKey(0, 3)]);
    expect(p).toContain("diff --git a/src/export/csv.rs b/src/export/csv.rs\n");
    expect(p).toContain("--- a/src/export/csv.rs\n+++ b/src/export/csv.rs\n");
    expect(p.endsWith("\n")).toBe(true);
  });

  test("one picked line in a multi-line hunk: other + lines drop, - lines become context, counts recomputed", () => {
    const hs = hunksOf(buildPatch(CSV, [lineKey(0, 3)]));
    expect(hs).toHaveLength(1);
    expect(hs[0].at).toMatch(/^@@ -9,9 \+9,10 @@/);
    expect(hs[0].body).toEqual([
      "     while let Some(row) = rows.try_next().await? {",
      "         w.serialize(row).await?;",
      "     }",
      "+    w.flush().await.map_err(ExportError::Write)?;",
      "     Ok(())",
      " }",
      " ",
      " fn header(schema: &AccountSchema) -> Vec<&str> {",
      "     schema.columns().map(|c| c.name).collect()",
      " }",
    ]);
  });

  test("a picked - line stays a removal", () => {
    const hs = hunksOf(buildPatch(CSV, [lineKey(0, 8), lineKey(0, 9)]));
    expect(hs[0].at).toMatch(/^@@ -9,9 \+9,9 @@/);
    expect(hs[0].body).toEqual([
      "     while let Some(row) = rows.try_next().await? {",
      "         w.serialize(row).await?;",
      "     }",
      "     Ok(())",
      " }",
      " ",
      "-fn header(schema: &AccountSchema) -> Vec<&str> {",
      "+fn header(schema: &AccountSchema) -> Vec<&'static str> {",
      "     schema.columns().map(|c| c.name).collect()",
      " }",
    ]);
  });

  test("a hunk with nothing picked is left out", () => {
    const hs = hunksOf(buildPatch(LIST, [lineKey(1, 6)]));
    expect(hs).toHaveLength(1);
    expect(hs[0].at).toMatch(/^@@ -22,9 \+22,10 @@/);
    expect(hs[0].body).toEqual([
      " line 22", " line 23", " line 24",
      " line 25", " line 26", " line 27",
      "+line twenty-five",
      " line 28", " line 29", " line 30",
    ]);
  });

  test("every line picked gives back the hunk as it was", () => {
    const h = parseDiff(CSV_REWRITE).hunks[0];
    const all = h.lines.flatMap((l, i) => (l.t === "+" || l.t === "-" ? [lineKey(0, i)] : []));
    const hs = hunksOf(buildPatch(CSV_REWRITE, all));
    expect(hs[0].at).toMatch(/^@@ -1,13 \+1,13 @@/);
    expect(hs[0].body).toEqual(CSV_REWRITE.split("\n").slice(5, -1));
  });

  test('"\\ No newline" follows its line in or out', () => {
    // both picked: the hunk as it was, both markers kept
    const both = hunksOf(buildPatch(NO_NL, [lineKey(0, 1), lineKey(0, 3)]));
    expect(both[0].at).toMatch(/^@@ -1,2 \+1,2 @@/);
    expect(both[0].body).toEqual([" hello", "-world", "\\ No newline at end of file", "+world!", "\\ No newline at end of file"]);
    // only the removal: the dropped + line takes its marker with it
    const del = hunksOf(buildPatch(NO_NL, [lineKey(0, 1)]));
    expect(del[0].at).toMatch(/^@@ -1,2 \+1,1 @@/);
    expect(del[0].body).toEqual([" hello", "-world", "\\ No newline at end of file"]);
  });
});

// ---------- hidden context between hunks (contextGaps) ----------

/** CSV read with whole-file context (.hallmark/build/fullfile-data.json, "src/export/csv.rs|false"): one hunk, every line */
const CSV_FULL = `diff --git a/src/export/csv.rs b/src/export/csv.rs
index 3f4b8fd..21e0aa8 100644
--- a/src/export/csv.rs
+++ b/src/export/csv.rs
@@ -1,17 +1,19 @@
 pub async fn write_ledger_csv(
     pool: &PgPool,
     period: &Period,
     out: impl AsyncWrite + Unpin,
 ) -> Result<(), ExportError> {
     let mut rows = stream_entries(pool, period);
     let mut w = AsyncSerializer::from_writer(out);
     w.write_record(header(&schema)).await?;
     while let Some(row) = rows.try_next().await? {
         w.serialize(row).await?;
     }
+    w.flush().await.map_err(ExportError::Write)?;
+    tracing::debug!(period = %period, "csv export finished");
     Ok(())
 }
${" "}
-fn header(schema: &AccountSchema) -> Vec<&str> {
+fn header(schema: &AccountSchema) -> Vec<&'static str> {
     schema.columns().map(|c| c.name).collect()
 }
`;

/** A 40-line file ("line 1".."line 40"): a line added after line 5, and line 30 changed. LONG is git's -U3 diff of it,
 * LONG_FULL the same change with whole-file context. Built in code so the 41 context lines can't drift. */
const L = (i: number) => `line ${i}`;
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const LONG_HEAD = ["diff --git a/long.txt b/long.txt", "index 1111111..2222222 100644", "--- a/long.txt", "+++ b/long.txt"];
const LONG = `${[
  ...LONG_HEAD,
  "@@ -3,6 +3,7 @@",
  ...range(3, 5).map((i) => ` ${L(i)}`),
  "+added",
  ...range(6, 8).map((i) => ` ${L(i)}`),
  "@@ -27,7 +28,7 @@ line 26",
  ...range(27, 29).map((i) => ` ${L(i)}`),
  `-${L(30)}`,
  "+line thirty",
  ...range(31, 33).map((i) => ` ${L(i)}`),
].join("\n")}\n`;
const LONG_FULL = `${[
  ...LONG_HEAD,
  "@@ -1,40 +1,41 @@",
  ...range(1, 5).map((i) => ` ${L(i)}`),
  "+added",
  ...range(6, 29).map((i) => ` ${L(i)}`),
  `-${L(30)}`,
  "+line thirty",
  ...range(31, 40).map((i) => ` ${L(i)}`),
].join("\n")}\n`;

/** a new file: every line added, so no context anywhere */
const NEW_FILE = `diff --git a/notes.txt b/notes.txt
new file mode 100644
index 0000000..3b18e51
--- /dev/null
+++ b/notes.txt
@@ -0,0 +1,3 @@
+one
+two
+three
`;

const on = (ls: { o: number | null; n: number | null }[]) => ls.map((l) => [l.o, l.n]);

describe("contextGaps", () => {
  test("the constants", () => {
    expect(EXPAND).toBe(10);
    expect(FULL_CONTEXT).toBe(100000);
  });

  test("real diff: the 8 lines above the hunk, nothing after it", () => {
    const g = contextGaps(parseDiff(CSV), parseDiff(CSV_FULL));
    expect(g.above).toHaveLength(1);
    expect(g.above[0]).toHaveLength(8);
    expect(g.above[0].every((l) => l.t === " ")).toBe(true);
    expect(on(g.above[0])).toEqual(range(1, 8).map((i) => [i, i]));
    expect(g.above[0][0].text).toBe("pub async fn write_ledger_csv(");
    expect(g.above[0][7].text).toBe("    w.write_record(header(&schema)).await?;");
    // the hunk runs to the file's last line (new 19)
    expect(g.end).toEqual([]);
  });

  test("two hunks: the gap between them is offset by the added line, and the tail follows the last hunk", () => {
    const d = parseDiff(LONG);
    expect(d.hunks).toHaveLength(2);
    const g = contextGaps(d, parseDiff(LONG_FULL));
    expect(g.above).toHaveLength(2);
    // above the first hunk: lines 1-2, unshifted
    expect(on(g.above[0])).toEqual([[1, 1], [2, 2]]);
    expect(g.above[0].map((l) => l.text)).toEqual([L(1), L(2)]);
    // first hunk ends at new 9, second starts at new 28: new 10..27, old one behind (9..26) after "added"
    expect(g.above[1]).toHaveLength(18);
    expect(g.above[1].length).toBeGreaterThan(EXPAND);
    expect(g.above[1].every((l) => l.t === " ")).toBe(true);
    expect(on(g.above[1])).toEqual(range(10, 27).map((n) => [n - 1, n]));
    expect(g.above[1][0].text).toBe(L(9));
    expect(g.above[1][17].text).toBe(L(26));
    // second hunk ends at new 34: new 35..41, old 34..40
    expect(on(g.end)).toEqual(range(35, 41).map((n) => [n - 1, n]));
    expect(g.end.map((l) => l.text)).toEqual(range(34, 40).map(L));
  });

  test("a new file hides nothing", () => {
    const d = parseDiff(NEW_FILE);
    const g = contextGaps(d, parseDiff(NEW_FILE));
    expect(g.above).toEqual([[]]);
    expect(g.end).toEqual([]);
  });
});
