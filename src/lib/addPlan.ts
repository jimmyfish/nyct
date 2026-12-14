// What an add (a drop on the window, or Open folder) will add: the repositories found in the dropped folders, each
// prefilled from Home's list, and the folders that held none. Pure: no store, no DOM.
import type { Probe } from "../types";
import { basename } from "./platform";
import { colourOf, type Recent } from "./repoLook";

export type AddItem = {
  root: string;
  /** the folder name of root */
  name: string;
  /** the superproject's root when root is a submodule */
  parent: string | null;
  /** for a submodule: add itself, or its parent; "self" otherwise */
  pick: "self" | "parent";
  branch: string | null;
  remote: string | null;
  submodules: boolean;
  /** already on Home's list */
  known: boolean;
  /** "" shows the folder name; prefilled from Home's list */
  alias: string;
  /** a --proj-N tint, prefilled with colourOf */
  colour: number;
  /** null: the global identity */
  identity: { name: string; email: string } | null;
  /** had a repository-local identity when the dialog opened (filled in by the store) */
  ownBefore: boolean;
  /** the dropped folder relative to root ("src"), when it was a folder inside root (for the "Found in the drop." note), else null */
  inside: string | null;
};

/** leftOut: the dropped paths with no repository in them */
export type AddPlan = { items: AddItem[]; leftOut: string[] };

/** a path compared as written: forward slashes, no trailing one */
const norm = (p: string) => {
  const s = p.replace(/\\/g, "/");
  return s.length > 1 ? s.replace(/\/+$/, "") : s;
};

/** one item per repository, in drop order; two paths in the same repository give one item (the first path's) */
export function planAdd(probes: Probe[], recent: Recent[]): AddPlan {
  const items: AddItem[] = [];
  const leftOut: string[] = [];
  const seen = new Set<string>();
  for (const p of probes) {
    if (!p.root) {
      leftOut.push(p.path);
      continue;
    }
    if (seen.has(p.root)) continue;
    seen.add(p.root);
    const entry = recent.find((r) => r.root === p.root);
    const root = norm(p.root);
    items.push({
      root: p.root,
      name: basename(root) || p.root,
      parent: p.parent,
      pick: "self",
      branch: p.branch,
      remote: p.remote,
      submodules: p.submodules,
      known: !!entry,
      alias: entry?.alias ?? "",
      colour: colourOf(recent, p.root),
      identity: null,
      ownBefore: false,
      inside: p.inside,
    });
  }
  return { items, leftOut };
}
