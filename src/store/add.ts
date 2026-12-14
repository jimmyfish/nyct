// Add a repository: a drop on the window or Open folder probes the folders, plans what lands (lib/addPlan) and opens
// the Add dialog (State.addFlow): the ask for one submodule, the form for one repository, the list for several.
// Nothing is written until commitAdd: then each repository's alias and colour go on Home's list, its identity into its
// own config (through act), and it opens in a tab. A Home tile's menu comes here too: Edit… opens the same form on a
// repository already on the list (saved without opening it), Remove from Home forgets it, Find the folder moves it.
import { open as pickFolder } from "@tauri-apps/plugin-dialog";
import { api, errText } from "../lib/api";
import { planAdd, type AddItem } from "../lib/addPlan";
import { basename } from "../lib/platform";
import { forget, relocate } from "../lib/recent";
import { colourOf, nameOf, projColor, type Recent } from "../lib/repoLook";
import type { Probe } from "../types";
import { RECENT_MAX } from "./repos";
import type { AddFlow, Get, Slice } from "./types";

export type AddActions = {
  /** probes the paths and plans the add: no repository in them is a warn notice; one submodule asks which one; one
   *  repository opens the form; several the list, every one ticked. Each item's own identity is read first */
  startAdd: (paths: string[], via: "drop" | "pick") => Promise<void>;
  /** what the folders dragged over the window hold, for the overlay; null when the drag leaves or drops */
  setDragOver: (p: Probe[] | null) => void;
  /** the ask: "self" goes on to the form with the submodule, "parent" with its superproject (probed again). In the
   *  list: sets items[index].pick */
  pickSub: (pick: "self" | "parent", index?: number) => Promise<void>;
  /** changes the form's item (index undefined; in the list's review, the item reviewed) or the list's items[index] */
  updateItem: (patch: Partial<AddItem>, index?: number) => void;
  setTicked: (index: number, on: boolean) => void;
  /** opens the form over the list for items[index]; null goes back to the list. Saves nothing */
  reviewItem: (index: number | null) => void;
  /** adds the form's item, or the list's ticked ones, in order: alias and colour on Home's list, the identity, then
   *  each opens in a tab (the last ends active). The dialog closes; the workspace is saved */
  commitAdd: () => Promise<void>;
  cancelAdd: () => void;
  /** a Home tile's Edit…: the form (edit) on root's entry, its alias, colour and own identity read first. A folder that
   *  is gone still opens, with no branch, remote or identity: only the name and colour change. commitAdd saves it
   *  without opening a tab */
  editRepo: (root: string) => Promise<void>;
  /** a Home tile's Remove from Home: root leaves Home's list and its tab closes, if it is open. The folder stays; the
   *  workspace is saved */
  forgetRepo: (root: string) => void;
  /** a Home tile's Find the folder…: picks the folder the repository went to. No repository in it is a warn notice;
   *  else root's entry moves there (alias and colour kept), a tab open at root closes, the workspace is saved and the
   *  repository opens from its new place */
  relocateRepo: (root: string) => Promise<void>;
};

/** the item with the repository's own identity, when it has one (scope "local") */
async function withIdentity(item: AddItem): Promise<AddItem> {
  try {
    const id = await api.identity(item.root);
    if (id.scope === "local" && (id.name || id.email)) {
      return { ...item, identity: { name: id.name ?? "", email: id.email ?? "" }, ownBefore: true };
    }
  } catch {
    // unreadable: the form starts on the global identity
  }
  return item;
}

/** an identity worth writing: both fields filled */
const filled = (id: AddItem["identity"]): id is { name: string; email: string } => !!id && !!id.name.trim() && !!id.email.trim();

/** stores alias and colour on root's entry in Home's list; a missing entry is created first in the list. "" alias and
 *  the hashed colour are left out, so the folder name and the hash apply */
function lookOnRecent(recent: Recent[], root: string, name: string, alias: string, colour: number): Recent[] {
  const look = (r: Recent): Recent => {
    const next: Recent = { ...r };
    if (alias.trim()) next.alias = alias.trim();
    else delete next.alias;
    if (colour !== projColor(root)) next.colour = colour;
    else delete next.colour;
    return next;
  };
  const at = recent.findIndex((r) => r.root === root);
  if (at >= 0) return recent.map((r, i) => (i === at ? look(r) : r));
  return [look({ root, name, at: Math.floor(Date.now() / 1000) }), ...recent].slice(0, RECENT_MAX);
}

/** what one item adds: its root, the parent to open it under, and its look. A list row picked as "parent" adds the
 *  superproject; the alias and colour carry over only when they were changed from the submodule's own */
function target(get: Get, item: AddItem) {
  if (item.pick === "parent" && item.parent) {
    const recent = get().workspace.recent;
    const own = recent.find((r) => r.root === item.root);
    const theirs = recent.find((r) => r.root === item.parent);
    const parent = item.parent;
    return {
      root: parent,
      name: basename(parent) || parent,
      under: undefined,
      alias: item.alias !== (own?.alias ?? "") ? item.alias : (theirs?.alias ?? ""),
      colour: item.colour !== colourOf(recent, item.root) ? item.colour : colourOf(recent, parent),
      // the identity was read for the submodule: a filled one is written to the superproject, none is never unset there
      identity: item.identity,
      ownBefore: false,
    };
  }
  return { root: item.root, name: item.name, under: item.parent ?? undefined, alias: item.alias, colour: item.colour, identity: item.identity, ownBefore: item.ownBefore };
}

export const addActions: Slice<AddActions> = (set, get) => {
  const setFlow = (addFlow: AddFlow | null) => set({ addFlow });

  return {
    startAdd: async (paths, via) => {
      if (!paths.length) return;
      let probes: Probe[];
      try {
        probes = await api.probe(paths);
      } catch (e) {
        get().notify({ tone: "error", text: "Couldn't read the folders", detail: errText(e) });
        return;
      }
      const plan = planAdd(probes, get().workspace.recent);
      if (!plan.items.length) {
        const text =
          paths.length === 1 ? `${basename(paths[0].replace(/[\\/]+$/, "")) || paths[0]} has no Git repository in it` : "None of these folders has a Git repository in it";
        get().notify({ tone: "warn", text });
        return;
      }
      const items = await Promise.all(plan.items.map(withIdentity));
      if (items.length === 1) {
        const item = items[0];
        setFlow(item.parent ? { step: "ask", item, via } : { step: "form", item, via });
        return;
      }
      setFlow({ step: "list", items, ticked: items.map(() => true), leftOut: plan.leftOut, review: null });
    },

    setDragOver: (p) => set({ dragOver: p }),

    pickSub: async (pick, index) => {
      const flow = get().addFlow;
      if (!flow) return;
      if (flow.step === "list") {
        if (index === undefined || !flow.items[index]) return;
        setFlow({ ...flow, items: flow.items.map((it, i) => (i === index ? { ...it, pick } : it)) });
        return;
      }
      if (flow.step !== "ask") return;
      const { item, via } = flow;
      if (pick === "self" || !item.parent) {
        setFlow({ step: "form", item: { ...item, pick: "self" }, via });
        return;
      }
      let probes: Probe[];
      try {
        probes = await api.probe([item.parent]);
      } catch (e) {
        get().notify({ tone: "error", text: `Couldn't read ${basename(item.parent) || item.parent}`, detail: errText(e) });
        return;
      }
      const parent = planAdd(probes, get().workspace.recent).items[0];
      if (!parent) {
        get().notify({ tone: "warn", text: `${basename(item.parent) || item.parent} has no Git repository in it` });
        return;
      }
      const next = await withIdentity(parent);
      // the dialog may have been cancelled or replaced while reading
      if (get().addFlow !== flow) return;
      setFlow({ step: "form", item: next, via });
    },

    updateItem: (patch, index) => {
      const flow = get().addFlow;
      if (!flow) return;
      if (flow.step === "list") {
        const at = index ?? flow.review;
        if (at === null || !flow.items[at]) return;
        setFlow({ ...flow, items: flow.items.map((it, i) => (i === at ? { ...it, ...patch } : it)) });
        return;
      }
      setFlow({ ...flow, item: { ...flow.item, ...patch } });
    },

    setTicked: (index, on) => {
      const flow = get().addFlow;
      if (flow?.step !== "list" || index < 0 || index >= flow.ticked.length) return;
      setFlow({ ...flow, ticked: flow.ticked.map((t, i) => (i === index ? on : t)) });
    },

    reviewItem: (index) => {
      const flow = get().addFlow;
      if (flow?.step !== "list") return;
      setFlow({ ...flow, review: index !== null && flow.items[index] ? index : null });
    },

    commitAdd: async () => {
      const flow = get().addFlow;
      if (!flow || flow.step === "ask") return;
      const items = flow.step === "form" ? [flow.item] : flow.items.filter((_, i) => flow.ticked[i]);
      // an edit only stores: the repository is not opened
      const edit = flow.step === "form" && !!flow.edit;
      setFlow(null);
      // two rows can resolve to the same superproject: it is added once, with the first row's look
      const seen = new Set<string>();
      const targets = items.map((it) => target(get, it)).filter((t) => !seen.has(t.root) && !!seen.add(t.root));
      for (const t of targets) {
        set((st) => ({ workspace: { ...st.workspace, recent: lookOnRecent(st.workspace.recent, t.root, t.name, t.alias, t.colour) } }));
        if (filled(t.identity)) {
          const { name, email } = t.identity;
          const sign = await api.identity(t.root).then((id) => id.sign, () => false);
          await get().act(t.root, `Set the identity of ${t.name}`, () => api.setIdentity(t.root, name.trim(), email.trim(), sign));
        } else if (t.ownBefore) {
          await get().act(t.root, `Use the global identity in ${t.name}`, () => api.unsetRepoIdentity(t.root));
        }
        if (!edit) await get().openRepo(t.root, t.under);
      }
      get().saveWorkspace();
    },

    cancelAdd: () => setFlow(null),

    editRepo: async (root) => {
      const recent = get().workspace.recent;
      const entry = recent.find((r) => r.root === root);
      let probe: Probe | undefined;
      try {
        probe = (await api.probe([root]))[0];
      } catch {
        // unreadable: treated as gone
      }
      const found = probe?.root ? planAdd([probe], recent).items[0] : undefined;
      let item: AddItem;
      if (found) {
        // the probe may spell the root differently (a symlink): the entry's root is the one stored
        item = await withIdentity({ ...found, root, known: !!entry, inside: null });
      } else {
        if (!entry) return;
        item = {
          root,
          name: entry.name,
          parent: null,
          pick: "self",
          branch: null,
          remote: null,
          submodules: false,
          known: true,
          alias: entry.alias ?? "",
          colour: colourOf(recent, root),
          identity: null,
          ownBefore: false,
          inside: null,
        };
      }
      setFlow({ step: "form", item, via: "pick", edit: true });
    },

    forgetRepo: (root) => {
      set((st) => ({ workspace: { ...st.workspace, recent: forget(st.workspace.recent, root) } }));
      if (get().workspace.tabs.some((t) => t.root === root)) get().closeTab(root);
      get().saveWorkspace();
    },

    relocateRepo: async (root) => {
      const recent = get().workspace.recent;
      const name = nameOf(recent, root, recent.find((r) => r.root === root)?.name ?? (basename(root) || root));
      const picked = await pickFolder({ directory: true, multiple: false, title: `Find ${name}` }).catch(() => null);
      if (typeof picked !== "string" || !picked) return;
      let probe: Probe | undefined;
      try {
        probe = (await api.probe([picked]))[0];
      } catch (e) {
        get().notify({ tone: "error", text: `Couldn't read ${basename(picked) || picked}`, detail: errText(e) });
        return;
      }
      if (!probe?.root) {
        get().notify({ tone: "warn", text: `${basename(picked.replace(/[\\/]+$/, "")) || picked} has no Git repository in it` });
        return;
      }
      const to = probe.root;
      set((st) => ({ workspace: { ...st.workspace, recent: relocate(st.workspace.recent, root, to, basename(to) || to) } }));
      if (get().workspace.tabs.some((t) => t.root === root)) get().closeTab(root);
      get().saveWorkspace();
      await get().openRepo(to, probe.parent ?? undefined);
    },
  };
};
