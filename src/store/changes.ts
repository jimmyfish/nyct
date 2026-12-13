// The Changes screen's actions: which file shows, picked lines, the commit draft, staging, committing, stash and
// discard from Changes, and finishing or cancelling a merge or rebase. Every write goes through the core act, which
// sets busy, turns a git error into a notice and refreshes the snapshot afterwards.
import { api } from "../lib/api";
import { buildPatch } from "../lib/diff";
import type { RepoState, Slice } from "./types";

export type ChangesActions = {
  /** the file the diff shows; null shows the first one */
  selectFile: (root: string, path: string | null) => void;
  setChangesTab: (root: string, tab: RepoState["changes"]["tab"]) => void;
  /** picks are kept per slot (pickSlot): a file's unstaged and staged diffs pick separately */
  togglePick: (root: string, slot: string, key: string) => void;
  setPicks: (root: string, slot: string, picked: string[]) => void;
  /** stage whole files */
  includeFiles: (root: string, paths: string[]) => Promise<void>;
  /** unstage whole files */
  leaveOut: (root: string, paths: string[]) => Promise<void>;
  /** puts the picked lines of raw in the commit (staged false) or takes them back out (staged true, raw is the staged
   *  diff). Resolves true when git took the patch. */
  includePicked: (root: string, slot: string, raw: string, picked: string[], staged: boolean) => Promise<boolean>;
  setDraft: (root: string, summary: string, description: string) => void;
  /** commits what is staged with the draft as the message; push afterwards when asked. Resolves true on success. */
  commitNow: (root: string, opts?: { push?: boolean }) => Promise<boolean>;
  /** undoes the last commit (not pushed); its message comes back as the draft when the draft is empty */
  undoLastCommit: (root: string) => Promise<void>;
  /** paths empty = every change */
  stashChanges: (root: string, message: string, paths: string[], untracked: boolean) => Promise<boolean>;
  /** stashes first when settings.commit.stashBeforeDiscard is on */
  discardChanges: (root: string, paths: string[]) => Promise<boolean>;
  /** appends the file to .gitignore */
  ignoreFile: (root: string, path: string) => Promise<void>;
  resolveConflict: (root: string, path: string, side: "ours" | "theirs" | "both" | "mark") => Promise<void>;
  /** writes the file's resolved text and stages it */
  resolveConflictText: (root: string, path: string, text: string) => Promise<void>;
  /** finishes the merge, rebase, cherry-pick or revert in progress */
  continueOp: (root: string) => Promise<void>;
  abortOp: (root: string) => Promise<void>;
};

/** the picks key for a file's diff: its unstaged and staged parts pick separately */
export const pickSlot = (path: string, staged: boolean) => (staged ? `${path}\0staged` : path);

/** Hard-wraps each long line at width, at spaces. Indented lines (code, lists' continuation) stay as they are. */
export function wrapText(text: string, width: number): string {
  if (width < 20) return text;
  return text
    .split("\n")
    .map((line) => {
      if (line.length <= width || /^\s/.test(line)) return line;
      const out: string[] = [];
      let cur = "";
      for (const word of line.split(" ")) {
        if (cur && cur.length + 1 + word.length > width) {
          out.push(cur);
          cur = word;
        } else cur = cur ? `${cur} ${word}` : word;
      }
      if (cur) out.push(cur);
      return out.join("\n");
    })
    .join("\n");
}

export const changesActions: Slice<ChangesActions> = (set, get) => {
  // one repository's changes state, updated immutably; a closed tab is left alone
  const patch = (root: string, fn: (c: RepoState["changes"]) => Partial<RepoState["changes"]>) =>
    set((s) => {
      const r = s.repos[root];
      if (!r) return {};
      return { repos: { ...s.repos, [root]: { ...r, changes: { ...r.changes, ...fn(r.changes) } } } };
    });
  const setSlot = (root: string, slot: string, picked: string[]) =>
    patch(root, (c) => {
      const picks = { ...c.picks };
      if (picked.length) picks[slot] = picked;
      else delete picks[slot];
      return { picks };
    });
  // act resolves to undefined when git failed; a void write returns true so success can be told apart
  const ok = async (root: string, label: string, fn: () => Promise<unknown>) => (await get().act(root, label, async () => {
    await fn();
    return true;
  })) === true;

  return {
    selectFile(root, path) {
      patch(root, () => ({ selected: path }));
    },

    setChangesTab(root, tab) {
      patch(root, () => ({ tab }));
    },

    togglePick(root, slot, key) {
      const cur = get().repos[root]?.changes.picks[slot] ?? [];
      setSlot(root, slot, cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]);
    },

    setPicks(root, slot, picked) {
      setSlot(root, slot, picked);
    },

    async includeFiles(root, paths) {
      if (!paths.length) return;
      await ok(root, paths.length === 1 ? `Include ${paths[0]}` : `Include ${paths.length} files`, () => api.stage(root, paths));
    },

    async leaveOut(root, paths) {
      if (!paths.length) return;
      await ok(root, paths.length === 1 ? `Leave out ${paths[0]}` : `Leave out ${paths.length} files`, () => api.unstage(root, paths));
    },

    async includePicked(root, slot, raw, picked, staged) {
      const p = buildPatch(raw, picked, staged);
      if (!p) return false;
      const done = await ok(root, staged ? "Leave out the picked lines" : "Include the picked lines", () => api.applyPatch(root, p, staged));
      if (done) setSlot(root, slot, []);
      return done;
    },

    setDraft(root, summary, description) {
      patch(root, () => ({ summary, description }));
    },

    async commitNow(root, opts = {}) {
      const r = get().repos[root];
      if (!r) return false;
      const summary = r.changes.summary.trim();
      if (!summary) return false;
      const { summaryLength, wrapDescription } = get().settings.commit;
      let description = r.changes.description.trim();
      if (description && wrapDescription) description = wrapText(description, summaryLength);
      const message = description ? `${summary}\n\n${description}` : summary;
      const hash = await get().act(root, "Commit", () => api.commit(root, message));
      if (typeof hash !== "string") return false;
      patch(root, () => ({ summary: "", description: "", picks: {}, selected: null }));
      // the tabs bar's Push, so its settings (tags, an upstream for a new branch) apply here too
      if (opts.push) await get().push(root);
      return true;
    },

    async undoLastCommit(root) {
      const msg = await get().act(root, "Undo the last commit", () => api.undoCommit(root));
      if (typeof msg !== "string") return;
      const r = get().repos[root];
      if (!r || r.changes.summary.trim() || r.changes.description.trim()) return;
      const [summary = "", ...rest] = msg.trim().split("\n");
      patch(root, () => ({ summary, description: rest.join("\n").trim() }));
    },

    async stashChanges(root, message, paths, untracked) {
      const hash = await get().act(root, "Stash", () => api.stashPush(root, message.trim(), paths, untracked));
      if (typeof hash !== "string") return false;
      patch(root, (c) => ({ picks: paths.length ? Object.fromEntries(Object.entries(c.picks).filter(([k]) => !paths.includes(k.split("\0")[0]))) : {} }));
      return true;
    },

    async discardChanges(root, paths) {
      const stashFirst = get().settings.commit.stashBeforeDiscard;
      const done = await ok(root, paths.length === 1 ? `Discard ${paths[0]}` : "Discard changes", () => api.discard(root, paths, stashFirst));
      if (done) patch(root, (c) => ({ picks: Object.fromEntries(Object.entries(c.picks).filter(([k]) => !paths.includes(k.split("\0")[0]))) }));
      return done;
    },

    async ignoreFile(root, path) {
      // anchored at the root, so a file of the same name elsewhere stays tracked
      await ok(root, `Ignore ${path}`, () => api.ignoreAdd(root, `/${path}`));
    },

    async resolveConflict(root, path, side) {
      const word = { ours: "Keep yours", theirs: "Keep theirs", both: "Keep both", mark: "Mark resolved" }[side];
      await ok(root, `${word}: ${path}`, () => api.resolve(root, path, side));
    },

    async resolveConflictText(root, path, text) {
      await ok(root, `Mark resolved: ${path}`, () => api.resolveWith(root, path, text));
    },

    async continueOp(root) {
      const op = get().repos[root]?.snap?.op ?? "merge";
      await ok(root, op === "rebase" ? "Continue the rebase" : `Finish the ${op}`, () => api.opContinue(root));
    },

    async abortOp(root) {
      const op = get().repos[root]?.snap?.op ?? "merge";
      await ok(root, `Cancel the ${op}`, () => api.opAbort(root));
    },
  };
};
