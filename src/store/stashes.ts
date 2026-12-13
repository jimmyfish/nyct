// Stashes: the one picked, its file, and the writes. A stash's files and diffs are read once per stash hash.
import { api } from "../lib/api";
import type { FileStat, Stash } from "../types";
import { readOnce } from "./history";
import type { RepoState, Slice } from "./types";

export type StashActions = {
  selectStash: (root: string, hash: string | null) => void;
  selectStashFile: (root: string, path: string | null) => void;
  loadStashFiles: (root: string, hash: string) => Promise<FileStat[]>;
  loadStashDiff: (root: string, hash: string, path: string) => Promise<string>;
  /** puts its changes back in Changes; the stash stays */
  applyStash: (root: string, hash: string) => Promise<boolean>;
  /** puts its changes back, then deletes the stash */
  popStash: (root: string, hash: string) => Promise<boolean>;
  dropStash: (root: string, hash: string) => Promise<boolean>;
  /** a branch at the commit the stash was made on, with the stash applied there (then deleted) */
  branchFromStash: (root: string, hash: string, name: string) => Promise<boolean>;
};

/** "On main: try gzip" -> "try gzip"; git's own "WIP on main: 1a2b3c4 subject" keeps its subject */
export const stashName = (s: Pick<Stash, "subject">) => s.subject.replace(/^(?:WIP )?[Oo]n [^:]+: /, "");
/** the branch it was made on */
export const stashMadeOn = (s: Pick<Stash, "subject">) => s.subject.match(/^(?:WIP )?[Oo]n ([^:]+):/)?.[1] ?? "";
/** the commit it was made on, when git's subject names it ("WIP on main: 1a2b3c4 …") */
export const stashBase = (s: Pick<Stash, "subject">) => s.subject.match(/^WIP on [^:]+: ([0-9a-f]{7,40}) /)?.[1] ?? null;

const files = new Map<string, Promise<FileStat[]>>();
const diffs = new Map<string, Promise<string>>();

export const stashActions: Slice<StashActions> = (_set, get) => {
  const patch = (root: string, s: Partial<RepoState["stashes"]>) => get().patchRepo(root, (r) => ({ ...r, stashes: { ...r.stashes, ...s } }));
  const label = (root: string, verb: string, hash: string) => {
    const s = get().repos[root]?.snap?.stashes.find((x) => x.hash === hash);
    return `${verb} ${s ? s.name : "the stash"}`;
  };
  const done = async (root: string, text: string, fn: () => Promise<unknown>) =>
    (await get().act(root, text, async () => {
      await fn();
      return true;
    })) === true;
  const gone = (root: string, hash: string) => {
    if (get().repos[root]?.stashes.selected === hash) patch(root, { selected: null, file: null });
  };
  return {
    selectStash: (root, hash) => patch(root, { selected: hash, file: null }),
    selectStashFile: (root, path) => patch(root, { file: path }),
    loadStashFiles: (root, hash) => readOnce(files, `${root}\0${hash}`, () => api.stashFiles(root, hash), 200),
    loadStashDiff: (root, hash, path) => readOnce(diffs, `${root}\0${hash}\0${path}`, () => api.stashDiff(root, hash, path), 300),

    applyStash: (root, hash) => done(root, label(root, "Apply", hash), () => api.stashApply(root, hash)),
    popStash: async (root, hash) => {
      const ok = await done(root, label(root, "Apply and delete", hash), () => api.stashRestore(root, hash));
      if (ok) gone(root, hash);
      return ok;
    },
    dropStash: async (root, hash) => {
      const ok = await done(root, label(root, "Delete", hash), () => api.stashDrop(root, hash));
      if (ok) gone(root, hash);
      return ok;
    },
    branchFromStash: async (root, hash, name) => {
      const ok = await done(root, `Create ${name} from ${label(root, "", hash).trim()}`, () => api.stashBranch(root, hash, name));
      if (ok) gone(root, hash);
      return ok;
    },
  };
};
