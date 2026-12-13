// Worktrees: the repository's list (RepoState.worktrees), the one picked, and the writes. Every write runs through
// the core act, so it shows as busy and the list is read again after (refresh re-reads it once it has been read).
import { api, errText } from "../lib/api";
import type { WorktreeInfo } from "../types";
import type { Slice } from "./types";

export type WorktreeActions = {
  /** reads the list; keeps the pick while it is still there, else picks the first other worktree (or this one) */
  loadWorktrees: (root: string) => Promise<void>;
  selectWorktree: (root: string, path: string | null) => void;
  /** git worktree add; on success and open, the new worktree opens in a tab. Resolves true on success */
  addWorktree: (
    root: string,
    req: { path: string; mode: "branch" | "new" | "detach"; target: string; start?: string | null },
    open: boolean,
  ) => Promise<boolean>;
  /** git worktree remove; stashFirst keeps its files not committed as a stash. The branch stays. True on success */
  removeWorktree: (root: string, path: string, stashFirst: boolean) => Promise<boolean>;
  /** reason "" locks it without one */
  lockWorktree: (root: string, path: string, reason: string) => Promise<boolean>;
  unlockWorktree: (root: string, path: string) => Promise<boolean>;
  /** forgets the worktrees whose folders are gone */
  pruneWorktrees: (root: string) => Promise<boolean>;
  /** path: where the folder is now */
  repairWorktree: (root: string, path: string) => Promise<boolean>;
};

const trimSlash = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p);

/** a worktree's folder name */
export const wtName = (path: string) => {
  const p = trimSlash(path);
  return p.slice(p.lastIndexOf("/") + 1) || p;
};

/** the folder the Add dialog suggests: beside the main worktree, `<its name>-<last segment of target>` */
export function defaultWorktreePath(mainPath: string, target: string): string {
  const main = trimSlash(mainPath);
  const i = main.lastIndexOf("/");
  const parent = i < 0 ? "" : main.slice(0, i);
  const seg = wtName(target.trim());
  return `${parent}/${main.slice(i + 1)}-${seg}`;
}

/** gone: its folder is missing; here: the worktree this window shows; other: any other */
export const wtState = (w: WorktreeInfo): "gone" | "here" | "other" => (w.prunable !== null ? "gone" : w.current ? "here" : "other");

/** keeps a pick still listed, else the first worktree other than this one, else this one */
export function pickWorktree(list: WorktreeInfo[], selected: string | null): string | null {
  if (selected && list.some((w) => w.path === selected)) return selected;
  return (list.find((w) => !w.current) ?? list.find((w) => w.current))?.path ?? null;
}

export const worktreeActions: Slice<WorktreeActions> = (_set, get) => {
  /** a write through act; true when its fn succeeded (act resolves undefined on a git error) */
  const done = async (root: string, label: string, fn: () => Promise<unknown>) =>
    (await get().act(root, label, async () => {
      await fn();
      return true;
    })) === true;

  return {
    loadWorktrees: async (root) => {
      const base = get().repos[root]?.snap?.default_branch ?? null;
      try {
        const list = await api.worktrees(root, base);
        get().patchRepo(root, (r) => ({ worktrees: list, worktreesView: { ...r.worktreesView, selected: pickWorktree(list, r.worktreesView.selected), error: null } }));
      } catch (e) {
        // the pane shows this in place of its loading bars, with Try again
        get().patchRepo(root, (r) => ({ worktreesView: { ...r.worktreesView, error: errText(e) } }));
        get().notify({ tone: "error", text: "Couldn't read the worktrees", detail: errText(e) });
      }
    },
    selectWorktree: (root, path) => get().patchRepo(root, (r) => ({ worktreesView: { ...r.worktreesView, selected: path } })),
    addWorktree: async (root, req, open) => {
      const path = await get().act(root, `Add worktree ${wtName(req.path)}`, () => api.worktreeAdd(root, req.path, req.mode, req.target, req.start ?? null));
      if (path === undefined) return false;
      if (open) await get().openRepo(path || req.path);
      return true;
    },
    removeWorktree: async (root, path, stashFirst) => {
      const r = await get().act(root, `Remove worktree ${wtName(path)}`, async () => ({ stash: await api.worktreeRemove(root, path, stashFirst) }));
      if (!r) return false;
      if (r.stash) get().notify({ tone: "ok", text: "Stashed its files first. They're under Stashes." });
      return true;
    },
    lockWorktree: (root, path, reason) => done(root, `Lock worktree ${wtName(path)}`, () => api.worktreeLock(root, path, reason.trim())),
    unlockWorktree: (root, path) => done(root, `Unlock worktree ${wtName(path)}`, () => api.worktreeUnlock(root, path)),
    pruneWorktrees: (root) => done(root, "Clean up worktrees", () => api.worktreePrune(root)),
    repairWorktree: (root, path) => done(root, `Repair worktree ${wtName(path)}`, () => api.worktreeRepair(root, path)),
  };
};
