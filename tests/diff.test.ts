// Diff parsing, the side-by-side pairing and line staging (src/lib/diff.ts). The diffs are real git output: the first
// three come from the preview's demo repository (.hallmark/build/mock-data.js, as .hallmark/build/data.mjs reads it), the last
// two from git in a throwaway repo, for the cases the demo lacks (two hunks, a run of removed lines longer than the
// added run, "\ No newline at end of file").
// Outside src/ on purpose so tsc (include: ["src"]) doesn't see bun:test. Run: bun test tests/

import { describe, expect, test } from "bun:test";
import { buildPatch, diffStats, type Hunk, lineKey, parseDiff, splitRows } from "../src/lib/diff";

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
