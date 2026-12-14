// The tab groups of the title strip: an open superproject's tab followed by the tabs of its open submodules, side by
// side. A submodule whose superproject is not open is a lone tab. Nested submodules join the group of their topmost
// open ancestor (the head). Pure: every function returns a new array (or its input, when nothing changes) and never
// changes its input.
import type { Workspace } from "../types";

export type TabEntry = Workspace["tabs"][number];

/** a run of the strip: a lone tab, or a superproject with its open submodules */
export type TabUnit = { kind: "tab"; tab: TabEntry } | { kind: "group"; head: TabEntry; subs: TabEntry[] };

/** by root: the root of the tab's group head, found by walking parent links while the parent is open. A tab whose
 *  walk loops back on itself is its own head, so a broken chain never hides a tab */
function heads(tabs: TabEntry[]): Map<string, string> {
  const byRoot = new Map(tabs.map((t) => [t.root, t]));
  const out = new Map<string, string>();
  for (const t of tabs) {
    const seen = new Set([t.root]);
    let head = t;
    while (head.parent) {
      const p = byRoot.get(head.parent);
      if (!p) break;
      if (seen.has(p.root)) {
        head = t;
        break;
      }
      seen.add(p.root);
      head = p;
    }
    out.set(t.root, head.root);
  }
  return out;
}

/** the strip's units, left to right. Groups members by their head wherever they sit (each sub joins its head's group
 *  at the head's position, in the order the subs appear in tabs); a superproject with no open submodule is a plain
 *  { kind: "tab" } */
export function groupTabs(tabs: TabEntry[]): TabUnit[] {
  const head = heads(tabs);
  const subs = new Map<string, TabEntry[]>();
  for (const t of tabs) {
    const h = head.get(t.root) as string;
    if (h !== t.root) subs.set(h, [...(subs.get(h) ?? []), t]);
  }
  const units: TabUnit[] = [];
  for (const t of tabs) {
    if (head.get(t.root) !== t.root) continue;
    const s = subs.get(t.root);
    units.push(s ? { kind: "group", head: t, subs: s } : { kind: "tab", tab: t });
  }
  return units;
}

/** the tabs of these units, left to right */
function flatten(units: TabUnit[]): TabEntry[] {
  return units.flatMap((u) => (u.kind === "tab" ? [u.tab] : [u.head, ...u.subs]));
}

/** the first tab of a unit */
const first = (u: TabUnit) => (u.kind === "tab" ? u.tab : u.head);

/** next, or tabs itself when next holds the same entries in the same order */
function keep(tabs: TabEntry[], next: TabEntry[]): TabEntry[] {
  return next.length === tabs.length && next.every((t, i) => t === tabs[i]) ? tabs : next;
}

/** the flat order groupTabs implies: every group's subs right after its head, all else in place. Idempotent; returns
 *  the same array object when nothing changes */
export function normalizeTabs(tabs: TabEntry[]): TabEntry[] {
  return keep(tabs, flatten(groupTabs(tabs)));
}

/** moves root's unit before the tab `before`, or to the end of its scope when before is null (end of the strip for a
 *  top-level unit, end of its group for a submodule). Root is a group head: the whole group moves. Root is a grouped
 *  submodule: before must be another submodule of the same group, or null. Root is top-level: before must be the
 *  first tab of another top-level unit (a lone tab's root or a group head's root), or null. Any broken rule, unknown
 *  root, or before === root returns the input array unchanged (same object). Input is normalized first. */
export function moveTabs(tabs: TabEntry[], root: string, before: string | null): TabEntry[] {
  if (before === root) return tabs;
  const units = groupTabs(tabs);
  // a submodule moves among its group's submodules only
  const group = units.find((u) => u.kind === "group" && u.subs.some((t) => t.root === root));
  if (group && group.kind === "group") {
    const moving = group.subs.find((t) => t.root === root) as TabEntry;
    const rest = group.subs.filter((t) => t !== moving);
    const at = before === null ? rest.length : rest.findIndex((t) => t.root === before);
    if (at < 0) return tabs;
    rest.splice(at, 0, moving);
    return keep(tabs, flatten(units.map((u) => (u === group ? { ...group, subs: rest } : u))));
  }
  // a lone tab or a whole group moves among the top-level units only, never into a group
  const from = units.findIndex((u) => first(u).root === root);
  if (from < 0) return tabs;
  const rest = units.filter((_, i) => i !== from);
  const at = before === null ? rest.length : rest.findIndex((u) => first(u).root === before);
  if (at < 0) return tabs;
  rest.splice(at, 0, units[from]);
  return keep(tabs, flatten(rest));
}

/** the root of the head of the group root's tab is in (root itself for a head), or null when it is in no group */
export function groupHeadOf(tabs: TabEntry[], root: string): string | null {
  const head = heads(tabs);
  const h = head.get(root);
  if (h === undefined) return null;
  if (h !== root) return h;
  // a head only when some other tab is in its group
  for (const [r, of] of head) if (of === root && r !== root) return root;
  return null;
}

/** the roots of the tabs that head a group */
function groupHeads(tabs: TabEntry[]): Set<string> {
  return new Set(groupTabs(tabs).flatMap((u) => (u.kind === "group" ? [u.head.root] : [])));
}

/** the heads of the groups shown collapsed: folded by hand and not the one peeked */
export function collapsedHeads(tabs: TabEntry[], peek: string | null): Set<string> {
  const out = new Set<string>();
  for (const u of groupTabs(tabs)) if (u.kind === "group" && u.head.folded && u.head.root !== peek) out.add(u.head.root);
  return out;
}

/** the focus rule when the active tab goes from `from` to `to` (roots, or "home"): the tabs with folded flags updated
 *  (rule 4) and the new peek (rule 2: to's group head if that group is folded, else null). Returns the same tabs array
 *  when no flag changes. from === to changes nothing: the tabs and peek come back as given */
export function focusGroups(tabs: TabEntry[], from: string, to: string, peek: string | null): { tabs: TabEntry[]; peek: string | null } {
  if (from === to) return { tabs, peek };
  const g = to === "home" ? null : groupHeadOf(tabs, to);
  // a tab outside every group changes no flag, and no group is peeked
  if (g === null) return { tabs, peek: null };
  // every other group collapses and keeps it
  const others = groupHeads(tabs);
  others.delete(g);
  let changed = false;
  const next = tabs.map((t) => {
    if (!others.has(t.root) || t.folded) return t;
    changed = true;
    return { ...t, folded: true };
  });
  const out = changed ? next : tabs;
  const head = out.find((t) => t.root === g);
  return { tabs: out, peek: head?.folded ? g : null };
}

/** folded removed from any tab that does not head a group; the same array when nothing changes */
export function pruneFolded(tabs: TabEntry[]): TabEntry[] {
  if (!tabs.some((t) => t.folded !== undefined)) return tabs;
  const own = groupHeads(tabs);
  let changed = false;
  const next = tabs.map((t) => {
    if (t.folded === undefined || own.has(t.root)) return t;
    changed = true;
    const bare = { ...t };
    delete bare.folded;
    return bare;
  });
  return changed ? next : tabs;
}
