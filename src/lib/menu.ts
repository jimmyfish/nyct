// The native menu (lib.rs builds it; each item's id comes here as a "menu" event) mapped to what the window does.
// Items about a repository act on the active tab and do nothing on Home.
import { listen } from "@tauri-apps/api/event";
import { dialogOpen } from "../components/Dialog";
import { useSidebar } from "../components/RepoBar";
import { useStore } from "../store";
import type { View } from "../store/types";
import { useActions } from "./actions";
import { useCli } from "./cli";
import { api } from "./api";

/** what a menu id does; exported for the keys App handles itself */
export function runMenu(id: string) {
  const st = useStore.getState();
  // Actions (⌘⇧P): the same key again closes the box; it opens on Home too, but never over another dialog
  if (id === "actions") {
    const a = useActions.getState();
    if (a.open) a.hide();
    else if (!st.dialog && !st.settingsOpen && !dialogOpen()) a.show();
    return;
  }
  // a dialog in front keeps the keys: nothing opens behind it or over it
  if ((st.dialog || st.settingsOpen || dialogOpen()) && id !== "refresh") return;
  if (id === "open") {
    void st.openFolder();
    return;
  }
  if (id === "settings") {
    st.openSettings();
    return;
  }
  if (id === "cli-install" || id === "cli-remove") {
    void runCli(id);
    return;
  }
  const root = st.active;
  const repo = root === "home" ? undefined : st.repos[root];
  if (!repo) return;
  const view = (v: View) => st.setView(root, v);
  // the branch picked under Branches, for the items that act on "a branch"; their dialog asks when there is none
  const picked = repo.branches.selected ?? undefined;
  switch (id) {
    case "changes":
    case "history":
    case "graph":
      view(id);
      break;
    case "log":
      st.toggleLog();
      break;
    case "branches":
      view("branches");
      break;
    case "sidebar":
      useSidebar.getState().toggle();
      break;
    case "branch":
      st.openDialog("switch-branch");
      break;
    case "filter":
      // History's search field takes the focus when it hears this (HistoryPane); on Graph, Graph's does (GraphPane)
      if (repo.view !== "graph") view("history");
      requestAnimationFrame(() => window.dispatchEvent(new CustomEvent("nyct:filter")));
      break;
    case "refresh":
      void st.refresh(root, true);
      break;
    case "new-branch":
      st.openDialog("new-branch");
      break;
    case "merge":
    case "rebase":
    case "delete-branch":
      view("branches");
      st.openDialog(id, picked);
      break;
    case "fetch":
      void st.fetch(root);
      break;
    case "pull":
      // a git write is running (a push, a pull): wait for it, as the disabled buttons do
      if (!st.busy) void st.pull(root);
      break;
    case "push":
      if (!st.busy) void st.push(root);
      break;
    case "tags":
      void st.act(root, "Push tags", () => api.pushTags(root));
      break;
    case "commit":
      // the commit line is the Changes pane's: it commits when it hears this; elsewhere, go to Changes first
      if (repo.view === "changes") window.dispatchEvent(new CustomEvent("nyct:commit"));
      else view("changes");
      break;
    case "undo-commit":
      // the changes slice's undo also brings the message back as the draft
      void st.undoLastCommit(root);
      break;
    case "stash":
      st.openDialog("stash");
      break;
  }
}

/** Install or Remove the nyct command, from Actions. Another program called nyct is never replaced from here:
 *  Settings > Tools asks first and names it. */
async function runCli(id: "cli-install" | "cli-remove") {
  const cli = useCli.getState();
  const notify = useStore.getState().notify;
  if (id === "cli-remove") {
    // listed always, as Install is: with nothing of nyct's there it says so instead of failing
    await cli.load();
    const now = useCli.getState().cli;
    if (now?.state === "off") {
      notify({ tone: "ok", text: "The nyct command isn't installed" });
      return;
    }
    if (now?.state === "taken") {
      notify({ tone: "warn", text: "The nyct command isn't installed", detail: `${now.path} belongs to another program, so it stays.` });
      return;
    }
    if (await cli.remove()) notify({ tone: "ok", text: "Uninstalled the nyct command" });
    else notify({ tone: "error", text: "Couldn't uninstall the nyct command", detail: useCli.getState().error ?? undefined });
    return;
  }
  await cli.load();
  if (useCli.getState().cli?.state === "on") {
    notify({ tone: "ok", text: "The nyct command is already installed" });
    return;
  }
  if (useCli.getState().cli?.state === "taken") {
    useStore.getState().openSettings("tools");
    return;
  }
  if (await cli.install()) {
    notify({ tone: "ok", text: "Installed: nyct . opens the repository you are in" });
    return;
  }
  // it was taken after all (found while installing): Settings says what is there and offers Replace
  if (useCli.getState().cli?.state === "taken") useStore.getState().openSettings("tools");
  else notify({ tone: "error", text: "Couldn't install the nyct command", detail: useCli.getState().error ?? undefined });
}

/** listens to the native menu; returns the unlisten */
export function listenMenu(): () => void {
  const off = listen<string>("menu", (e) => runMenu(e.payload));
  return () => void off.then((f) => f());
}
