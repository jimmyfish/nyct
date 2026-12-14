import { create } from "zustand";
import { DEFAULT_SETTINGS } from "./types";
import type { State, Store } from "./store/types";
import { repoActions } from "./store/repos";
import { changesActions } from "./store/changes";
import { historyActions } from "./store/history";
import { branchActions } from "./store/branches";
import { stashActions } from "./store/stashes";
import { submoduleActions } from "./store/submodules";
import { worktreeActions } from "./store/worktrees";
import { settingsActions } from "./store/settings";
import { addActions } from "./store/add";

export type { AddFlow, CtxMenu, DialogReq, MenuItem, Notice, RepoState, SettingsSection, View } from "./store/types";

const initial: State = {
  settings: DEFAULT_SETTINGS,
  settingsOpen: null,
  workspace: { recent: [], tabs: [], active: "home" },
  repos: {},
  active: "home",
  tabPeek: null,
  ctx: null,
  dialog: null,
  notices: [],
  commandLog: [],
  logOpen: false,
  busy: null,
  addFlow: null,
  dragOver: null,
};

/** One store, composed from the slices in store/. Each slice owns its actions; see store/types.ts. */
export const useStore = create<Store>()((set, get) => ({
  ...initial,
  ...repoActions(set, get),
  ...changesActions(set, get),
  ...historyActions(set, get),
  ...branchActions(set, get),
  ...stashActions(set, get),
  ...submoduleActions(set, get),
  ...worktreeActions(set, get),
  ...settingsActions(set, get),
  ...addActions(set, get),
}));

/** the active repository tab's state, or null on Home */
export const useRepo = () => useStore((s) => (s.active === "home" ? null : s.repos[s.active] ?? null));
