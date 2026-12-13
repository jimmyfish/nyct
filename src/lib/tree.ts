// Slash-separated names as a tree, the way the sidebars draw them: changed files by folder, branches by prefix
// (feat/, fix/). Ported from the preview's pathTree (.hallmark/build/kit.mjs).

export type TreeEntry<T> =
  | {
      folder: true;
      /** what the row shows: the folder's name, or several joined ("src/export") when each held only the next */
      name: string;
      /** the folder's full path, "src/export": the key for opening and closing it */
      path: string;
      /** the path of the folder it sits in, "" at the top */
      in: string;
      depth: number;
      /** how many leaves sit anywhere under it */
      count: number;
    }
  | { folder: false; name: string; in: string; depth: number; item: T };

type Node<T> = { dirs: Map<string, Node<T>>; leaves: T[] };

const baseOf = (p: string) => p.slice(p.lastIndexOf("/") + 1);

/** The items as tree rows, in drawing order: in each folder its folders first, then its leaves, each by name. A folder
 *  holding only one folder and nothing else joins it into one row, so deep paths stay short. */
export function pathTree<T>(items: readonly T[], key: (x: T) => string): TreeEntry<T>[] {
  const node = (): Node<T> => ({ dirs: new Map(), leaves: [] });
  const root = node();
  for (const it of items) {
    const parts = key(it).split("/");
    let n = root;
    for (const p of parts.slice(0, -1)) {
      let next = n.dirs.get(p);
      if (!next) {
        next = node();
        n.dirs.set(p, next);
      }
      n = next;
    }
    n.leaves.push(it);
  }
  const count = (n: Node<T>): number => n.leaves.length + [...n.dirs.values()].reduce((a, d) => a + count(d), 0);
  const out: TreeEntry<T>[] = [];
  const walk = (n: Node<T>, prefix: string, depth: number) => {
    for (const [name, first] of [...n.dirs].sort(([a], [b]) => a.localeCompare(b))) {
      let label = name;
      let path = prefix ? `${prefix}/${name}` : name;
      let d = first;
      while (!d.leaves.length && d.dirs.size === 1) {
        const [[k, v]] = [...d.dirs];
        label += `/${k}`;
        path += `/${k}`;
        d = v;
      }
      out.push({ folder: true, name: label, path, in: prefix, depth, count: count(d) });
      walk(d, path, depth + 1);
    }
    for (const it of [...n.leaves].sort((a, b) => baseOf(key(a)).localeCompare(baseOf(key(b))))) {
      out.push({ folder: false, name: baseOf(key(it)), in: prefix, depth, item: it });
    }
  };
  walk(root, "", 0);
  return out;
}

/** true when a row that sits in folder `at` is under folder `f` (in it, or in a folder inside it) */
export const isUnder = (at: string, f: string) => at === f || at.startsWith(`${f}/`);

/** the rows to draw: those under a closed folder are left out (a closed folder's own row stays) */
export function openRows<T>(rows: readonly TreeEntry<T>[], closed: ReadonlySet<string>): TreeEntry<T>[] {
  if (!closed.size) return [...rows];
  const shut = [...closed];
  return rows.filter((r) => !shut.some((f) => isUnder(r.in, f)));
}
