// The nyct terminal command (`nyct .` opens the repository you are in): off until installed, as VS Code's `code` is.
// Settings > Tools and the Actions box both read and change it through this store.
import { create } from "zustand";
import type { Cli } from "../types";
import { api, errText } from "./api";

type CliStore = {
  /** null until read */
  cli: Cli | null;
  /** an install or a remove is running (macOS is asking for the password) */
  busy: boolean;
  /** why the last install or remove failed, for Settings' note */
  error: string | null;
  load: () => Promise<void>;
  /** replace: overwrite another program called nyct. Resolves whether it worked */
  install: (replace?: boolean) => Promise<boolean>;
  remove: () => Promise<boolean>;
};

/** the Rust error as Settings says it; "cancelled" is the password prompt's Cancel */
const why = (e: unknown) => {
  const t = errText(e);
  return t === "cancelled" ? "the password prompt was cancelled" : t;
};

export const useCli = create<CliStore>()((set, get) => {
  const run = async (fn: () => Promise<Cli>) => {
    set({ busy: true, error: null });
    try {
      set({ cli: await fn(), busy: false });
      return true;
    } catch (e) {
      set({ busy: false, error: why(e) });
      await get().load();
      return false;
    }
  };
  return {
    cli: null,
    busy: false,
    error: null,
    load: async () => {
      try {
        set({ cli: await api.cliStatus() });
      } catch {
        // unknown stays unknown: the row reads as off
      }
    },
    install: (replace = false) => run(() => api.cliInstall(replace)),
    remove: () => run(() => api.cliRemove()),
  };
});
