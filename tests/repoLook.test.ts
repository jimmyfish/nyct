// How a repository looks everywhere (src/lib/repoLook.ts): its colour, its name, the tint style and its icon.
// Outside src/ on purpose so tsc (include: ["src"]) doesn't see bun:test. Run: bun test tests/

import { describe, expect, test } from "bun:test";
import { COLOURS, colourOf, nameOf, projColor, repoIcon, tint, type Recent } from "../src/lib/repoLook";

const recent: Recent[] = [
  { root: "/w/platform", name: "platform", at: 3, alias: "Platform API", colour: 6 },
  { root: "/w/web", name: "web", at: 2, alias: "" },
  { root: "/w/plain", name: "plain", at: 1 },
];

describe("projColor", () => {
  test("the same root always gives the same colour", () => {
    for (const root of ["/w/platform", "/Users/me/src/nyct", "C:\\work\\x", ""]) expect(projColor(root)).toBe(projColor(root));
  });
  test("always one of 1..8", () => {
    for (let i = 0; i < 200; i++) {
      const n = projColor(`/some/root/${i}/${"x".repeat(i % 17)}`);
      expect(Number.isInteger(n)).toBe(true);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(8);
    }
  });
  test("roots spread over more than one colour", () => {
    const seen = new Set<number>();
    for (let i = 0; i < 64; i++) seen.add(projColor(`/w/repo-${i}`));
    expect(seen.size).toBeGreaterThan(1);
  });
});

describe("COLOURS", () => {
  test("ypacapy's eight, in display order", () => {
    expect(COLOURS).toEqual([
      { id: 5, name: "Turquoise" },
      { id: 2, name: "Emerald" },
      { id: 7, name: "Sunflower" },
      { id: 3, name: "Carrot" },
      { id: 6, name: "Alizarin" },
      { id: 1, name: "River" },
      { id: 8, name: "Asphalt" },
      { id: 4, name: "Amethyst" },
    ]);
  });
  test("eight unique ids covering 1..8", () => {
    const ids = COLOURS.map((c) => c.id);
    expect(ids.length).toBe(8);
    expect(new Set(ids).size).toBe(8);
    expect([...ids].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});

describe("colourOf", () => {
  test("a stored colour wins", () => {
    expect(colourOf(recent, "/w/platform")).toBe(6);
  });
  test("no stored colour: the hash colour", () => {
    expect(colourOf(recent, "/w/web")).toBe(projColor("/w/web"));
    expect(colourOf(recent, "/w/plain")).toBe(projColor("/w/plain"));
  });
  test("a root not in recent: the hash colour", () => {
    expect(colourOf(recent, "/w/elsewhere")).toBe(projColor("/w/elsewhere"));
    expect(colourOf([], "/w/platform")).toBe(projColor("/w/platform"));
  });
});

describe("nameOf", () => {
  test("a non-empty alias wins", () => {
    expect(nameOf(recent, "/w/platform", "platform")).toBe("Platform API");
  });
  test("an empty or missing alias falls back", () => {
    expect(nameOf(recent, "/w/web", "web")).toBe("web");
    expect(nameOf(recent, "/w/plain", "plain")).toBe("plain");
    expect(nameOf(recent, "/w/elsewhere", "elsewhere")).toBe("elsewhere");
  });
});

describe("tint", () => {
  test("the --fg and --bg of one project colour", () => {
    expect(tint(3)).toEqual({ "--fg": "var(--proj-3-fg)", "--bg": "var(--proj-3-bg)" } as never);
    expect(tint(8)).toEqual({ "--fg": "var(--proj-8-fg)", "--bg": "var(--proj-8-bg)" } as never);
  });
});

describe("repoIcon", () => {
  test("a submodule is always workflow", () => {
    expect(repoIcon({ sub: true })).toBe("workflow");
    expect(repoIcon({ sub: true, remote: "git@github.com:acme/lib.git", holder: true })).toBe("workflow");
  });
  test("a known host gives its logo", () => {
    expect(repoIcon({ sub: false, remote: "git@github.com:acme/platform.git" })).toBe("logo-github");
    expect(repoIcon({ sub: false, remote: "https://github.com/acme/platform", holder: true })).toBe("logo-github");
    expect(repoIcon({ sub: false, remote: "https://gitlab.com/acme/platform" })).toBe("logo-gitlab");
  });
  test("no host and holding submodules: layers", () => {
    expect(repoIcon({ sub: false, holder: true })).toBe("layers");
    expect(repoIcon({ sub: false, remote: null, holder: true })).toBe("layers");
    expect(repoIcon({ sub: false, remote: "/Users/me/origin.git", holder: true })).toBe("layers");
  });
  test("anything else: folder-git-2", () => {
    expect(repoIcon({ sub: false })).toBe("folder-git-2");
    expect(repoIcon({ sub: false, remote: null, holder: false })).toBe("folder-git-2");
    expect(repoIcon({ sub: false, remote: "../origin.git" })).toBe("folder-git-2");
  });
});
