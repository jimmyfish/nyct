// The home screen's repository search (src/lib/homeFind.ts): which repositories a query keeps, and where the match
// sits in a name so the list can mark it.
// Outside src/ on purpose so tsc (include: ["src"]) doesn't see bun:test. Run: bun test tests/

import { describe, expect, test } from "bun:test";
import { findRepos, markMatch } from "../src/lib/homeFind";

const REPOS = [
  { name: "nyct", root: "/src/nyct" },
  { name: "ypacapy", root: "/src/ypacapy" },
  { name: "Nyc-Transit", root: "/src/Nyc-Transit" },
  { name: "dotfiles", root: "/src/dotfiles" },
  { name: "sync-tools", root: "/src/sync-tools" },
];

const names = (list: { name: string }[]) => list.map((r) => r.name);

describe("findRepos", () => {
  test("a blank or whitespace query keeps every repository, in order", () => {
    expect(findRepos(REPOS, "")).toEqual(REPOS);
    expect(findRepos(REPOS, "   ")).toEqual(REPOS);
    expect(findRepos(REPOS, "\t \n")).toEqual(REPOS);
  });

  test("matches a substring anywhere in the name, case ignored", () => {
    expect(names(findRepos(REPOS, "NYC"))).toEqual(["nyct", "Nyc-Transit"]);
    expect(names(findRepos(REPOS, "capy"))).toEqual(["ypacapy"]);
    expect(names(findRepos(REPOS, "FILES"))).toEqual(["dotfiles"]);
  });

  test("keeps the order of the list it was given", () => {
    expect(names(findRepos(REPOS, "n"))).toEqual(["nyct", "Nyc-Transit", "sync-tools"]);
    const reversed = [...REPOS].reverse();
    expect(names(findRepos(reversed, "n"))).toEqual(["sync-tools", "Nyc-Transit", "nyct"]);
  });

  test("returns the same objects, other fields untouched", () => {
    const [hit] = findRepos(REPOS, "ypa");
    expect(hit).toBe(REPOS[1]);
    expect(hit.root).toBe("/src/ypacapy");
  });

  test("no match gives an empty list", () => {
    expect(findRepos(REPOS, "zzz")).toEqual([]);
    expect(findRepos([], "nyct")).toEqual([]);
    expect(findRepos([], "")).toEqual([]);
  });

  test("trims the query before matching", () => {
    expect(names(findRepos(REPOS, "  nyct  "))).toEqual(["nyct"]);
    expect(names(findRepos(REPOS, "\tsync\n"))).toEqual(["sync-tools"]);
  });
});

describe("markMatch", () => {
  test("splits the name around the match", () => {
    expect(markMatch("ypacapy", "cap")).toEqual(["ypa", "cap", "y"]);
    expect(markMatch("nyct", "nyct")).toEqual(["", "nyct", ""]);
    expect(markMatch("dotfiles", "dot")).toEqual(["", "dot", "files"]);
    expect(markMatch("dotfiles", "les")).toEqual(["dotfi", "les", ""]);
  });

  test("splits at the first match only", () => {
    expect(markMatch("abcabc", "bc")).toEqual(["a", "bc", "abc"]);
    expect(markMatch("sync-sync", "SYNC")).toEqual(["", "sync", "-sync"]);
  });

  test("the match part keeps the name's own case, not the query's", () => {
    expect(markMatch("Nyc-Transit", "nyc")).toEqual(["", "Nyc", "-Transit"]);
    expect(markMatch("Nyc-Transit", "TRANS")).toEqual(["Nyc-", "Trans", "it"]);
    expect(markMatch("nyct", "YC")).toEqual(["n", "yc", "t"]);
  });

  test("the three parts put back together give the name", () => {
    const parts = markMatch("Nyc-Transit", "c-t");
    expect(parts).not.toBeNull();
    expect(parts!.join("")).toBe("Nyc-Transit");
    expect(parts![1]).toBe("c-T");
  });

  test("null for a blank query", () => {
    expect(markMatch("nyct", "")).toBeNull();
    expect(markMatch("nyct", "   ")).toBeNull();
  });

  test("null when the query is not in the name", () => {
    expect(markMatch("nyct", "zzz")).toBeNull();
    expect(markMatch("nyct", "nycto")).toBeNull();
  });

  test("trims the query before matching", () => {
    expect(markMatch("ypacapy", "  cap ")).toEqual(["ypa", "cap", "y"]);
    // the inner space is kept: "a c" is not in the name
    expect(markMatch("ypacapy", " a c ")).toBeNull();
  });
});
