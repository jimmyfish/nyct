// The native menu (lib.rs builds it; each item's id comes here as a "menu" event) mapped to what the window does.
// Items about a repository act on the active tab and do nothing on Home.
import { listen } from "@tauri-apps/api/event";
import { dialogOpen } from "../components/Dialog";
import { useSidebar } from "../components/RepoBar";
import { useStore } from "../store";
import type { View } from "../store/types";
import { useActions } from "./actions";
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

/** listens to the native menu; returns the unlisten */
export function listenMenu(): () => void {
  const off = listen<string>("menu", (e) => runMenu(e.payload));
  return () => void off.then((f) => f());
}
