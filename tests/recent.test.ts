// The Home list's pure edits (src/lib/recent.ts): forgetting a repository and pointing one at the folder it moved to.
// Outside src/ on purpose so tsc (include: ["src"]) doesn't see bun:test. Run: bun test tests/

import { describe, expect, test } from "bun:test";
import { forget, relocate } from "../src/lib/recent";
import type { Recent } from "../src/lib/repoLook";

function sample(): Recent[] {
  return [
    { root: "/work/platform", name: "platform", at: 300, alias: "Platform", colour: 3 },
    { root: "/work/api", name: "api", at: 200 },
    { root: "/work/web", name: "web", at: 100, colour: 6 },
  ];
}

describe("forget", () => {
  test("removes only that root and keeps the order", () => {
    expect(forget(sample(), "/work/api")).toEqual([
      { root: "/work/platform", name: "platform", at: 300, alias: "Platform", colour: 3 },
      { root: "/work/web", name: "web", at: 100, colour: 6 },
    ]);
  });
  test("a root not on the list returns an equal list", () => {
    expect(forget(sample(), "/work/missing")).toEqual(sample());
  });
  test("does not mutate its input", () => {
    const recent = sample();
    forget(recent, "/work/platform");
    expect(recent).toEqual(sample());
  });
});

describe("relocate", () => {
  test("keeps alias, colour, at and position; sets root and name", () => {
    expect(relocate(sample(), "/work/platform", "/moved/platform-2", "platform-2")).toEqual([
      { root: "/moved/platform-2", name: "platform-2", at: 300, alias: "Platform", colour: 3 },
      { root: "/work/api", name: "api", at: 200 },
      { root: "/work/web", name: "web", at: 100, colour: 6 },
    ]);
  });
  test("drops an entry already at the new root; the moved entry wins", () => {
    expect(relocate(sample(), "/work/platform", "/work/web", "web")).toEqual([
      { root: "/work/web", name: "web", at: 300, alias: "Platform", colour: 3 },
      { root: "/work/api", name: "api", at: 200 },
    ]);
    expect(relocate(sample(), "/work/web", "/work/platform", "platform")).toEqual([
      { root: "/work/api", name: "api", at: 200 },
      { root: "/work/platform", name: "platform", at: 100, colour: 6 },
    ]);
  });
  test("a from root not on the list leaves the list unchanged", () => {
    expect(relocate(sample(), "/work/missing", "/work/api", "api")).toEqual(sample());
  });
  test("does not mutate its input", () => {
    const recent = sample();
    relocate(recent, "/work/platform", "/work/web", "web");
    expect(recent).toEqual(sample());
  });
});
