// Home's list changed from a tile's menu: Remove from Home forgets an entry, Find the folder moves one to where the
// repository went. Pure: no store, no DOM.
import type { Recent } from "./repoLook";

/** the list without root's entry */
export function forget(recent: Recent[], root: string): Recent[] {
  return recent.filter((r) => r.root !== root);
}

/** from's entry moved to `to`, in place, named name; its alias, colour and time are kept. An entry already at `to` is
 *  dropped (from's wins). from not on the list: the list unchanged */
export function relocate(recent: Recent[], from: string, to: string, name: string): Recent[] {
  if (!recent.some((r) => r.root === from)) return recent;
  return recent.filter((r) => r.root !== to || r.root === from).map((r) => (r.root === from ? { ...r, root: to, name } : r));
}
