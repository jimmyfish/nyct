// The home screen's shelves (src/lib/shelves.ts): repositories grouped by the folder they sit in.
// Outside src/ on purpose so tsc (include: ["src"]) doesn't see bun:test. Run: bun test tests/

import { describe, expect, test } from "bun:test";
import { folderOf, shelvesOf } from "../src/lib/shelves";

describe("folderOf", () => {
  test("drops the last segment", () => {
    expect(folderOf("/Users/a/work/x")).toBe("/Users/a/work");
  });
  test("a trailing slash is not a segment", () => {
    expect(folderOf("/Users/a/work/x/")).toBe("/Users/a/work");
  });
  test("a folder at the top gives /", () => {
    expect(folderOf("/x")).toBe("/");
  });
  test("Windows paths split on backslashes", () => {
    expect(folderOf("C:\\code\\x")).toBe("C:\\code");
  });
});

describe("shelvesOf", () => {
  test("shelves in order of first appearance, items keep their order", () => {
    const items = [
      { root: "/w/b/one", n: 1 },
      { root: "/w/a/two", n: 2 },
      { root: "/w/b/three", n: 3 },
      { root: "/w/a/four", n: 4 },
      { root: "/w/c/five", n: 5 },
    ];
    const shelves = shelvesOf(items);
    expect(shelves.map((s) => s.folder)).toEqual(["/w/b", "/w/a", "/w/c"]);
    expect(shelves.map((s) => s.items.map((i) => i.n))).toEqual([[1, 3], [2, 4], [5]]);
    expect(shelves[0].items[0]).toBe(items[0]);
  });

  test("a repository inside another's folder gets a shelf of its own", () => {
    const shelves = shelvesOf([{ root: "/w/p" }, { root: "/w/p/sub" }]);
    expect(shelves).toEqual([
      { folder: "/w", items: [{ root: "/w/p" }] },
      { folder: "/w/p", items: [{ root: "/w/p/sub" }] },
    ]);
  });

  test("no items, no shelves", () => {
    expect(shelvesOf([])).toEqual([]);
  });
});
