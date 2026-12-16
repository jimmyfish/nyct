// Submodules: the superproject's list (RepoState.submodules), the one picked, and the writes. Every write runs
// through the core act, so it shows as busy; the list is read again after it, since act's refresh skips it.
import { api, errText } from "../lib/api";
import type { RemoteOpts, Submodule } from "../types";
import type { Slice } from "./types";

export type SubmoduleActions = {
  /** reads the list; keeps the pick while it is still there, else picks the first that moved (or the first) */
  loadSubmodules: (root: string) => Promise<void>;
  selectSubmodule: (root: string, path: string | null) => void;
  /** stage each one's checked-out commit in the superproject (it goes in the next commit) */
  recordSubmodules: (root: string, paths: string[]) => Promise<void>;
  /** check out the recorded commit in each, cloning the ones not set up yet */
  updateSubmodules: (root: string, paths: string[]) => Promise<void>;
  /** fetch, pull or push inside each submodule, on its own branch */
  syncSubmodules: (root: string, paths: string[], op: "fetch" | "pull" | "push") => Promise<void>;
};

/** a submodule's own root */
export const subRoot = (root: string, path: string) => `${root.replace(/\/+$/, "")}/${path}`;

/** the sidebar's groups, in its order */
export const SUB_GROUPS = ["fix", "new", "moved", "ok"] as const;
export type SubGroup = (typeof SUB_GROUPS)[number];
export const subGroup = (x: Submodule): SubGroup => (x.state === "new" ? "new" : x.state === "moved" ? "moved" : x.state === "ok" ? "ok" : "fix");
/** not set up, gone or in conflict: nothing inside it to fetch, open or record */
export const isBroken = (x: Submodule) => subGroup(x) === "fix";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const submoduleActions: Slice<SubmoduleActions> = (_set, get) => ({
  loadSubmodules: async (root) => {
    try {
      const list = await api.submodules(root);
      get().patchRepo(root, (r) => {
        const keep = r.submodulesView.selected && list.some((x) => x.path === r.submodulesView.selected) ? r.submodulesView.selected : null;
        const selected = keep ?? (list.find((x) => x.state === "moved") ?? list[0])?.path ?? null;
        return { ...r, submodules: list, submodulesView: { ...r.submodulesView, selected } };
      });
    } catch (e) {
      get().notify({ tone: "error", text: "Couldn't read the submodules", detail: errText(e) });
    }
  },
  selectSubmodule: (root, path) => get().patchRepo(root, (r) => ({ ...r, submodulesView: { ...r.submodulesView, selected: path } })),
  recordSubmodules: async (root, paths) => {
    if (!paths.length) return;
    await get().act(root, paths.length === 1 ? `Record ${paths[0]}` : `Record ${plural(paths.length, "submodule")}`, () => api.submoduleRecord(root, paths));
    await get().loadSubmodules(root);
  },
  updateSubmodules: async (root, paths) => {
    if (!paths.length) return;
    await get().act(root, paths.length === 1 ? `Check out the recorded commit in ${paths[0]}` : `Check out ${plural(paths.length, "recorded commit")}`, () => api.submoduleUpdate(root, paths));
    await get().loadSubmodules(root);
  },
  syncSubmodules: async (root, paths, op) => {
    if (!paths.length) return;
    const s = get().settings.sync;
    const opts: RemoteOpts = { rebase: s.pull === "rebase", prune: s.prune, tags: op === "push" && s.pushTags, force: false };
    const verb = op === "fetch" ? "Fetch" : op === "pull" ? "Pull" : "Push";
    // one after another inside one act: a failure stops the rest and shows git's error
    await get().act(root, paths.length === 1 ? `${verb} ${paths[0]}` : `${verb} ${plural(paths.length, "submodule")}`, async () => {
      for (const p of paths) await api.remote(subRoot(root, p), op, opts);
    });
    await get().loadSubmodules(root);
  },
});
