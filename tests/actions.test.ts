// The command palette's actions (src/lib/actions.ts): the full list, in order and grouped, its Mac key glyphs, the
// Home list (only actions that need no repository), the sidebar entry's name, the palette's search, and the store that
// opens and closes the palette. Every id must be one the app menu's runMenu handles; that set is written out here
// rather than imported, because menu.ts pulls in Tauri.
// Outside src/ on purpose so tsc (include: ["src"]) doesn't see bun:test. Run: bun test tests/

import { beforeEach, describe, expect, test } from "bun:test";
import { actionList, matchActions, useActions } from "../src/lib/actions";

const ids = (list: { id: string }[]) => list.map((a) => a.id);
const FULL = actionList({ home: false, sidebarHidden: false });
const byId = (id: string) => FULL.find((a) => a.id === id);

const ORDER = [
  "pull", "push", "fetch", "tags",
  "branch", "new-branch", "merge", "rebase", "delete-branch",
  "commit", "undo-commit", "stash",
  "changes", "history", "graph", "branches", "log", "filter", "sidebar",
  "open", "refresh", "settings", "cli-install", "cli-remove",
];

/** the ids runMenu (src/lib/menu.ts) handles */
const RUN_MENU = new Set(ORDER);

describe("actionList", () => {
  test("the full list, in order", () => {
    expect(ids(FULL)).toEqual(ORDER);
  });

  test("ids are unique", () => {
    expect(new Set(ids(FULL)).size).toBe(FULL.length);
  });

  test("every id is one runMenu handles", () => {
    for (const a of FULL) expect(RUN_MENU.has(a.id)).toBe(true);
    for (const a of actionList({ home: true, sidebarHidden: true })) expect(RUN_MENU.has(a.id)).toBe(true);
  });

  test("groups run in order and each appears in one contiguous run", () => {
    const runs: string[] = [];
    for (const a of FULL) if (runs[runs.length - 1] !== a.group) runs.push(a.group);
    expect(runs).toEqual(["Sync", "Branch", "Commit", "View", "App"]);
  });

  test("each action sits in its group", () => {
    const groupOf = (g: string) => ids(FULL.filter((a) => a.group === g));
    expect(groupOf("Sync")).toEqual(["pull", "push", "fetch", "tags"]);
    expect(groupOf("Branch")).toEqual(["branch", "new-branch", "merge", "rebase", "delete-branch"]);
    expect(groupOf("Commit")).toEqual(["commit", "undo-commit", "stash"]);
    expect(groupOf("View")).toEqual(["changes", "history", "graph", "branches", "log", "filter", "sidebar"]);
    expect(groupOf("App")).toEqual(["open", "refresh", "settings", "cli-install", "cli-remove"]);
  });

  test("names", () => {
    expect(FULL.map((a) => a.name)).toEqual([
      "Pull", "Push", "Fetch from origin", "Push tags",
      "Switch branch…", "New branch…", "Merge into current branch…", "Rebase current branch onto…", "Delete branch…",
      "Commit", "Undo last commit", "Stash all changes…",
      "Changes", "History", "Graph", "Branches", "Command log", "Find in history", "Hide sidebar",
      "Open repository…", "Refresh", "Settings", "Install nyct command in PATH", "Uninstall nyct command from PATH",
    ]);
  });

  test("key glyphs, and actions without a shortcut carry none", () => {
    const keys = Object.fromEntries(FULL.map((a) => [a.id, a.keys]));
    expect(keys).toEqual({
      pull: "⌘⌥↓", push: "⌘⌥↑", fetch: "⌘⇧F", tags: undefined,
      branch: "⌘B", "new-branch": "⌘⇧N", merge: "⌘⇧M", rebase: undefined, "delete-branch": undefined,
      commit: "⌘↵", "undo-commit": undefined, stash: undefined,
      changes: "⌘1", history: "⌘2", graph: "⌘4", branches: "⌘3", log: "⌘J", filter: "⌘F", sidebar: "⌘\\",
      open: "⌘O", refresh: "⌘R", settings: "⌘,", "cli-install": undefined, "cli-remove": undefined,
    });
  });

  test("Pull and Push use ⌘⌥↓ and ⌘⌥↑; nothing uses ⌘⇧P or ⌘⇧L", () => {
    expect(byId("pull")?.keys).toBe("⌘⌥↓");
    expect(byId("push")?.keys).toBe("⌘⌥↑");
    for (const a of FULL) {
      expect(a.keys).not.toBe("⌘⇧P");
      expect(a.keys).not.toBe("⌘⇧L");
    }
  });

  test("only Open repository, Settings and the PATH command need no repository", () => {
    expect(ids(FULL.filter((a) => !a.repo))).toEqual(["open", "settings", "cli-install", "cli-remove"]);
    expect(byId("refresh")?.repo).toBe(true);
  });

  test("on Home the list is only Open repository, Settings and the PATH command", () => {
    expect(ids(actionList({ home: true, sidebarHidden: false }))).toEqual(["open", "settings", "cli-install", "cli-remove"]);
    expect(ids(actionList({ home: true, sidebarHidden: true }))).toEqual(["open", "settings", "cli-install", "cli-remove"]);
  });

  test("the sidebar entry's name follows whether the sidebar is hidden", () => {
    const shown = actionList({ home: false, sidebarHidden: false }).find((a) => a.id === "sidebar");
    const hidden = actionList({ home: false, sidebarHidden: true }).find((a) => a.id === "sidebar");
    expect(shown?.name).toBe("Hide sidebar");
    expect(hidden?.name).toBe("Show sidebar");
    expect(hidden?.keys).toBe("⌘\\");
  });
});

describe("matchActions", () => {
  test("a substring of the name, in list order", () => {
    expect(ids(matchActions(FULL, "pu"))).toEqual(["pull", "push", "tags"]);
  });

  test("case ignored", () => {
    expect(ids(matchActions(FULL, "PU"))).toEqual(["pull", "push", "tags"]);
    expect(ids(matchActions(FULL, "SeTtInGs"))).toEqual(["settings"]);
  });

  test("the query is trimmed", () => {
    expect(ids(matchActions(FULL, "  pu \t"))).toEqual(["pull", "push", "tags"]);
  });

  test("a blank or whitespace query keeps the whole list, in order", () => {
    expect(matchActions(FULL, "")).toEqual(FULL);
    expect(matchActions(FULL, "   ")).toEqual(FULL);
    expect(matchActions(FULL, "\t \n")).toEqual(FULL);
  });

  test("no match gives an empty list", () => {
    expect(matchActions(FULL, "zzz")).toEqual([]);
  });

  test("matches anywhere in the name, mid-word included", () => {
    expect(ids(matchActions(FULL, "branch"))).toEqual([
      "branch", "new-branch", "merge", "rebase", "delete-branch", "branches",
    ]);
    expect(ids(matchActions(FULL, "itch"))).toEqual(["branch"]);
    expect(ids(matchActions(FULL, "istor"))).toEqual(["history", "filter"]);
  });

  test("searches only the list it is given", () => {
    const home = actionList({ home: true, sidebarHidden: false });
    expect(matchActions(home, "pu")).toEqual([]);
    expect(ids(matchActions(home, "o"))).toEqual(["open", "cli-install", "cli-remove"]);
  });
});

describe("the nyct command in PATH", () => {
  const INSTALL = { id: "cli-install", group: "App", icon: "square-terminal", name: "Install nyct command in PATH", repo: false };
  const REMOVE = { id: "cli-remove", group: "App", icon: "square-terminal", name: "Uninstall nyct command from PATH", repo: false };
  const cliRows = (list: { id: string }[]) => list.filter((a) => a.id.startsWith("cli-"));

  test("Install and Uninstall are both listed, as VS Code lists them", () => {
    expect(cliRows(FULL)).toEqual([INSTALL, REMOVE]);
  });

  test("they come last in the App group, right after Settings, on Home too", () => {
    expect(ids(FULL.filter((a) => a.group === "App"))).toEqual(["open", "refresh", "settings", "cli-install", "cli-remove"]);
    expect(ids(actionList({ home: true, sidebarHidden: false }))).toEqual(["open", "settings", "cli-install", "cli-remove"]);
  });

  test("searching path finds only the two, case ignored", () => {
    expect(ids(matchActions(FULL, "path"))).toEqual(["cli-install", "cli-remove"]);
    expect(ids(matchActions(actionList({ home: true, sidebarHidden: false }), "PATH"))).toEqual(["cli-install", "cli-remove"]);
  });

  test("uninstall finds only Uninstall", () => {
    expect(ids(matchActions(FULL, "uninstall"))).toEqual(["cli-remove"]);
  });
});
