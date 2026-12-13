// The look on <html> (src/lib/look.ts applyLook): data-theme, a picked scheme's tokens, the fonts and sizes, and
// compact density. bun has no DOM, so document is a stub holding just what applyLook touches: documentElement's
// dataset, data-* attributes and style.setProperty/removeProperty. It is in place before look.ts is imported.
// Outside src/ on purpose so tsc (include: ["src"]) doesn't see bun:test. Run: bun test tests/

import { beforeEach, describe, expect, test } from "bun:test";
import { findScheme, schemeTokens } from "../src/lib/themes";
import { DEFAULT_SETTINGS, type Settings } from "../src/types";

const style = new Map<string, string>();
const dataset: Record<string, string | undefined> = {};
const camel = (attr: string) => attr.slice(5).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
const root = {
  dataset,
  style: {
    setProperty: (k: string, v: string) => void style.set(k, String(v)),
    removeProperty: (k: string) => {
      const v = style.get(k) ?? "";
      style.delete(k);
      return v;
    },
    getPropertyValue: (k: string) => style.get(k) ?? "",
  },
  setAttribute: (name: string, v: string) => {
    if (name.startsWith("data-")) dataset[camel(name)] = String(v);
  },
  removeAttribute: (name: string) => {
    if (name.startsWith("data-")) delete dataset[camel(name)];
  },
  getAttribute: (name: string) => (name.startsWith("data-") ? (dataset[camel(name)] ?? null) : null),
  hasAttribute: (name: string) => name.startsWith("data-") && dataset[camel(name)] !== undefined,
  toggleAttribute: (name: string, force?: boolean) => {
    const on = force ?? dataset[camel(name)] === undefined;
    if (on) dataset[camel(name)] = "";
    else delete dataset[camel(name)];
    return on;
  },
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
};
(globalThis as unknown as { document: unknown }).document = { documentElement: root };

const { applyLook } = await import("../src/lib/look");

/** DEFAULT_SETTINGS with a change; the defaults themselves are never touched */
const tweak = (change: (s: Settings) => void) => {
  const s = structuredClone(DEFAULT_SETTINGS);
  change(s);
  return s;
};

beforeEach(() => {
  style.clear();
  for (const k of Object.keys(dataset)) delete dataset[k];
});

describe("mode", () => {
  test("auto follows the OS", () => {
    applyLook(DEFAULT_SETTINGS, false);
    expect(dataset.theme).toBe("light");
    applyLook(DEFAULT_SETTINGS, true);
    expect(dataset.theme).toBe("dark");
  });

  test("light and dark ignore the OS", () => {
    applyLook(tweak((s) => (s.theme.mode = "light")), true);
    expect(dataset.theme).toBe("light");
    applyLook(tweak((s) => (s.theme.mode = "dark")), false);
    expect(dataset.theme).toBe("dark");
  });

  test("the built-ins write no colour tokens: tokens.css has them under data-theme", () => {
    applyLook(DEFAULT_SETTINGS, true);
    expect(style.has("--color-paper")).toBe(false);
    expect(style.has("--color-ink")).toBe(false);
  });
});

describe("a picked scheme", () => {
  test("writes its tokens on <html> and data-theme from its own background", () => {
    applyLook(tweak((s) => Object.assign(s.theme, { mode: "dark", dark: "dracula" })), false);
    expect(dataset.theme).toBe("dark");
    const want = schemeTokens(findScheme("dracula")!);
    expect(style.get("--color-paper")).toBe("#282a36");
    for (const [k, v] of Object.entries(want)) if (k.startsWith("--")) expect(style.get(k)).toBe(v);
  });

  test("a dark scheme in the light slot still renders dark", () => {
    applyLook(tweak((s) => Object.assign(s.theme, { mode: "light", light: "dracula" })), false);
    expect(dataset.theme).toBe("dark");
  });

  test("going back to a built-in takes the scheme's tokens off", () => {
    applyLook(tweak((s) => Object.assign(s.theme, { mode: "light", light: "solarized-light" })), false);
    expect(style.get("--color-paper")).toBe("#fdf6e3");
    applyLook(DEFAULT_SETTINGS, false);
    expect(dataset.theme).toBe("light");
    expect(style.has("--color-paper")).toBe(false);
    expect(style.has("--color-ink")).toBe(false);
  });

  test("a peeked scheme shows instead of the saved one", () => {
    applyLook(DEFAULT_SETTINGS, false, { scheme: "solarized-dark" });
    expect(dataset.theme).toBe("dark");
    expect(style.get("--color-paper")).toBe("#002b36");
    applyLook(DEFAULT_SETTINGS, false);
    expect(dataset.theme).toBe("light");
    expect(style.has("--color-paper")).toBe(false);
  });
});

describe("fonts", () => {
  test("a family is quoted, with a fallback after it", () => {
    applyLook(tweak((s) => Object.assign(s.fonts, { ui: "Inter", code: "JetBrains Mono" })), false);
    const ui = style.get("--font-ui") ?? "";
    expect(ui.startsWith('"Inter",')).toBe(true);
    expect(ui.slice('"Inter",'.length).trim().length).toBeGreaterThan(0);
    const mono = style.get("--font-mono") ?? "";
    expect(mono.startsWith('"JetBrains Mono",')).toBe(true);
    expect(mono.slice('"JetBrains Mono",'.length).trim().length).toBeGreaterThan(0);
  });

  test("the system face again drops the family", () => {
    applyLook(tweak((s) => (s.fonts.ui = "Inter")), false);
    applyLook(DEFAULT_SETTINGS, false);
    expect(style.get("--font-ui") ?? "").not.toContain("Inter");
  });

  test("sizes in px", () => {
    applyLook(tweak((s) => Object.assign(s.fonts, { uiSize: 16, codeSize: 12 })), false);
    expect(style.get("--font-size-ui")).toBe("16px");
    expect(style.get("--font-size-code")).toBe("12px");
  });

  test("a peeked font shows instead of the saved one", () => {
    const s = tweak((x) => (x.fonts.ui = "Inter"));
    applyLook(s, false, { fonts: { ui: "Georgia" } });
    expect((style.get("--font-ui") ?? "").startsWith('"Georgia",')).toBe(true);
    applyLook(s, false);
    expect((style.get("--font-ui") ?? "").startsWith('"Inter",')).toBe(true);
  });
});

describe("density", () => {
  test("compact sets data-density, and turning it off clears it", () => {
    applyLook(tweak((s) => (s.compact = true)), false);
    expect(dataset.density).toBe("compact");
    applyLook(DEFAULT_SETTINGS, false);
    expect(dataset.density).not.toBe("compact");
  });
});
