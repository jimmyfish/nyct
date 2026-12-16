// History: the commit picked in the sidebar, its file and tab, the filter, and the writes a commit's menus make.
// Graph: its own picked commit, filter and scope; its detail pane shares History's file and tab.
// A commit never changes under its hash, so its details and diffs are read once and kept here (not in the store
// state, so reading them never re-renders a pane). Every write runs through the core act.
import { api } from "../lib/api";
import type { Commit, CommitDetail, Snapshot } from "../types";
import type { RepoState, Slice } from "./types";

export type HistoryActions = {
  selectCommit: (root: string, hash: string | null) => void;
  selectCommitFile: (root: string, path: string | null) => void;
  setHistoryFilter: (root: string, filter: string) => void;
  setHistoryTab: (root: string, tab: "files" | "message") => void;
  /** picks a commit on the Graph screen; History's file is cleared, since the detail pane shares it */
  selectGraphCommit: (root: string, hash: string | null) => void;
  setGraphFilter: (root: string, filter: string) => void;
  setGraphScope: (root: string, scope: "all" | "head") => void;
  /** opens History on a commit (a parent link, a stash's base) */
  showCommit: (root: string, hash: string) => void;
  /** body, committer and files, read once per hash */
  loadCommitDetail: (root: string, hash: string) => Promise<CommitDetail>;
  /** one file's diff in a commit, read once per hash and path */
  loadCommitDiff: (root: string, hash: string, path: string) => Promise<string>;
  /** Undo commit on History: the changes slice's undoLastCommit, then Changes, where its changes and message are */
  undoFromHistory: (root: string) => Promise<boolean>;
  /** a new message for a commit not pushed yet */
  rewordCommit: (root: string, hash: string, message: string) => Promise<boolean>;
  revertCommit: (root: string, hash: string) => Promise<boolean>;
  cherryPickCommit: (root: string, hash: string) => Promise<boolean>;
  resetToCommit: (root: string, hash: string, mode: "soft" | "mixed" | "hard") => Promise<boolean>;
  createTag: (root: string, name: string, hash: string, message: string | null) => Promise<boolean>;
};

export const short = (h: string | null | undefined) => (h ?? "").slice(0, 7);

/** every commit reachable from the given tips, walking the log's parents (the log is capped, so this is too) */
export function reach(byHash: Map<string, Commit>, tips: (string | null | undefined)[]): Set<string> {
  const seen = new Set<string>();
  const stack = tips.filter((t): t is string => !!t);
  while (stack.length) {
    const h = stack.pop()!;
    if (seen.has(h)) continue;
    const c = byHash.get(h);
    if (!c) continue;
    seen.add(h);
    stack.push(...c.parents);
  }
  return seen;
}

/** what History shows: HEAD's commits, newest first, and which of them are on a remote already. A commit any
 *  remote-tracking branch reaches counts as pushed, so Edit message and Undo never rewrite what others have. */
export function headHistory(snap: Snapshot | null, log: Commit[]) {
  const byHash = new Map(log.map((c) => [c.hash, c]));
  const headSet = reach(byHash, [snap?.head.hash]);
  const pushed = reach(byHash, (snap?.refs ?? []).filter((r) => r.kind === "remote").map((r) => r.hash));
  const tags = new Map<string, string[]>();
  for (const r of snap?.refs ?? []) if (r.kind === "tag") tags.set(r.hash, [...(tags.get(r.hash) ?? []), r.name]);
  return { byHash, headSet, pushed, tags, list: log.filter((c) => headSet.has(c.hash)) };
}

/** a search over message, author or hash */
export function matchCommit(c: Commit, q: string) {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  return c.subject.toLowerCase().includes(s) || c.author.toLowerCase().includes(s) || c.hash.startsWith(s);
}

// read-once caches; a failed read is dropped so the next look tries again
const details = new Map<string, Promise<CommitDetail>>();
const diffs = new Map<string, Promise<string>>();
const MAX_DIFFS = 300;
export function readOnce<T>(cache: Map<string, Promise<T>>, key: string, read: () => Promise<T>, max = Infinity): Promise<T> {
  const hit = cache.get(key);
  if (hit) return hit;
  const p = read();
  cache.set(key, p);
  p.catch(() => cache.delete(key));
  // the oldest goes first: a Map iterates in insertion order
  if (cache.size > max) cache.delete(cache.keys().next().value as string);
  return p;
}

export const historyActions: Slice<HistoryActions> = (_set, get) => {
  const patch = (root: string, h: Partial<RepoState["history"]>) =>
    get().patchRepo(root, (r) => ({ ...r, history: { ...r.history, ...h } }));
  const patchGraph = (root: string, g: Partial<RepoState["graph"]>) =>
    get().patchRepo(root, (r) => ({ ...r, graph: { ...r.graph, ...g } }));
  /** git stopped part way (a conflict): Changes is where it gets finished */
  const toChangesIfStopped = (root: string) => {
    if (get().repos[root]?.snap?.op) get().setView(root, "changes");
  };
  return {
    selectCommit: (root, hash) => patch(root, { selected: hash, file: null }),
    selectCommitFile: (root, path) => patch(root, { file: path }),
    setHistoryFilter: (root, filter) => patch(root, { filter }),
    setHistoryTab: (root, tab) => patch(root, { tab }),
    selectGraphCommit: (root, hash) => {
      patchGraph(root, { selected: hash });
      patch(root, { file: null });
    },
    setGraphFilter: (root, filter) => patchGraph(root, { filter }),
    setGraphScope: (root, scope) => patchGraph(root, { scope }),
    showCommit: (root, hash) => {
      patch(root, { selected: hash, file: null, filter: "" });
      get().setView(root, "history");
    },

    loadCommitDetail: (root, hash) => readOnce(details, `${root}\0${hash}`, () => api.detail(root, hash)),
    loadCommitDiff: (root, hash, path) => readOnce(diffs, `${root}\0${hash}\0${path}`, () => api.diffCommit(root, hash, path), MAX_DIFFS),

    undoFromHistory: async (root) => {
      const before = get().repos[root]?.snap?.head.hash;
      await get().undoLastCommit(root);
      // act resolves the same on a failure (the notice says why): HEAD moving is what says it worked
      if (get().repos[root]?.snap?.head.hash === before) return false;
      patch(root, { selected: null, file: null });
      get().setView(root, "changes");
      return true;
    },
    rewordCommit: async (root, hash, message) => {
      const head = get().repos[root]?.snap?.head.hash;
      const now = await get().act(root, `Edit the message of ${short(hash)}`, () => api.reword(root, hash, message));
      if (typeof now !== "string") return false;
      // HEAD's new hash is the edited commit's when it was HEAD; an older one moves, so the newest is shown
      patch(root, { selected: hash === head ? now : null, file: null });
      return true;
    },
    revertCommit: async (root, hash) => {
      const ok = (await get().act(root, `Revert ${short(hash)}`, () => api.revert(root, hash))) !== undefined;
      toChangesIfStopped(root);
      return ok;
    },
    cherryPickCommit: async (root, hash) => {
      const ok = (await get().act(root, `Cherry-pick ${short(hash)}`, () => api.cherryPick(root, hash))) !== undefined;
      toChangesIfStopped(root);
      return ok;
    },
    resetToCommit: async (root, hash, mode) => {
      const branch = get().repos[root]?.snap?.head.branch ?? "HEAD";
      const r = await get().act(root, `Reset ${branch} to ${short(hash)}`, async () => ({ stash: await api.reset(root, hash, mode) }));
      if (!r) return false;
      if (r.stash) get().notify({ tone: "ok", text: "Your uncommitted work was stashed before the reset", detail: "Bring it back from Stashes." });
      patch(root, { selected: null, file: null });
      return true;
    },
    createTag: async (root, name, hash, message) =>
      (await get().act(root, `Tag ${short(hash)} as ${name}`, async () => {
        await api.createTag(root, name, hash, message);
        return true;
      })) === true,
  };
};
