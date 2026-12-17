import { create } from "zustand";
import type { IconName } from "../components/Icon";

/** the groups, as the native menu groups its items */
export type ActionGroup = "Sync" | "Branch" | "Commit" | "View" | "App";

/** One row of the Actions box (⌘⇧P). id is a native menu id, so running a row does what its menu item does (runMenu).
 *  keys: the Mac glyphs, shown through keyLabel. repo: it needs a repository, so Home leaves it out. */
export type Action = { id: string; group: ActionGroup; icon: IconName; name: string; keys?: string; repo: boolean };

/** Every action, in the menu's order. On Home only the ones that work without a repository are left; the sidebar row
 *  names what it will do, so it reads Show or Hide as the sidebar is now. The nyct command lists Install and Uninstall
 *  both, as VS Code does for code: each says so when there is nothing for it to do. */
export function actionList(opts: { home: boolean; sidebarHidden: boolean }): Action[] {
  const all: Action[] = [
    { id: "pull", group: "Sync", icon: "arrow-down", name: "Pull", keys: "⌘⌥↓", repo: true },
    { id: "push", group: "Sync", icon: "arrow-up", name: "Push", keys: "⌘⌥↑", repo: true },
    { id: "fetch", group: "Sync", icon: "cloud-download", name: "Fetch from origin", keys: "⌘⇧F", repo: true },
    { id: "tags", group: "Sync", icon: "tag", name: "Push tags", repo: true },
    { id: "branch", group: "Branch", icon: "git-branch", name: "Switch branch…", keys: "⌘B", repo: true },
    { id: "new-branch", group: "Branch", icon: "git-branch-plus", name: "New branch…", keys: "⌘⇧N", repo: true },
    { id: "merge", group: "Branch", icon: "git-merge", name: "Merge into current branch…", keys: "⌘⇧M", repo: true },
    { id: "rebase", group: "Branch", icon: "git-compare", name: "Rebase current branch onto…", repo: true },
    { id: "delete-branch", group: "Branch", icon: "trash-2", name: "Delete branch…", repo: true },
    { id: "commit", group: "Commit", icon: "check", name: "Commit", keys: "⌘↵", repo: true },
    { id: "undo-commit", group: "Commit", icon: "undo-2", name: "Undo last commit", repo: true },
    { id: "stash", group: "Commit", icon: "archive", name: "Stash all changes…", repo: true },
    { id: "changes", group: "View", icon: "file-diff", name: "Changes", keys: "⌘1", repo: true },
    { id: "history", group: "View", icon: "history", name: "History", keys: "⌘2", repo: true },
    { id: "graph", group: "View", icon: "git-commit-horizontal", name: "Graph", keys: "⌘4", repo: true },
    { id: "branches", group: "View", icon: "git-branch", name: "Branches", keys: "⌘3", repo: true },
    { id: "log", group: "View", icon: "square-terminal", name: "Command log", keys: "⌘J", repo: true },
    { id: "filter", group: "View", icon: "search", name: "Find in history", keys: "⌘F", repo: true },
    opts.sidebarHidden
      ? { id: "sidebar", group: "View", icon: "panel-left-open", name: "Show sidebar", keys: "⌘\\", repo: true }
      : { id: "sidebar", group: "View", icon: "panel-left-close", name: "Hide sidebar", keys: "⌘\\", repo: true },
    { id: "open", group: "App", icon: "folder-open", name: "Open repository…", keys: "⌘O", repo: false },
    // Home has nothing to refresh, so Refresh counts as a repository's action
    { id: "refresh", group: "App", icon: "refresh-cw", name: "Refresh", keys: "⌘R", repo: true },
    { id: "settings", group: "App", icon: "settings", name: "Settings", keys: "⌘,", repo: false },
    // off until run, as VS Code's Shell Command: Install 'code' command in PATH
    { id: "cli-install", group: "App", icon: "square-terminal", name: "Install nyct command in PATH", repo: false },
    { id: "cli-remove", group: "App", icon: "square-terminal", name: "Uninstall nyct command from PATH", repo: false },
  ];
  return opts.home ? all.filter((a) => !a.repo) : all;
}

/** the actions whose name holds what was typed, anywhere, case ignored; the order stays the menu's */
export function matchActions(list: Action[], q: string): Action[] {
  const t = q.trim().toLowerCase();
  return t ? list.filter((a) => a.name.toLowerCase().includes(t)) : list;
}

/** whether the Actions box is open; its own store so ⌘⇧P can toggle it from any tab, Home too */
export const useActions = create<{ open: boolean; show: () => void; hide: () => void; toggle: () => void }>()((set, get) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
  toggle: () => set({ open: !get().open }),
}));
