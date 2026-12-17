// How a repository looks wherever it shows (Home tiles, tabs, the Add dialog): its colour, the name it goes by and its
// icon. Pure: no store, no DOM. The colour and name come from Home's list when the Add dialog stored them there.
import type { CSSProperties } from "react";
import type { IconName } from "../components/Icon";
import type { Workspace } from "../types";
import { hostLogo } from "./host";

/** a repository's colour, one of the eight project tints, the same every time for the same folder */
export function projColor(root: string): number {
  let h = 0;
  for (let i = 0; i < root.length; i++) h = (h * 31 + root.charCodeAt(i)) >>> 0;
  return (h % 8) + 1;
}

/** ypacapy's eight colours in the picker's order; id is the N of --proj-N */
export const COLOURS: { id: number; name: string }[] = [
  { id: 5, name: "Turquoise" },
  { id: 2, name: "Emerald" },
  { id: 7, name: "Sunflower" },
  { id: 3, name: "Carrot" },
  { id: 6, name: "Alizarin" },
  { id: 1, name: "River" },
  { id: 8, name: "Asphalt" },
  { id: 4, name: "Amethyst" },
];

/** one entry of Home's list */
export type Recent = Workspace["recent"][number];

/** the colour stored for this repository, else the one hashed from its root */
export function colourOf(recent: Recent[], root: string): number {
  return recent.find((r) => r.root === root)?.colour ?? projColor(root);
}

/** the alias stored for this repository, else fallback (its folder name, usually) */
export function nameOf(recent: Recent[], root: string, fallback: string): string {
  return recent.find((r) => r.root === root)?.alias || fallback;
}

/** the style that tints a tile or tab with colour n */
export function tint(n: number): CSSProperties {
  return { "--fg": `var(--proj-${n}-fg)`, "--bg": `var(--proj-${n}-bg)` } as CSSProperties;
}

/** a submodule draws "tree-structure"; any other repository its main remote's host logo, else "plugs-connected" when it holds
 *  submodules, else "folder-git-2" */
export function repoIcon(o: { sub: boolean; remote?: string | null; holder?: boolean }): IconName {
  if (o.sub) return "tree-structure";
  return (o.remote ? hostLogo(o.remote) : null) ?? (o.holder ? "plugs-connected" : "folder-git-2");
}
