// Colour schemes (src/lib/themes.ts): the 38 Ghostty schemes, nyct's two built-ins, and the tokens a scheme writes.
// The token names are checked against src/tokens.css itself, so a scheme can't set a token the CSS never reads, and
// it covers everything the built-in dark theme overrides. Text contrast is measured, not trusted.
// Outside src/ on purpose so tsc (include: ["src"]) doesn't see bun:test. Run: bun test tests/

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BUILTIN, DEFAULT_SCHEME, findScheme, isDark, SCHEMES, schemeSwatch, schemeTokens } from "../src/lib/themes";

const css = readFileSync(join(import.meta.dir, "../src/tokens.css"), "utf8");
const names = (text: string) => new Set([...text.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
/** every custom property tokens.css declares, in any block */
const DECLARED = names(css);
/** what the built-in dark theme overrides: the colours a theme has to supply */
const DARK_BLOCK = (() => {
  const at = css.indexOf(':root[data-theme="dark"]');
  return names(css.slice(css.indexOf("{", at), css.indexOf("}", at)));
})();

const lum = (h: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(h.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const x = lum(a);
  const y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
const HEX = /^#[0-9a-f]{6}$/i;

describe("the scheme list", () => {
  test("38 schemes, each id once", () => {
    expect(SCHEMES).toHaveLength(38);
    expect(new Set(SCHEMES.map((s) => s.id)).size).toBe(38);
  });

  test("six Everforest variants: Light and Dark, each Hard, Medium and Soft", () => {
    const ever = SCHEMES.filter((s) => s.family === "Everforest").map((s) => s.id);
    expect(ever.sort()).toEqual([
      "everforest-dark-hard", "everforest-dark-medium", "everforest-dark-soft",
      "everforest-light-hard", "everforest-light-medium", "everforest-light-soft",
    ]);
  });

  test("findScheme by id; built-ins and unknown ids are not schemes", () => {
    expect(findScheme("dracula")?.name).toBe("Dracula");
    expect(findScheme("nyct-light")).toBeUndefined();
    expect(findScheme("no-such-scheme")).toBeUndefined();
  });
});

describe("built-ins", () => {
  test("nyct-light and nyct-dark, the defaults for the two slots", () => {
    expect(Object.keys(BUILTIN).sort()).toEqual(["nyct-dark", "nyct-light"]);
    expect(BUILTIN["nyct-light"].dark).toBe(false);
    expect(BUILTIN["nyct-dark"].dark).toBe(true);
    expect(DEFAULT_SCHEME).toEqual({ light: "nyct-light", dark: "nyct-dark" });
  });
});

describe("isDark", () => {
  test("follows the background, whatever the name says", () => {
    for (const id of ["everforest-dark-hard", "everforest-dark-medium", "everforest-dark-soft", "dracula", "solarized-dark", "monokai-pro"]) {
      expect(isDark(findScheme(id)!)).toBe(true);
    }
    for (const id of ["everforest-light-hard", "everforest-light-medium", "everforest-light-soft", "solarized-light", "ayu-light", "xcode-light"]) {
      expect(isDark(findScheme(id)!)).toBe(false);
    }
  });
});

describe("schemeTokens", () => {
  test("tokens.css has the dark-theme block this test reads", () => {
    expect(DARK_BLOCK.has("--color-paper")).toBe(true);
    expect(DARK_BLOCK.has("--color-ink")).toBe(true);
  });

  for (const s of SCHEMES) {
    test(`${s.id}: only names tokens.css declares, and every one the dark theme overrides`, () => {
      const t = schemeTokens(s);
      const custom = Object.keys(t).filter((k) => k.startsWith("--"));
      expect(custom.filter((k) => !DECLARED.has(k))).toEqual([]);
      expect([...DARK_BLOCK].filter((k) => !(k in t))).toEqual([]);
      expect(t["color-scheme"]).toBe(isDark(s) ? "dark" : "light");
    });

    test(`${s.id}: ink and muted text read at 4.5:1 on the paper`, () => {
      const t = schemeTokens(s);
      const paper = t["--color-paper"];
      expect(paper).toBe(s.g.bg);
      for (const k of ["--color-ink", "--color-ink-2", "--color-muted"]) {
        expect(t[k]).toMatch(HEX);
        expect(contrast(t[k], paper)).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});

describe("schemeSwatch", () => {
  test("five colours for every scheme and built-in, the background first", () => {
    for (const s of SCHEMES) {
      const sw = schemeSwatch(s.id);
      expect(sw).toHaveLength(5);
      expect(sw[0]).toBe(s.g.bg);
    }
    expect(schemeSwatch("nyct-light")).toHaveLength(5);
    expect(schemeSwatch("nyct-dark")).toHaveLength(5);
    expect(schemeSwatch("nyct-dark")[0]).toBe("#161b25");
  });

  test("an unknown id falls back to a full swatch", () => {
    expect(schemeSwatch("no-such-scheme")).toHaveLength(5);
  });
});
