// Tab groups (src/lib/tabGroups.ts): a submodule tab sits right after its superproject in the strip, the two drawn as
// one group. groupTabs reads the units, normalizeTabs puts the flat list in that order, moveTabs drags a unit within
// its scope (the strip for a top-level unit, its group for a submodule) and refuses any other move.
// Outside src/ on purpose so tsc (include: ["src"]) doesn't see bun:test. Run: bun test tests/

import { describe, expect, test } from "bun:test";
import {
  collapsedHeads,
  focusGroups,
  groupHeadOf,
  groupTabs,
  moveTabs,
  normalizeTabs,
  pruneFolded,
  type TabEntry,
} from "../src/lib/tabGroups";

const tab = (root: string, parent?: string): TabEntry =>
  parent ? { root, name: root.split("/").pop() as string, parent } : { root, name: root.split("/").pop() as string };
const roots = (tabs: TabEntry[]) => tabs.map((t) => t.root);

const API = tab("/w/api");
const PLATFORM = tab("/w/platform");
const MAILER = tab("/w/platform/mailer", "/w/platform");
const SEARCH = tab("/w/platform/search", "/w/platform");
const VENDOR = tab("/w/platform/mailer/vendor", "/w/platform/mailer");
const WEB = tab("/w/web");

describe("groupTabs", () => {
  test("plain tabs, a superproject with no open submodule among them, are lone tabs in order", () => {
    expect(groupTabs([API, PLATFORM, WEB])).toStrictEqual([
      { kind: "tab", tab: API },
      { kind: "tab", tab: PLATFORM },
      { kind: "tab", tab: WEB },
    ]);
    expect(groupTabs([])).toStrictEqual([]);
  });

  test("open submodules join their superproject's group, in strip order", () => {
    expect(groupTabs([API, PLATFORM, MAILER, SEARCH, WEB])).toStrictEqual([
      { kind: "tab", tab: API },
      { kind: "group", head: PLATFORM, subs: [MAILER, SEARCH] },
      { kind: "tab", tab: WEB },
    ]);
  });

  test("a submodule whose superproject is not open is a lone tab", () => {
    expect(groupTabs([API, MAILER])).toStrictEqual([
      { kind: "tab", tab: API },
      { kind: "tab", tab: MAILER },
    ]);
  });

  test("a submodule listed before its superproject joins the group at the head's position", () => {
    expect(groupTabs([SEARCH, API, PLATFORM, WEB])).toStrictEqual([
      { kind: "tab", tab: API },
      { kind: "group", head: PLATFORM, subs: [SEARCH] },
      { kind: "tab", tab: WEB },
    ]);
  });

  test("a nested submodule joins the topmost open ancestor's group, members in strip order", () => {
    expect(groupTabs([PLATFORM, VENDOR, MAILER])).toStrictEqual([{ kind: "group", head: PLATFORM, subs: [VENDOR, MAILER] }]);
    // the superproject closed: the mailer heads its own group
    expect(groupTabs([MAILER, API, VENDOR])).toStrictEqual([
      { kind: "group", head: MAILER, subs: [VENDOR] },
      { kind: "tab", tab: API },
    ]);
  });
});

describe("normalizeTabs", () => {
  test("puts every group's subs right after its head, all else in place", () => {
    expect(roots(normalizeTabs([SEARCH, API, PLATFORM, WEB, MAILER]))).toStrictEqual([
      "/w/api",
      "/w/platform",
      "/w/platform/search",
      "/w/platform/mailer",
      "/w/web",
    ]);
    expect(roots(normalizeTabs([VENDOR, PLATFORM, API, MAILER]))).toStrictEqual([
      "/w/platform",
      "/w/platform/mailer/vendor",
      "/w/platform/mailer",
      "/w/api",
    ]);
  });

  test("is idempotent and returns the same array when nothing changes", () => {
    const once = normalizeTabs([SEARCH, API, PLATFORM, MAILER]);
    expect(normalizeTabs(once)).toBe(once);
    const plain = [API, PLATFORM, WEB];
    expect(normalizeTabs(plain)).toBe(plain);
    const lone = [MAILER, API];
    expect(normalizeTabs(lone)).toBe(lone);
  });
});

describe("moveTabs", () => {
  // units: api | platform [mailer, search] | web
  const STRIP = [API, PLATFORM, MAILER, SEARCH, WEB];
  const move = (root: string, before: string | null) => roots(moveTabs(STRIP, root, before));

  test("a lone tab moves before a group head, or to the end of the strip", () => {
    expect(move("/w/web", "/w/platform")).toStrictEqual(["/w/api", "/w/web", "/w/platform", "/w/platform/mailer", "/w/platform/search"]);
    expect(move("/w/api", null)).toStrictEqual(["/w/platform", "/w/platform/mailer", "/w/platform/search", "/w/web", "/w/api"]);
  });

  test("a group head takes its whole group along", () => {
    expect(move("/w/platform", "/w/api")).toStrictEqual(["/w/platform", "/w/platform/mailer", "/w/platform/search", "/w/api", "/w/web"]);
    expect(move("/w/platform", null)).toStrictEqual(["/w/api", "/w/web", "/w/platform", "/w/platform/mailer", "/w/platform/search"]);
  });

  test("a submodule reorders within its group, null meaning the end of the group", () => {
    expect(move("/w/platform/search", "/w/platform/mailer")).toStrictEqual(["/w/api", "/w/platform", "/w/platform/search", "/w/platform/mailer", "/w/web"]);
    expect(move("/w/platform/mailer", null)).toStrictEqual(["/w/api", "/w/platform", "/w/platform/search", "/w/platform/mailer", "/w/web"]);
  });

  test("the input is normalized first and never mutated", () => {
    const loose = [SEARCH, API, PLATFORM, WEB];
    expect(roots(moveTabs(loose, "/w/web", "/w/api"))).toStrictEqual(["/w/web", "/w/api", "/w/platform", "/w/platform/search"]);
    expect(roots(loose)).toStrictEqual(["/w/platform/search", "/w/api", "/w/platform", "/w/web"]);
  });

  test("a broken rule returns the input array itself", () => {
    expect(moveTabs(STRIP, "/w/platform/mailer", "/w/web")).toBe(STRIP); // sub before a tab outside its group
    expect(moveTabs(STRIP, "/w/platform/search", "/w/platform")).toBe(STRIP); // sub before its own head
    expect(moveTabs(STRIP, "/w/api", "/w/platform/search")).toBe(STRIP); // top-level before a grouped sub
    expect(moveTabs(STRIP, "/w/nope", null)).toBe(STRIP); // unknown root
    expect(moveTabs(STRIP, "/w/api", "/w/api")).toBe(STRIP); // before === root
  });
});

// Folding: a group head can be folded by hand. Focusing a tab of one group folds every other group (when there are two
// or more); focusing a folded group peeks it open until focus leaves the group.
const fold = (t: TabEntry): TabEntry => ({ ...t, folded: true });
const UI = tab("/w/web/ui", "/w/web");
const folded = (tabs: TabEntry[]) => tabs.filter((t) => t.folded).map((t) => t.root);

describe("groupHeadOf", () => {
  const STRIP = [API, PLATFORM, MAILER, SEARCH, VENDOR, WEB];

  test("a head is its own, a sub (nested too) gives its group's head", () => {
    expect(groupHeadOf(STRIP, "/w/platform")).toBe("/w/platform");
    expect(groupHeadOf(STRIP, "/w/platform/search")).toBe("/w/platform");
    expect(groupHeadOf(STRIP, "/w/platform/mailer/vendor")).toBe("/w/platform");
    // the superproject closed: the mailer heads the group
    expect(groupHeadOf([MAILER, VENDOR], "/w/platform/mailer/vendor")).toBe("/w/platform/mailer");
  });

  test("a lone tab or an unknown root is in no group", () => {
    expect(groupHeadOf(STRIP, "/w/api")).toBeNull();
    expect(groupHeadOf([API, PLATFORM, WEB], "/w/platform")).toBeNull(); // superproject with no open submodule
    expect(groupHeadOf([API, MAILER], "/w/platform/mailer")).toBeNull(); // submodule whose parent is closed
    expect(groupHeadOf(STRIP, "/w/nope")).toBeNull();
  });
});

describe("collapsedHeads", () => {
  test("folded heads of real groups only, minus the one peeked", () => {
    // api: folded but no group; mailer: folded but a sub
    const tabs = [fold(API), fold(PLATFORM), fold(MAILER), fold(WEB), UI];
    expect(collapsedHeads(tabs, null)).toStrictEqual(new Set(["/w/platform", "/w/web"]));
    expect(collapsedHeads(tabs, "/w/web")).toStrictEqual(new Set(["/w/platform"]));
    expect(collapsedHeads([API, PLATFORM, MAILER], null)).toStrictEqual(new Set());
    expect(collapsedHeads([fold(PLATFORM), API], null)).toStrictEqual(new Set()); // its subs all closed
  });
});

describe("focusGroups", () => {
  describe("one group", () => {
    const OPEN = [API, PLATFORM, MAILER, WEB];
    const FOLDED = [API, fold(PLATFORM), MAILER, WEB];

    test("never folded: entering or leaving changes no flag and never peeks", () => {
      expect(focusGroups(OPEN, "/w/api", "/w/platform/mailer", null)).toStrictEqual({ tabs: OPEN, peek: null });
      const left = focusGroups(OPEN, "/w/platform/mailer", "/w/web", null);
      expect(left.tabs).toBe(OPEN);
      expect(left.peek).toBeNull();
    });

    test("folded by hand: entering peeks it, leaving ends the peek and it stays folded", () => {
      const entered = focusGroups(FOLDED, "/w/api", "/w/platform/mailer", null);
      expect(entered.tabs).toBe(FOLDED);
      expect(entered.peek).toBe("/w/platform");
      const left = focusGroups(FOLDED, "/w/platform/mailer", "/w/web", "/w/platform");
      expect(left.tabs).toBe(FOLDED);
      expect(left.peek).toBeNull();
      expect(folded(left.tabs)).toStrictEqual(["/w/platform"]);
      expect(focusGroups(FOLDED, "/w/platform", "home", "/w/platform")).toStrictEqual({ tabs: FOLDED, peek: null });
    });
  });

  describe("two groups", () => {
    // platform [mailer] | web [ui]
    const TWO = [API, PLATFORM, MAILER, WEB, UI];

    test("entering group B folds A, immutably", () => {
      const r = focusGroups(TWO, "/w/api", "/w/web/ui", null);
      expect(r.tabs).not.toBe(TWO);
      expect(folded(r.tabs)).toStrictEqual(["/w/platform"]);
      expect(r.peek).toBeNull(); // web is not folded
      expect(r.tabs[0]).toBe(API); // untouched entries kept
      expect(r.tabs[3]).toBe(WEB);
      expect(TWO[1]).toBe(PLATFORM);
      expect(PLATFORM.folded).toBeUndefined();
    });

    test("entering a folded B folds A and peeks B", () => {
      const tabs = [API, PLATFORM, MAILER, fold(WEB), UI];
      const r = focusGroups(tabs, "/w/platform/mailer", "/w/web/ui", null);
      expect(folded(r.tabs)).toStrictEqual(["/w/platform", "/w/web"]);
      expect(r.peek).toBe("/w/web");
    });

    test("the same array when A is already folded", () => {
      const tabs = [API, fold(PLATFORM), MAILER, WEB, UI];
      expect(focusGroups(tabs, "/w/api", "/w/web", null)).toStrictEqual({ tabs, peek: null });
      expect(focusGroups(tabs, "/w/api", "/w/web", null).tabs).toBe(tabs);
    });

    test("going outside every group changes no flag and ends the peek", () => {
      const r = focusGroups(TWO, "/w/web/ui", "/w/api", null);
      expect(r.tabs).toBe(TWO);
      expect(r.peek).toBeNull();
      const tabs = [API, fold(PLATFORM), MAILER, WEB, UI];
      const home = focusGroups(tabs, "/w/platform/mailer", "home", "/w/platform");
      expect(home.tabs).toBe(tabs);
      expect(home.peek).toBeNull();
    });
  });
});

describe("pruneFolded", () => {
  test("only a tab that heads a group keeps folded", () => {
    const tabs = [fold(API), fold(PLATFORM), fold(MAILER), SEARCH, fold(WEB)];
    expect(pruneFolded(tabs)).toStrictEqual([API, fold(PLATFORM), MAILER, SEARCH, WEB]);
    expect(pruneFolded([fold(PLATFORM), API])).toStrictEqual([PLATFORM, API]); // its subs all closed
    expect(tabs[0].folded).toBe(true); // input not mutated
  });

  test("the same array when nothing changes", () => {
    const tabs = [API, fold(PLATFORM), MAILER];
    expect(pruneFolded(tabs)).toBe(tabs);
    const nested = [fold(MAILER), VENDOR]; // the mailer heads its own group
    expect(pruneFolded(nested)).toBe(nested);
    const plain = [API, WEB];
    expect(pruneFolded(plain)).toBe(plain);
  });
});
