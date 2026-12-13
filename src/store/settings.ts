// Settings: settings.toml read once at start, merged over DEFAULT_SETTINGS, and written back a moment after the last
// change (a drag through font sizes or a typed summary length saves once, not per step).
import { api, errText } from "../lib/api";
import { DEFAULT_SETTINGS, type Settings } from "../types";
import type { Slice } from "./types";

export type SettingsActions = {
  /** settings.toml over DEFAULT_SETTINGS; a missing or unreadable file leaves the defaults */
  loadSettings: () => Promise<void>;
  /** an immutable update; the store changes now, the file a moment later */
  setSettings: (patch: (s: Settings) => Settings) => void;
};

const SAVE_DELAY = 400;

/** each section of the saved file over its defaults, so a key added in a later version gets its default */
export function mergeSettings(saved: Partial<Settings> | null | undefined): Settings {
  const out = { ...DEFAULT_SETTINGS } as Record<string, unknown>;
  for (const [k, def] of Object.entries(DEFAULT_SETTINGS)) {
    const v = (saved as Record<string, unknown> | null | undefined)?.[k];
    if (v === undefined || v === null) continue;
    if (typeof def === "object" && def !== null) {
      if (typeof v === "object" && !Array.isArray(v)) out[k] = { ...def, ...(v as object) };
    } else if (typeof v === typeof def) out[k] = v;
  }
  return out as Settings;
}

export const settingsActions: Slice<SettingsActions> = (set, get) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    loadSettings: async () => {
      try {
        set({ settings: mergeSettings(await api.loadSettings()) });
      } catch (e) {
        get().notify({ tone: "error", text: "Couldn't read your settings, so nyct uses its defaults", detail: errText(e) });
      }
    },
    setSettings: (patch) => {
      set({ settings: patch(get().settings) });
      clearTimeout(timer);
      timer = setTimeout(() => {
        api.saveSettings(get().settings).catch((e) => get().notify({ tone: "error", text: "Couldn't save your settings", detail: errText(e) }));
      }, SAVE_DELAY);
    },
  };
};
