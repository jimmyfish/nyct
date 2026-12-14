// A pull or merge git refused before it started, because it would overwrite files you have edited:
//   error: Your local changes to the following files would be overwritten by merge:
//   	README.md
//   Please commit your changes or stash them before you merge.
//   Aborting
// (or "The following untracked working tree files would be overwritten by merge:"). Nothing was merged, so this is
// not a conflict: the BlockedByEdits dialog offers to stash or discard those files, then runs the pull or merge again.

/** what was blocked: a pull, or a merge of branch into the current one */
export type Blocked = { op: "pull" | "merge"; branch?: string; files: string[] };

const HEAD = /(?:local changes to the following files|untracked working tree files) would be overwritten by (?:merge|checkout):/;

/** The files git names when it refuses for this reason, in its order and without repeats; null for any other error. */
export function blockedFiles(err: string): string[] | null {
  const lines = err.split("\n");
  const files: string[] = [];
  let inList = false;
  for (const l of lines) {
    if (HEAD.test(l)) {
      inList = true;
      continue;
    }
    if (!inList) continue;
    // git indents each path with a tab; the first line that isn't indented ends the list
    if (/^\s+\S/.test(l)) {
      const f = l.trim();
      if (!files.includes(f)) files.push(f);
    } else inList = false;
  }
  return files.length ? files : null;
}
