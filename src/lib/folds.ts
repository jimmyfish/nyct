// The closed folders and groups of the sidebar trees (Changes and Branches), per repository root. Kept in
// repositories.toml with the rest of the Workspace. Pure: every function returns a new object and never changes its
// input.

/** a sidebar tree that remembers what is closed */
export type FoldTree = "changes" | "branches";

/** by repository root: the closed keys of each tree, unique and sorted; a tree with nothing closed has no key */
export type Folds = Record<string, Partial<Record<FoldTree, string[]>>>;

const TREES: readonly FoldTree[] = ["changes", "branches"];

/** folds with this repository's tree set to these closed keys; nothing closed removes the tree, then an empty root */
export function setFold(folds: Folds, root: string, tree: FoldTree, closed: Iterable<string>): Folds {
  const list = [...new Set(closed)].sort();
  const entry: Partial<Record<FoldTree, string[]>> = { ...folds[root] };
  if (list.length) entry[tree] = list;
  else delete entry[tree];
  const next: Folds = { ...folds };
  if (TREES.some((t) => entry[t]?.length)) next[root] = entry;
  else delete next[root];
  return next;
}

/** only the roots in keep, and only those with something closed */
export function pruneFolds(folds: Folds, keep: Iterable<string>): Folds {
  const roots = new Set(keep);
  const next: Folds = {};
  for (const [root, entry] of Object.entries(folds)) {
    if (!roots.has(root) || !entry) continue;
    const kept: Partial<Record<FoldTree, string[]>> = {};
    for (const t of TREES) {
      const list = entry[t];
      if (Array.isArray(list) && list.length) kept[t] = [...list];
    }
    if (Object.keys(kept).length) next[root] = kept;
  }
  return next;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** folds as read from disk: anything that isn't the expected shape is dropped, never thrown */
export function readFolds(raw: unknown): Folds {
  const next: Folds = {};
  if (!isRecord(raw)) return next;
  for (const [root, entry] of Object.entries(raw)) {
    if (!isRecord(entry)) continue;
    const kept: Partial<Record<FoldTree, string[]>> = {};
    for (const t of TREES) {
      const list = entry[t];
      if (!Array.isArray(list)) continue;
      const strings = list.filter((k): k is string => typeof k === "string");
      if (strings.length) kept[t] = strings;
    }
    if (Object.keys(kept).length) next[root] = kept;
  }
  return next;
}
