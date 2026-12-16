// The store's shape. One zustand store (src/store.ts) composed from slices in src/store/*.ts, each owning its own
// actions; the state below is shared. A slice is `(set, get) => Actions`, like ypacapy's store/tabs.ts.
import type { StoreApi } from "zustand";
import type { AddItem } from "../lib/addPlan";
import type { Commit, LogEntry, Probe, Settings, Snapshot, Submodule, Workspace, WorktreeInfo } from "../types";
import type { RepoActions } from "./repos";
import type { ChangesActions } from "./changes";
import type { HistoryActions } from "./history";
import type { BranchActions } from "./branches";
import type { StashActions } from "./stashes";
import type { SubmoduleActions } from "./submodules";
import type { WorktreeActions } from "./worktrees";
import type { SettingsActions } from "./settings";
import type { AddActions } from "./add";

/** the rail's screens, per repository tab */
export type View = "changes" | "history" | "graph" | "branches" | "stashes" | "worktrees" | "submodules";

/** Settings dialog panes: the repository's three, then Everywhere's */
export type SettingsSection =
  | "remotes" | "repo-identity" | "ignore"
  | "identity" | "appearance" | "commits" | "sync" | "submodules" | "accounts" | "tools" | "data" | "updates";

/** a right-click or ⋯ menu; "-" is a separator */
export type MenuItem =
  | "-"
  | { icon: string; label: string; kbd?: string; danger?: boolean; disabled?: boolean; onSelect: () => void };
export type CtxMenu = { x: number; y: number; items: MenuItem[] };

/** A dialog asked for by name, so a menu item (native, right-click or ⋯) can open a dialog another slice's component
 *  draws. The component that owns a kind renders it while dialog.kind matches, and calls closeDialog. Kinds:
 *  changes: "stash" (arg: path or none), "discard" (arg: path or none), "commit-push"
 *  history: "edit-message" (arg: hash), "revert" (arg: hash), "reset" (arg: hash)
 *  branches: "switch-branch", "new-branch" (arg: start), "rename-branch" (arg), "delete-branch" (arg), "merge" (arg), "rebase" (arg),
 *            "new-tag" (arg: hash), "delete-tag" (arg), "delete-remote-branch" (arg), "force-push"
 *  stashes: "drop-stash" (arg: hash), "stash-branch" (arg: hash)
 *  worktrees: "add-worktree" (arg: a branch to preselect, optional), "remove-worktree" (arg: path), "lock-worktree" (arg: path)
 *  settings: "add-remote", "edit-remote" (arg: name)
 *  sync: "blocked-by-edits" (arg: a Blocked as JSON, lib/blocked.ts: a pull or merge git refused over edited files) */
export type DialogReq = { kind: string; root: string; arg?: string };

/** The Add dialog (store/add.ts). via: how the folders came (a drop, or Open folder's picker).
 *  ask: one submodule, which one to add; form: one repository (edit: a Home tile's Edit…, saved without opening);
 *  list: several, with the ones ticked, the dropped folders with no repository, and review, the index whose form shows
 *  over the list (null: the list shows) */
export type AddFlow =
  | { step: "ask"; item: AddItem; via: "drop" | "pick" }
  | { step: "form"; item: AddItem; via: "drop" | "pick"; edit?: boolean }
  | { step: "list"; items: AddItem[]; ticked: boolean[]; leftOut: string[]; review: number | null };

/** a transient message under the strip: a git error, or what an action did */
export type Notice = { id: number; tone: "error" | "ok" | "warn"; text: string; detail?: string };

/** Everything one open repository tab holds. Keyed by root in State.repos. */
export type RepoState = {
  root: string;
  name: string;
  /** the superproject's root, for a submodule opened as a repository */
  parent?: string;
  view: View;
  snap: Snapshot | null;
  log: Commit[];
  /** null until read (only read when .gitmodules exists or the Submodules view opens) */
  submodules: Submodule[] | null;
  /** null until the Worktrees view first opens; then refresh reads it again each time */
  worktrees: WorktreeInfo[] | null;
  loading: boolean;
  /** an error reading the repository itself (not a failed action) */
  error: string | null;
  changes: {
    /** the file shown in the diff */
    selected: string | null;
    /** picked lines per file, keys from lib/diff.ts lineKey */
    picks: Record<string, string[]>;
    summary: string;
    description: string;
    /** what the diff tab shows: the diff, the whole file with its changes coloured ("with"), or the plain file */
    tab: "diff" | "with" | "file";
  };
  history: { selected: string | null; file: string | null; filter: string; tab: "files" | "message" };
  /** selected: the picked commit's hash; scope: every branch, remote and tag ("all"), or only what HEAD reaches */
  graph: { selected: string | null; filter: string; scope: "all" | "head" };
  branches: { selected: string | null };
  stashes: { selected: string | null; file: string | null };
  submodulesView: { selected: string | null };
  /** selected: a worktree's path */
  /** error: why the last read of the list failed (the pane shows it while worktrees is still null) */
  worktreesView: { selected: string | null; error: string | null };
};

export type State = {
  /** settings.toml, merged over DEFAULT_SETTINGS */
  settings: Settings;
  settingsOpen: SettingsSection | null;
  workspace: Workspace;
  repos: Record<string, RepoState>;
  /** the active tab's root, or "home" */
  active: string;
  /** the folded group whose tabs show while one of them is open; not saved */
  tabPeek: string | null;
  ctx: CtxMenu | null;
  notices: Notice[];
  commandLog: LogEntry[];
  logOpen: boolean;
  dialog: DialogReq | null;
  /** a repository action is running (the strip shows it; actions queue behind it) */
  busy: string | null;
  /** the Add dialog, or null */
  addFlow: AddFlow | null;
  /** what the folders dragged over the window hold (the drop overlay), or null */
  dragOver: Probe[] | null;
};

export type Actions = RepoActions & ChangesActions & HistoryActions & BranchActions & StashActions & SubmoduleActions & WorktreeActions & SettingsActions & AddActions;
export type Store = State & Actions;
export type Set = StoreApi<Store>["setState"];
export type Get = StoreApi<Store>["getState"];
/** a slice: its actions, built from the store's set and get */
export type Slice<A> = (set: Set, get: Get) => A;

/** RepoActions (store/repos.ts) is the core every other slice may call:
 *  - act(root, label, fn): runs a write with busy set, then refresh(root); a thrown git error becomes a Notice
 *    and act resolves to undefined. Every write in every slice goes through act.
 *  - refresh(root, withSubmodules?): snapshot, log, worktrees (when read before) and the command log, together; the
 *    submodules only with withSubmodules or before their first read.
 *  - patchRepo(root, fn): an immutable update of one RepoState.
 *  - openDialog(kind, arg?) for the active tab, closeDialog()
 *  - notify(notice), openCtx(x, y, items), closeCtx(), openRepo(path, parent?), setView(root, view), openSettings(section?)
 */
export type CoreActions = Pick<RepoActions, "act" | "refresh" | "patchRepo" | "notify" | "openCtx" | "closeCtx" | "openRepo" | "setView" | "openSettings" | "openDialog" | "closeDialog">;
