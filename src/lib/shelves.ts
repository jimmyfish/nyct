// Home's shelves: the repositories grouped by the folder they sit in, in the order they come (workspace.recent, newest first).

/** the folder a repository sits in: root without its last segment; "/" for a root at the top. Accepts / and \ */
export function folderOf(root: string): string {
  return root.replace(/[\\/]+[^\\/]+[\\/]*$/, "") || "/";
}

export type Shelf<T> = { folder: string; items: T[] };

/** groups by folderOf(item.root), shelves in order of first appearance, items keep their order */
export function shelvesOf<T extends { root: string }>(items: T[]): Shelf<T>[] {
  const out = new Map<string, Shelf<T>>();
  for (const it of items) {
    const folder = folderOf(it.root);
    let s = out.get(folder);
    if (!s) {
      s = { folder, items: [] };
      out.set(folder, s);
    }
    s.items.push(it);
  }
  return [...out.values()];
}
