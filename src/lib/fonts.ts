import { api } from "./api";
import type { FontList } from "../types";

let cached: Promise<FontList> | undefined;

/** Installed font families from the OS, scanned once per app run. Empty lists outside Tauri or on failure. */
export function systemFonts(): Promise<FontList> {
  cached ??= api.listFonts().catch(() => {
    cached = undefined; // allow a retry next time
    return { all: [], mono: [] };
  });
  return cached;
}

/** Fallback suggestions when the system font list is unavailable (browser dev build). */
export const UI_FONTS = ["SF Pro", "Helvetica Neue", "Avenir Next", "Inter", "Georgia"];
export const MONO_FONTS = ["SF Mono", "Menlo", "Monaco", "Courier New", "JetBrains Mono"];

/** The system stacks: after a chosen family, and alone for the default. tokens.css starts from the same two. */
export const UI_FALLBACK = 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
export const MONO_FALLBACK = "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";

/** A family picked in Settings ("JetBrains Mono") becomes a quoted stack with system fallbacks; a full stack is used as is. */
export function stack(font: string | undefined, fallback: string): string | undefined {
  const f = font?.trim();
  if (!f) return undefined;
  return f.includes(",") ? f : `"${f.replace(/"/g, "")}", ${fallback}`;
}

/** A family as a CSS font-family value for a menu row or a trigger: the family quoted, then the generic fallback. */
export const face = (f: string, mono: boolean) => `"${f.replace(/"/g, "")}", ${mono ? "monospace" : "sans-serif"}`;
