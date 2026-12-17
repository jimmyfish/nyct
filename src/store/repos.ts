// The repository tabs and the shell: open, close, switch and order tabs, read a repository (refresh), run a write
// (act), the notices, the right-click menu, the dialog asked for by name, Settings, the command log, push, pull and
// fetch, and repositories.toml (Home's list and the open tabs). These are the core actions every slice may call.
import { open as pickFolder } from "@tauri-apps/plugin-dialog";
import { api, errText } from "../lib/api";
import { pruneFolds, readFolds, setFold, type FoldTree } from "../lib/folds";
import { blockedFiles, type Blocked } from "../lib/blocked";
import { basename } from "../lib/platform";
import { focusGroups, groupHeadOf, moveTabs, normalizeTabs, pruneFolded } from "../lib/tabGroups";
import type { Probe, Workspace } from "../types";
import { pickWorktree } from "./worktrees";
import type { MenuItem, Notice, RepoState, SettingsSection, Slice, View } from "./types";

export type RepoActions = {
  /** repositories.toml: Home's list, then the tabs that were open, each opened again; the active one comes back */
  loadWorkspace: () => Promise<void>;
  /** the folder picker, then the Add dialog for what it picked (startAdd, via "pick") */
  openFolder: () => Promise<void>;
  /** opens a repository in a tab (or brings its tab forward); parent is the superproject's root for a submodule */
  openRepo: (path: string, parent?: string) => Promise<void>;
  /** opens the repository a path lies in (the nyct command, `nyct .`): a submodule with its superproject, as a Home
   *  click does; a path in no repository says so and shows Home */
  openPath: (path: string) => Promise<void>;
  closeTab: (root: string) => void;
  /** every repository tab but this one */
  closeOthers: (root: string) => void;
  /** a root, or "home" */
  activate: (root: string) => void;
  /** moves a tab before the tab `before`, or to the end of its scope when null; a superproject takes its group along
   *  and a submodule stays inside its group (the rules of moveTabs in lib/tabGroups) */
  moveTab: (root: string, before: string | null) => void;
  /** collapses (folded true) or expands a group by hand, by its head's root. A hand collapse is sticky: it stays
   *  folded in repositories.toml until expanded by hand; either way any peek of the group ends. Collapsing while one
   *  of the group's submodules is active makes the head the active tab */
  foldGroup: (head: string, folded: boolean) => void;
  setView: (root: string, view: View) => void;
  /** snapshot, log, worktrees (once read) and the command log, together; the submodules too only with
   *  withSubmodules (opening the tab, View > Refresh), since their list rarely changes */
  refresh: (root: string, withSubmodules?: boolean) => Promise<void>;
  /** a write: queued behind any other, busy set while it runs, then refresh(root). A thrown git error becomes a
   *  Notice and act resolves to undefined */
  act: <T>(root: string, label: string, fn: () => Promise<T>) => Promise<T | undefined>;
  /** an immutable update of one RepoState; fn returns the fields that change (or the whole state) */
  patchRepo: (root: string, fn: (r: RepoState) => Partial<RepoState>) => void;
  notify: (n: Omit<Notice, "id">) => void;
  dismissNotice: (id: number) => void;
  openCtx: (x: number, y: number, items: MenuItem[]) => void;
  closeCtx: () => void;
  /** a dialog by name, for the active tab */
  openDialog: (kind: string, arg?: string) => void;
  closeDialog: () => void;
  /** Settings at a section; without one, the repository's first pane on a repository tab, Identity on Home */
  openSettings: (section?: SettingsSection) => void;
  closeSettings: () => void;
  /** the command log drawer; without an argument it toggles */
  toggleLog: (open?: boolean) => void;
  refreshLog: () => Promise<void>;
  /** empties the command log: repo's entries, or all of them when null */
  clearLog: (repo: string | null) => Promise<void>;
  /** push the branch (tags too per Settings); a push origin rejects asks via ForcePush when Settings says to */
  push: (root: string, force?: boolean) => Promise<void>;
  /** pull, merging or rebasing per Settings */
  pull: (root: string) => Promise<void>;
  /** fetch, pruning per Settings; quiet: the timer's background fetch, no busy and no notice */
  fetch: (root: string, quiet?: boolean) => Promise<void>;
  /** writes repositories.toml a moment after the last change */
  saveWorkspace: () => void;
  /** the closed folders or groups of one sidebar tree in a repository, kept in repositories.toml */
  setFolds: (root: string, tree: FoldTree, closed: Iterable<string>) => void;
};

/** a short pause after the last change, so opening several tabs writes once */
const WORKSPACE_SAVE_MS = 300;
/** a notice of this tone goes by itself after this long; errors stay until dismissed */
const NOTICE_MS: Record<Notice["tone"], number | null> = { ok: 4000, warn: 8000, error: null };
/** at most this many notices show; the oldest goes first */
const NOTICE_MAX = 3;
/** Home lists this many repositories */
export const RECENT_MAX = 24;

/** a tab's state before its first read */
export function newRepo(root: string, name: string, parent?: string): RepoState {
  return {
    root,
    name,
    ...(parent ? { parent } : {}),
    view: "changes",
    snap: null,
    log: [],
    submodules: null,
    worktrees: null,
    loading: true,
    error: null,
    changes: { selected: null, picks: {}, summary: "", description: "", tab: "diff" },
    history: { selected: null, file: null, filter: "", tab: "files" },
    graph: { selected: null, filter: "", scope: "all" },
    branches: { selected: null },
    stashes: { selected: null, file: null },
    submodulesView: { selected: null },
    worktreesView: { selected: null, error: null },
  };
}

/** git's words for a push origin turned away because it has commits this branch lacks */
const REJECTED = /non-fast-forward|\[rejected\]|fetch first|tip of your current branch is behind|stale info/i;

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Home's list with this repository first; its alias and colour stay */
function bumpRecent(recent: Workspace["recent"], root: string, name: string): Workspace["recent"] {
  const was = recent.find((r) => r.root === root);
  const look = { ...(was?.alias ? { alias: was.alias } : {}), ...(was?.colour !== undefined ? { colour: was.colour } : {}) };
  return [{ root, name, at: Math.floor(Date.now() / 1000), ...look }, ...recent.filter((r) => r.root !== root)].slice(0, RECENT_MAX);
}

/** one entry of Home's list as read back from repositories.toml, or null when it has no root; an alias that is not
 *  a string or a colour that is not one of the eight tints is dropped */
function readRecent(r: unknown): Workspace["recent"][number] | null {
  if (!r || typeof r !== "object") return null;
  const e = r as Record<string, unknown>;
  if (typeof e.root !== "string" || !e.root) return null;
  return {
    root: e.root,
    name: typeof e.name === "string" ? e.name : basename(e.root),
    at: typeof e.at === "number" ? e.at : 0,
    ...(typeof e.alias === "string" && e.alias ? { alias: e.alias } : {}),
    ...(typeof e.colour === "number" && Number.isInteger(e.colour) && e.colour >= 1 && e.colour <= 8 ? { colour: e.colour } : {}),
  };
}

export const repoActions: Slice<RepoActions> = (set, get) => {
  // writes run one at a time, in the order asked; a read never waits
  let queue: Promise<unknown> = Promise.resolve();
  const enqueue = <T>(fn: () => Promise<T>): Promise<T> => {
    const p = queue.then(fn, fn);
    queue = p.catch(() => undefined);
    return p;
  };
  // a refresh started later wins over one still reading
  const reads = new Map<string, number>();
  let noticeId = 0;
  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  // nothing is written until what was saved has been read back, so a failed start never empties the file
  let restored = false;

  /** opens one tab. activate: bring it forward; restoring: a tab read back from repositories.toml, which keeps its
   *  saved place and is not put first on Home; folded: a restored group head collapsed by hand keeps it */
  async function openTab(
    path: string,
    parent: string | undefined,
    activate: boolean,
    restoring = false,
    folded = false,
  ): Promise<string | null> {
    let info: { root: string; name: string };
    try {
      info = await api.open(path);
    } catch (e) {
      get().notify({ tone: "error", text: `Couldn't open ${basename(path) || path}`, detail: errText(e) });
      return null;
    }
    const { root, name } = info;
    if (get().repos[root]) {
      if (activate) get().activate(root);
      return root;
    }
    const sameTab = !restoring && !!parent && get().settings.submodules.openIn === "same" && !!get().repos[parent];
    set((st) => {
      const tabs = [...st.workspace.tabs];
      const entry = { root, name, ...(parent ? { parent } : {}), ...(restoring && folded ? { folded: true } : {}) };
      const pi = parent && !restoring ? tabs.findIndex((t) => t.root === parent) : -1;
      const repos = { ...st.repos, [root]: newRepo(root, name, parent) };
      if (sameTab && pi >= 0) {
        // "The same tab": the submodule takes its superproject's place
        tabs.splice(pi, 1, entry);
        delete repos[parent as string];
      } else if (pi >= 0) {
        // beside its superproject, after any other submodule of it already open
        let at = pi + 1;
        while (at < tabs.length && tabs[at].parent === parent) at++;
        tabs.splice(at, 0, entry);
      } else tabs.push(entry);
      // a superproject opened after its submodules pulls them into its group, and a restored strip comes back grouped
      const grouped = normalizeTabs(tabs);
      const active = activate || (sameTab && st.active === parent) ? root : st.active;
      const focus = focusGroups(grouped, st.active, active, st.tabPeek);
      return {
        repos,
        active,
        tabPeek: focus.peek,
        // Home lists what was opened or added on its own: a submodule opened from its superproject stays off it, unless
        // it is already there (added through Open folder or a drop, which writes its entry first)
        workspace: {
          ...st.workspace,
          tabs: focus.tabs,
          active,
          recent: restoring || (parent && !st.workspace.recent.some((r) => r.root === root)) ? st.workspace.recent : bumpRecent(st.workspace.recent, root, name),
        },
      };
    });
    get().saveWorkspace();
    await get().refresh(root, true);
    return root;
  }

  /** drops tabs; the active one, if it goes, hands over to its right neighbour, else its left, else Home */
  function dropTabs(roots: string[]) {
    const gone = new Set(roots.filter((r) => get().repos[r]));
    if (!gone.size) return;
    set((st) => {
      const order = st.workspace.tabs.map((t) => t.root);
      let active = st.active;
      if (gone.has(active)) {
        const i = order.indexOf(active);
        active = order.slice(i + 1).find((r) => !gone.has(r)) ?? order.slice(0, i).reverse().find((r) => !gone.has(r)) ?? "home";
      }
      const repos = { ...st.repos };
      for (const r of gone) delete repos[r];
      // a head that lost its last submodule loses its folded flag
      const tabs = pruneFolded(normalizeTabs(st.workspace.tabs.filter((t) => !gone.has(t.root))));
      const focus = focusGroups(tabs, st.active, active, st.tabPeek);
      // a peeked group that is gone or no longer a group is peeked no more
      const tabPeek = focus.peek !== null && groupHeadOf(focus.tabs, focus.peek) !== focus.peek ? null : focus.peek;
      return {
        repos,
        active,
        tabPeek,
        workspace: { ...st.workspace, tabs: focus.tabs, active },
        dialog: st.dialog && gone.has(st.dialog.root) ? null : st.dialog,
      };
    });
    get().saveWorkspace();
    const a = get().active;
    if (a !== "home") void get().refresh(a);
  }

  return {
    loadWorkspace: async () => {
      let w: Partial<Workspace> = {};
      try {
        w = await api.loadWorkspace();
      } catch (e) {
        get().notify({ tone: "warn", text: "Couldn't read the list of repositories", detail: errText(e) });
      }
      const recent = Array.isArray(w.recent) ? w.recent.map(readRecent).filter((r) => r !== null) : [];
      const folds = readFolds(w.folds);
      set((st) => ({ workspace: { ...st.workspace, recent, folds } }));
      for (const t of Array.isArray(w.tabs) ? w.tabs : []) {
        if (t && typeof t.root === "string" && t.root) await openTab(t.root, t.parent, false, true, t.folded === true);
      }
      // a head whose submodules did not come back keeps no folded flag; no group starts peeked
      set((st) => ({ tabPeek: null, workspace: { ...st.workspace, tabs: pruneFolded(st.workspace.tabs) } }));
      const want = typeof w.active === "string" ? w.active : "home";
      restored = true;
      get().activate(get().repos[want] ? want : "home");
    },

    openFolder: async () => {
      const picked = await pickFolder({ directory: true, multiple: false, title: "Open a repository" }).catch(() => null);
      if (typeof picked === "string" && picked) await get().startAdd([picked], "pick");
    },

    openRepo: async (path, parent) => {
      await openTab(path, parent, true);
    },

    openPath: async (path) => {
      const name = basename(path.replace(/[\\/]+$/, "")) || path;
      let probe: Probe | undefined;
      try {
        probe = (await api.probe([path]))[0];
      } catch (e) {
        get().notify({ tone: "error", text: `Couldn't read ${name}`, detail: errText(e) });
        get().activate("home");
        return;
      }
      if (!probe?.root) {
        get().notify({ tone: "error", text: `${name} is not a repository`, detail: path });
        get().activate("home");
        return;
      }
      if (probe.parent) {
        await get().openRepo(probe.parent);
        await get().openRepo(probe.root, probe.parent);
      } else await get().openRepo(probe.root);
    },

    closeTab: (root) => dropTabs([root]),

    closeOthers: (root) => dropTabs(get().workspace.tabs.map((t) => t.root).filter((r) => r !== root)),

    activate: (root) => {
      const to = root === "home" || get().repos[root] ? root : "home";
      set((st) => {
        const focus = focusGroups(st.workspace.tabs, st.active, to, st.tabPeek);
        return { active: to, tabPeek: focus.peek, workspace: { ...st.workspace, tabs: focus.tabs, active: to }, ctx: null };
      });
      get().saveWorkspace();
      if (to !== "home") void get().refresh(to);
    },

    moveTab: (root, before) => {
      const tabs = get().workspace.tabs;
      const next = moveTabs(tabs, root, before);
      if (next === tabs) return;
      set((st) => ({ workspace: { ...st.workspace, tabs: next } }));
      get().saveWorkspace();
    },

    foldGroup: (head, folded) => {
      const st = get();
      const at = st.workspace.tabs.findIndex((t) => t.root === head);
      if (at < 0) return;
      const tabs = [...st.workspace.tabs];
      const entry = { ...tabs[at] };
      if (folded) entry.folded = true;
      else delete entry.folded;
      tabs[at] = entry;
      // a submodule of the group hands the active tab to the head; not through activate, whose focus rule would peek
      // the group open again
      const handover = folded && st.active !== head && groupHeadOf(tabs, st.active) === head;
      const active = handover ? head : st.active;
      set((s) => ({
        active,
        tabPeek: s.tabPeek === head ? null : s.tabPeek,
        workspace: { ...s.workspace, tabs, active },
        ...(handover ? { ctx: null } : {}),
      }));
      get().saveWorkspace();
      if (handover) void get().refresh(head);
    },

    setView: (root, view) => {
      if (!get().repos[root]) return;
      get().patchRepo(root, () => ({ view }));
      // the worktrees are read the first time their view opens, then by every refresh
      if (view === "worktrees" && get().repos[root].worktrees === null) void get().loadWorktrees(root);
    },

    refresh: async (root, withSubmodules = false) => {
      if (!get().repos[root]) return;
      const n = (reads.get(root) ?? 0) + 1;
      reads.set(root, n);
      get().patchRepo(root, () => ({ loading: true }));
      // the submodules only when asked (open, View > Refresh) or before their first read; a repository without
      // .gitmodules gives [] without running git
      const subsRead = withSubmodules || get().repos[root].submodules === null ? api.submodules(root) : Promise.resolve(null);
      const snapRead = api.snapshot(root);
      // the worktrees only once their view has read them, counted against the snapshot's default branch
      const wtRead = get().repos[root].worktrees !== null ? snapRead.then((s) => api.worktrees(root, s.default_branch)) : Promise.resolve(null);
      const [snap, log, subs, wts] = await Promise.allSettled([snapRead, api.log(root), subsRead, wtRead]);
      void get().refreshLog();
      if (reads.get(root) !== n || !get().repos[root]) return;
      if (snap.status === "rejected") {
        get().patchRepo(root, () => ({ loading: false, error: errText(snap.reason) }));
        return;
      }
      get().patchRepo(root, (r) => ({
        snap: snap.value,
        // an unborn branch has no log to read
        log: log.status === "fulfilled" ? log.value : snap.value.head.unborn ? [] : r.log,
        submodules: subs.status === "fulfilled" && subs.value ? subs.value : (r.submodules ?? (subs.status === "rejected" ? [] : null)),
        ...(wts.status === "fulfilled" && wts.value
          ? { worktrees: wts.value, worktreesView: { ...r.worktreesView, selected: pickWorktree(wts.value, r.worktreesView.selected), error: null } }
          : {}),
        loading: false,
        error: null,
      }));
    },

    act: (root, label, fn) =>
      enqueue(async () => {
        set({ busy: label });
        try {
          return await fn();
        } catch (e) {
          get().notify({ tone: "error", text: `Couldn't ${lowerFirst(label)}`, detail: errText(e) });
          return undefined;
        } finally {
          set({ busy: null });
          await get().refresh(root);
        }
      }),

    patchRepo: (root, fn) =>
      set((st) => {
        const r = st.repos[root];
        return r ? { repos: { ...st.repos, [root]: { ...r, ...fn(r) } } } : {};
      }),

    notify: (n) => {
      const id = ++noticeId;
      set((st) => ({ notices: [...st.notices, { ...n, id }].slice(-NOTICE_MAX) }));
      const ms = NOTICE_MS[n.tone];
      if (ms) setTimeout(() => get().dismissNotice(id), ms);
    },

    dismissNotice: (id) => set((st) => ({ notices: st.notices.filter((x) => x.id !== id) })),

    openCtx: (x, y, items) => set({ ctx: { x, y, items } }),
    closeCtx: () => set({ ctx: null }),

    openDialog: (kind, arg) => {
      const root = get().active;
      if (root === "home" || !get().repos[root]) return;
      set({ ctx: null, dialog: { kind, root, ...(arg !== undefined ? { arg } : {}) } });
    },
    closeDialog: () => set({ dialog: null }),

    openSettings: (section) => set((st) => ({ ctx: null, settingsOpen: section ?? (st.active === "home" ? "identity" : "remotes") })),
    closeSettings: () => set({ settingsOpen: null }),

    toggleLog: (open) => {
      const next = open ?? !get().logOpen;
      set({ logOpen: next });
      if (next) void get().refreshLog();
    },

    refreshLog: async () => {
      try {
        set({ commandLog: await api.commandLog() });
      } catch {
        // the log is a convenience; a failed read keeps the last one
      }
    },

    clearLog: async (repo) => {
      try {
        await api.clearLog(repo);
      } catch {
        // as refreshLog: a failed clear leaves the log as it was
      }
      await get().refreshLog();
    },

    push: async (root, force = false) => {
      const sync = get().settings.sync;
      await get().act(root, "Push", async () => {
        try {
          return await api.remote(root, "push", { rebase: false, prune: false, tags: sync.pushTags, force });
        } catch (e) {
          // origin has commits this branch lacks: ask before replacing them, rather than report a failure
          if (!force && sync.askBeforeForce && REJECTED.test(errText(e))) {
            set({ dialog: { kind: "force-push", root } });
            return undefined;
          }
          throw e;
        }
      });
    },

    pull: async (root) => {
      const sync = get().settings.sync;
      await get().act(root, "Pull", async () => {
        try {
          return await api.remote(root, "pull", { rebase: sync.pull === "rebase", prune: sync.prune, tags: false, force: false });
        } catch (e) {
          // git stopped before pulling because it would overwrite edited files: ask to stash or discard them
          const files = blockedFiles(errText(e));
          if (files) {
            const b: Blocked = { op: "pull", files };
            set({ dialog: { kind: "blocked-by-edits", root, arg: JSON.stringify(b) } });
            return undefined;
          }
          throw e;
        }
      });
    },

    fetch: async (root, quiet = false) => {
      const sync = get().settings.sync;
      // quiet is the timer's: nyct started it, so the log says so
      const run = () => api.remote(root, "fetch", { rebase: false, prune: sync.prune, tags: false, force: false }, quiet);
      if (!quiet) {
        await get().act(root, "Fetch", run);
        return;
      }
      // the timer's fetch: behind any write, no busy, and a failure (offline, no access) says nothing
      const ok = await enqueue(() => run().then(() => true, () => false));
      if (ok && get().repos[root]) await get().refresh(root);
    },

    saveWorkspace: () => {
      if (!restored) return;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        const w = get().workspace;
        // only the repositories still on Home or in a tab keep their folds
        const folds = pruneFolds(w.folds ?? {}, [...w.recent.map((r) => r.root), ...w.tabs.map((t) => t.root)]);
        api.saveWorkspace({ recent: w.recent, tabs: w.tabs, active: get().active, folds }).catch((e) =>
          get().notify({ tone: "warn", text: "Couldn't save the list of repositories", detail: errText(e) }),
        );
      }, WORKSPACE_SAVE_MS);
    },

    setFolds: (root, tree, closed) => {
      set((st) => ({ workspace: { ...st.workspace, folds: setFold(st.workspace.folds ?? {}, root, tree, closed) } }));
      get().saveWorkspace();
    },
  };
};
