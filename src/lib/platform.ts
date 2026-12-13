// The OS the app runs on, and the small differences that follow from it: the shortcut modifier
// (⌘ on macOS, Ctrl on Windows and Linux), how a shortcut is written, and the words for the file manager.
// ypacapy's lib/platform.ts, with nyct's words.

export type Os = "mac" | "windows" | "linux";

/** The OS from a user agent string: Mac → mac, Windows → windows, anything else → linux. */
export function detectOs(ua: string): Os {
  if (/Mac/.test(ua)) return "mac";
  if (/Windows/.test(ua)) return "windows";
  return "linux";
}

export const OS: Os = detectOs(typeof navigator === "undefined" ? "" : navigator.userAgent);
export const isMac: boolean = OS === "mac";

/** The primary shortcut modifier: ⌘ on macOS, Ctrl on Windows/Linux. */
export function isMod(e: { metaKey: boolean; ctrlKey: boolean }, os: Os = OS): boolean {
  return os === "mac" ? e.metaKey : e.ctrlKey;
}

/** The other one, for handlers that reject it: Ctrl on macOS, Meta(Win/Super) elsewhere. */
export function isOtherMod(e: { metaKey: boolean; ctrlKey: boolean }, os: Os = OS): boolean {
  return os === "mac" ? e.ctrlKey : e.metaKey;
}

const MODS: Record<string, "Ctrl" | "Alt" | "Shift"> = { "⌘": "Ctrl", "⌃": "Ctrl", "⌥": "Alt", "⇧": "Shift" };
const KEYS: Record<string, string> = { "↵": "Enter", "⌫": "Backspace" };
const ORDER = ["Ctrl", "Alt", "Shift"] as const;

/** Same as keyLabel, as parts for <kbd> rendering: mac → one part per char; else ["Ctrl","Shift","Enter"]. */
export function keyParts(glyphs: string, os: Os = OS): string[] {
  const chars = [...glyphs];
  if (os === "mac") return chars;
  const mods = new Set<string>();
  const keys: string[] = [];
  for (const c of chars) {
    if (MODS[c]) mods.add(MODS[c]);
    else keys.push(KEYS[c] ?? c);
  }
  return [...ORDER.filter((m) => mods.has(m)), ...keys];
}

/** Mac glyph label → platform label. mac: unchanged. else: "⇧⌘P" → "Ctrl+Shift+P", "⌘," → "Ctrl+,". */
export function keyLabel(glyphs: string, os: Os = OS): string {
  return os === "mac" ? glyphs : keyParts(glyphs, os).join("+");
}

const lastSep = (path: string) => Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));

/** Last path segment, splitting on / and \ . */
export function basename(path: string): string {
  return path.slice(lastSep(path) + 1);
}

/** The words that name this OS's things. macOS keeps the preview's words exactly. */
export type OsCopy = {
  /** "this Mac" in a sentence */
  here: string;
  /** Settings' Data pane, in the nav and as its heading */
  dataNav: string;
  /** the menu item that shows a file or the repository in the file manager */
  reveal: string;
};

export function osCopy(os: Os = OS): OsCopy {
  if (os === "windows") return { here: "this PC", dataNav: "Data on this PC", reveal: "Show in Explorer" };
  if (os === "linux") return { here: "this computer", dataNav: "Local data", reveal: "Show in folder" };
  return { here: "this Mac", dataNav: "Data on this Mac", reveal: "Show in Finder" };
}

/** This OS's words, once. */
export const COPY: OsCopy = osCopy();

/** A path under the macOS home folder written from ~, as Settings and Home show it; any other path as it is. */
export const tilde = (p: string) => {
  const m = /^\/Users\/[^/]+(\/.*)?$/.exec(p);
  return m ? `~${m[1] ?? ""}` : p;
};
