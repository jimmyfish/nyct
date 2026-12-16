// Branches, remotes and tags: the ref picked in the sidebar and every write their menus and dialogs make. What a
// merge would do (lineage and forecast) is read per pair of commits and kept, since a pair of hashes never changes.
import { api, errText } from "../lib/api";
import { blockedFiles, type Blocked } from "../lib/blocked";
import type { Forecast, Lineage, Ref, RemoteOpts, Settings } from "../types";
import { readOnce, short } from "./history";
import type { Slice } from "./types";

/** the sidebar's pick: `${kind}:${name}`, kind local | remote | tag (a local branch may be called origin/x) */
export type RefKey = `${"local" | "remote" | "tag"}:${string}`;
export const refKey = (r: Pick<Ref, "kind" | "name">) => `${r.kind}:${r.name}` as RefKey;
export function parseRefKey(key: string | null): { kind: "local" | "remote" | "tag"; name: string } | null {
  const i = key?.indexOf(":") ?? -1;
  if (!key || i < 0) return null;
  const kind = key.slice(0, i);
  return kind === "local" || kind === "remote" || kind === "tag" ? { kind, name: key.slice(i + 1) } : null;
}

/** origin/feat/x: the remote's own name for it, the longest remote name that prefixes it winning */
export function splitRemote(name: string, remotes: string[]): { remote: string; branch: string } {
  const r = [...remotes].sort((a, b) => b.length - a.length).find((x) => name.startsWith(`${x}/`));
  return r ? { remote: r, branch: name.slice(r.length + 1) } : { remote: name.split("/")[0], branch: name.split("/").slice(1).join("/") };
}

export type BranchActions = {
  selectBranch: (root: string, key: RefKey | null) => void;
  /** commits only on sel and only on base (hashes), read once per pair */
  loadLineage: (root: string, sel: string, base: string) => Promise<Lineage>;
  /** what merging theirs into ours would do, read once per pair */
  loadForecast: (root: string, ours: string, theirs: string) => Promise<Forecast>;
  /** switch to a local branch; a remote one is checked out as a local branch of the same name */
  checkoutBranch: (root: string, name: string) => Promise<boolean>;
  /** creates the branch at start (HEAD when null) and switches to it */
  createBranch: (root: string, name: string, start: string | null) => Promise<boolean>;
  renameBranch: (root: string, old: string, name: string) => Promise<boolean>;
  /** "unmerged" when git refused because the branch has commits nowhere else (ask, then force) */
  deleteBranch: (root: string, name: string, force: boolean) => Promise<"deleted" | "unmerged" | undefined>;
  deleteRemoteBranch: (root: string, name: string) => Promise<boolean>;
  deleteTag: (root: string, name: string) => Promise<boolean>;
  pushTags: (root: string) => Promise<boolean>;
  /** a fetch that drops remote branches deleted on the remote (Forget branches deleted on origin) */
  pruneRemotes: (root: string) => Promise<boolean>;
  mergeBranch: (root: string, branch: string) => Promise<boolean>;
  rebaseOnto: (root: string, onto: string) => Promise<boolean>;
};

export const syncOpts = (s: Settings, over: Partial<RemoteOpts> = {}): RemoteOpts => ({
  rebase: s.sync.pull === "rebase",
  prune: s.sync.prune,
  tags: false,
  force: false,
  ...over,
});

const lineages = new Map<string, Promise<Lineage>>();
const forecasts = new Map<string, Promise<Forecast>>();

export const branchActions: Slice<BranchActions> = (set, get) => {
  const done = async (root: string, label: string, fn: () => Promise<unknown>) =>
    (await get().act(root, label, async () => {
      await fn();
      return true;
    })) === true;
  const toChangesIfStopped = (root: string) => {
    if (get().repos[root]?.snap?.op) get().setView(root, "changes");
  };
  const here = (root: string) => get().repos[root]?.snap?.head.branch ?? "HEAD";
  return {
    selectBranch: (root, key) => get().patchRepo(root, (r) => ({ ...r, branches: { ...r.branches, selected: key } })),
    loadLineage: (root, sel, base) => readOnce(lineages, `${root}\0${sel}\0${base}`, () => api.lineage(root, sel, base), 200),
    loadForecast: (root, ours, theirs) => readOnce(forecasts, `${root}\0${ours}\0${theirs}`, () => api.forecast(root, ours, theirs), 200),

    checkoutBranch: (root, name) => {
      const snap = get().repos[root]?.snap;
      const remote = snap?.refs.some((r) => r.kind === "remote" && r.name === name) && !snap.refs.some((r) => r.kind === "local" && r.name === name);
      // git switch makes a local branch that tracks origin/x when given x
      const target = remote ? splitRemote(name, snap?.remotes ?? []).branch : name;
      // another branch can carry another .gitmodules and other recorded commits
      return done(root, `Switch to ${target}`, () => api.switchBranch(root, target, get().settings.submodules.updateOnSwitch)).then(async (ok) => {
        if (ok) await get().loadSubmodules(root);
        return ok;
      });
    },
    createBranch: (root, name, start) => done(root, `Create ${name}`, () => api.createBranch(root, name, start)),
    renameBranch: async (root, old, name) => {
      const ok = await done(root, `Rename ${old} to ${name}`, () => api.renameBranch(root, old, name));
      if (ok && get().repos[root]?.branches.selected === `local:${old}`) get().selectBranch(root, `local:${name}`);
      return ok;
    },
    deleteBranch: async (root, name, force) => {
      const r = await get().act(root, `Delete ${name}`, async () => {
        try {
          await api.deleteBranch(root, name, force);
          return "deleted" as const;
        } catch (e) {
          // not an error to show: the dialog asks whether to delete it anyway
          if (!force && typeof e === "string" && e.startsWith("UNMERGED: ")) return "unmerged" as const;
          throw e;
        }
      });
      if (r === "deleted" && get().repos[root]?.branches.selected === `local:${name}`) get().selectBranch(root, null);
      return r;
    },
    deleteRemoteBranch: async (root, name) => {
      const ok = await done(root, `Delete ${name}`, () => api.deleteRemoteBranch(root, name));
      if (ok && get().repos[root]?.branches.selected === `remote:${name}`) get().selectBranch(root, null);
      return ok;
    },
    deleteTag: async (root, name) => {
      const ok = await done(root, `Delete tag ${name}`, () => api.deleteTag(root, name));
      if (ok && get().repos[root]?.branches.selected === `tag:${name}`) get().selectBranch(root, null);
      return ok;
    },
    pushTags: (root) => done(root, "Push every tag", () => api.pushTags(root)),
    pruneRemotes: (root) => done(root, "Forget branches deleted on the remote", () => api.remote(root, "fetch", syncOpts(get().settings, { prune: true }))),
    mergeBranch: async (root, branch) => {
      const r = await get().act(root, `Merge ${branch} into ${here(root)}`, async () => {
        try {
          await api.merge(root, branch);
          return true;
        } catch (e) {
          // git stopped before merging because it would overwrite edited files: ask to stash or discard them
          const files = blockedFiles(errText(e));
          if (files) {
            const b: Blocked = { op: "merge", branch, files };
            set({ dialog: { kind: "blocked-by-edits", root, arg: JSON.stringify(b) } });
            return false;
          }
          throw e;
        }
      });
      const ok = r === true;
      toChangesIfStopped(root);
      return ok;
    },
    rebaseOnto: async (root, onto) => {
      const ok = await done(root, `Rebase ${here(root)} onto ${onto.length === 40 ? short(onto) : onto}`, () => api.rebase(root, onto));
      toChangesIfStopped(root);
      return ok;
    },
  };
};
