// Slash-separated names as tree rows (src/lib/tree.ts): the changed-files sidebar groups paths by folder, the
// branches sidebar groups refs by prefix. The paths are the preview's demo repository's (.hallmark/build/mock-data.js).
// Outside src/ on purpose so tsc (include: ["src"]) doesn't see bun:test. Run: bun test tests/

import { describe, expect, test } from "bun:test";
import { isUnder, openRows, pathTree, type TreeEntry } from "../src/lib/tree";

const id = (s: string) => s;

/** a row without its item, so rows compare as plain data */
const shape = <T>(r: TreeEntry<T>) =>
  r.folder
    ? { folder: true, name: r.name, path: r.path, in: r.in, depth: r.depth, count: r.count }
    : { folder: false, name: r.name, in: r.in, depth: r.depth };

const dir = (name: string, path: string, at: string, depth: number, count: number) => ({
  folder: true,
  name,
  path,
  in: at,
  depth,
  count,
});
const leaf = (name: string, at: string, depth: number) => ({ folder: false, name, in: at, depth });

/** the demo repo's changes across both branches, plus src/lib.rs so "src" holds a file next to its folder */
const PATHS = [
  "CHANGELOG.md",
  "tests/export_csv.rs",
  "src/lib.rs",
  "src/export/csv.rs",
  "docs/digest.md",
  "digest/schedule_test.go",
  "digest/schedule.go",
  "config/digest.yaml",
];

/** the two Go files in the order the tree sorts them (localeCompare, which may put "_" before ".") */
const SCHEDULE = ["schedule.go", "schedule_test.go"].sort((a, b) => a.localeCompare(b));

describe("pathTree: files at the root", () => {
  test("gives only leaves, sorted by name, at depth 0 in the top folder", () => {
    const rows = pathTree(["README.md", "CHANGELOG.md", "LICENSE"], id);
    expect(rows.map(shape)).toEqual([
      leaf("CHANGELOG.md", "", 0),
      leaf("LICENSE", "", 0),
      leaf("README.md", "", 0),
    ]);
    expect(rows.some((r) => r.folder)).toBe(false);
  });

  test("an empty list gives no rows", () => {
    expect(pathTree([], id)).toEqual([]);
  });

  test("each leaf carries its item", () => {
    const rows = pathTree(["CHANGELOG.md"], id);
    expect(rows).toEqual([{ folder: false, name: "CHANGELOG.md", in: "", depth: 0, item: "CHANGELOG.md" }]);
  });
});

describe("pathTree: nested folders", () => {
  test("folders before leaves at each level, both sorted, with depth, in and count", () => {
    expect(pathTree(PATHS, id).map(shape)).toEqual([
      dir("config", "config", "", 0, 1),
      leaf("digest.yaml", "config", 1),
      dir("digest", "digest", "", 0, 2),
      leaf(SCHEDULE[0], "digest", 1),
      leaf(SCHEDULE[1], "digest", 1),
      dir("docs", "docs", "", 0, 1),
      leaf("digest.md", "docs", 1),
      dir("src", "src", "", 0, 2),
      dir("export", "src/export", "src", 1, 1),
      leaf("csv.rs", "src/export", 2),
      leaf("lib.rs", "src", 1),
      dir("tests", "tests", "", 0, 1),
      leaf("export_csv.rs", "tests", 1),
      leaf("CHANGELOG.md", "", 0),
    ]);
  });

  test("the input order does not change the rows", () => {
    expect(pathTree([...PATHS].reverse(), id).map(shape)).toEqual(pathTree(PATHS, id).map(shape));
  });

  test("count counts every leaf below, however deep", () => {
    const rows = pathTree(["a/x.txt", "a/b/y.txt", "a/b/c/z.txt", "a/b/c/w.txt"], id);
    const counts = Object.fromEntries(rows.flatMap((r) => (r.folder ? [[r.path, r.count]] : [])));
    expect(counts).toEqual({ a: 4, "a/b": 3, "a/b/c": 2 });
  });

  test("the demo branch's three folders sit side by side at the top", () => {
    const rows = pathTree(["src/export/csv.rs", "tests/export_csv.rs", "fixtures/period-2026-11.csv"], id);
    expect(rows.map(shape)).toEqual([
      dir("fixtures", "fixtures", "", 0, 1),
      leaf("period-2026-11.csv", "fixtures", 1),
      dir("src/export", "src/export", "", 0, 1),
      leaf("csv.rs", "src/export", 1),
      dir("tests", "tests", "", 0, 1),
      leaf("export_csv.rs", "tests", 1),
    ]);
  });
});

describe("pathTree: joining single-child folders", () => {
  test("a folder holding only one folder joins it into one row", () => {
    expect(pathTree(["src/export/csv.rs"], id).map(shape)).toEqual([
      dir("src/export", "src/export", "", 0, 1),
      leaf("csv.rs", "src/export", 1),
    ]);
  });

  test("a chain of several single-child folders joins into one row", () => {
    expect(pathTree(["a/b/c/d.txt"], id).map(shape)).toEqual([dir("a/b/c", "a/b/c", "", 0, 1), leaf("d.txt", "a/b/c", 1)]);
  });

  test("a folder holding a file and a folder does not join", () => {
    expect(pathTree(["a/x.txt", "a/b/y.txt"], id).map(shape)).toEqual([
      dir("a", "a", "", 0, 2),
      dir("b", "a/b", "a", 1, 1),
      leaf("y.txt", "a/b", 2),
      leaf("x.txt", "a", 1),
    ]);
  });

  test("a folder holding two folders does not join, but each child chain still does", () => {
    expect(pathTree(["src/export/csv/mod.rs", "src/report/pdf.rs"], id).map(shape)).toEqual([
      dir("src", "src", "", 0, 2),
      dir("export/csv", "src/export/csv", "src", 1, 1),
      leaf("mod.rs", "src/export/csv", 2),
      dir("report", "src/report", "src", 1, 1),
      leaf("pdf.rs", "src/report", 2),
    ]);
  });
});

describe("pathTree: branch names with a key", () => {
  const REFS = [
    { name: "main" },
    { name: "feat/gzip-export" },
    { name: "feat/csv-export" },
    { name: "fix/rounding-half-even" },
  ];

  test("groups refs by prefix, folders first, then the top-level refs", () => {
    const rows = pathTree(REFS, (r) => r.name);
    expect(rows.map(shape)).toEqual([
      dir("feat", "feat", "", 0, 2),
      leaf("csv-export", "feat", 1),
      leaf("gzip-export", "feat", 1),
      dir("fix", "fix", "", 0, 1),
      leaf("rounding-half-even", "fix", 1),
      leaf("main", "", 0),
    ]);
  });

  test("each leaf carries the ref object itself", () => {
    const rows = pathTree(REFS, (r) => r.name);
    const items = rows.flatMap((r) => (r.folder ? [] : [r.item]));
    expect(items).toHaveLength(4);
    expect(items[0]).toBe(REFS[2]);
    expect(items[1]).toBe(REFS[1]);
    expect(items[2]).toBe(REFS[3]);
    expect(items[3]).toBe(REFS[0]);
  });

  test("a folder holding one leaf is not joined into it (joining is folder to folder only)", () => {
    expect(pathTree([{ name: "fix/x" }], (r) => r.name).map(shape)).toEqual([
      dir("fix", "fix", "", 0, 1),
      leaf("x", "fix", 1),
    ]);
  });
});

describe("isUnder", () => {
  test("a folder is under itself", () => {
    expect(isUnder("a", "a")).toBe(true);
    expect(isUnder("src/export", "src/export")).toBe(true);
  });

  test("a folder inside it is under it, at any depth", () => {
    expect(isUnder("a/b", "a")).toBe(true);
    expect(isUnder("a/b/c", "a")).toBe(true);
  });

  test("a sibling sharing the prefix is not under it", () => {
    expect(isUnder("ab", "a")).toBe(false);
    expect(isUnder("src/exporter", "src/export")).toBe(false);
  });

  test("a parent is not under its child, and the top is not under a folder", () => {
    expect(isUnder("a", "a/b")).toBe(false);
    expect(isUnder("", "a")).toBe(false);
  });
});

describe("openRows", () => {
  const rows = pathTree(PATHS, id);
  const names = (rs: TreeEntry<string>[]) => rs.map((r) => (r.folder ? `${r.path}/` : `${r.in}:${r.name}`));

  test("an empty closed set returns every row, as a new array", () => {
    const out = openRows(rows, new Set());
    expect(out).toEqual(rows);
    expect(out).not.toBe(rows);
  });

  test("closing src hides every row in src or under it, but keeps the src row", () => {
    const out = openRows(rows, new Set(["src"]));
    expect(out).toEqual(rows.filter((r) => !isUnder(r.in, "src")));
    expect(names(out)).toEqual([
      "config/",
      "config:digest.yaml",
      "digest/",
      `digest:${SCHEDULE[0]}`,
      `digest:${SCHEDULE[1]}`,
      "docs/",
      "docs:digest.md",
      "src/",
      "tests/",
      "tests:export_csv.rs",
      ":CHANGELOG.md",
    ]);
  });

  test("closing a nested folder hides only its subtree", () => {
    const out = openRows(rows, new Set(["src/export"]));
    expect(names(out)).toEqual([
      "config/",
      "config:digest.yaml",
      "digest/",
      `digest:${SCHEDULE[0]}`,
      `digest:${SCHEDULE[1]}`,
      "docs/",
      "docs:digest.md",
      "src/",
      "src/export/",
      "src:lib.rs",
      "tests/",
      "tests:export_csv.rs",
      ":CHANGELOG.md",
    ]);
  });

  test("closing several folders hides each one's subtree", () => {
    const out = openRows(rows, new Set(["digest", "src"]));
    expect(names(out)).toEqual([
      "config/",
      "config:digest.yaml",
      "digest/",
      "docs/",
      "docs:digest.md",
      "src/",
      "tests/",
      "tests:export_csv.rs",
      ":CHANGELOG.md",
    ]);
  });

  test("closing a joined folder keeps its row and hides its leaves", () => {
    const joined = pathTree(["src/export/csv.rs"], id);
    expect(openRows(joined, new Set(["src/export"])).map(shape)).toEqual([dir("src/export", "src/export", "", 0, 1)]);
  });

  test("a closed name that is only a prefix of a folder hides nothing", () => {
    expect(openRows(rows, new Set(["sr", "doc"]))).toEqual(rows);
  });
});
