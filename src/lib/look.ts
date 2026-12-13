import type { Settings } from "../types";
import { DEFAULT_SETTINGS } from "../types";
import { BUILTIN, findScheme, isDark, schemeTokens } from "./themes";
import { MONO_FALLBACK, UI_FALLBACK, stack } from "./fonts";

/** What a Settings picker has highlighted, shown until its menu closes: a scheme on the whole app, fonts too. */
export type LookPeek = { scheme?: string; fonts?: Partial<Settings["fonts"]> };

/** whether the Mac is in dark mode now */
export const osDark = () => window.matchMedia("(prefers-color-scheme: dark)").matches;

// the scheme tokens written last time, so a switch back to a built-in (tokens.css itself) takes them all off
let schemeKeys: string[] = [];

/**
 * The look on <html>: Theme picks light or dark (Auto follows the Mac), that slot holds a colour scheme. A built-in
 * scheme is tokens.css under data-theme; any other also writes its tokens inline. Then the two fonts and their sizes,
 * and data-density for compact rows. A default font leaves tokens.css's stack in place; sizes are always written.
 */
export function applyLook(settings: Settings, osDarkNow: boolean, peek?: LookPeek) {
  const root = document.documentElement;
  const style = root.style;
  const { mode } = settings.theme;
  const look = mode === "auto" ? (osDarkNow ? "dark" : "light") : mode;
  const id = peek?.scheme ?? settings.theme[look];
  const sc = findScheme(id);
  for (const k of schemeKeys) style.removeProperty(k);
  schemeKeys = [];
  root.dataset.theme = sc ? (isDark(sc) ? "dark" : "light") : id in BUILTIN ? (BUILTIN[id as keyof typeof BUILTIN].dark ? "dark" : "light") : look;
  if (sc)
    for (const [k, v] of Object.entries(schemeTokens(sc))) {
      style.setProperty(k, v);
      schemeKeys.push(k);
    }

  const f = { ...settings.fonts, ...peek?.fonts };
  const set = (prop: string, v: string | undefined) => (v ? style.setProperty(prop, v) : style.removeProperty(prop));
  set("--font-ui", stack(f.ui, UI_FALLBACK));
  set("--font-mono", stack(f.code, MONO_FALLBACK));
  set("--font-size-ui", `${f.uiSize || DEFAULT_SETTINGS.fonts.uiSize}px`);
  set("--font-size-code", `${f.codeSize || DEFAULT_SETTINGS.fonts.codeSize}px`);

  if (settings.compact) root.dataset.density = "compact";
  else delete root.dataset.density;
}
