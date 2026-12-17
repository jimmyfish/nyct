import "./App.css";
import { listen } from "@tauri-apps/api/event";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent } from "react";
import { Actions } from "./components/Actions";
import { AddRepo } from "./components/AddRepo";
import { BranchDialogs } from "./components/BranchDialogs";
import { BranchesPane } from "./components/BranchesPane";
import { BranchSwitch } from "./components/BranchSwitch";
import { ChangesPane } from "./components/ChangesPane";
import { DiscardDialog } from "./components/DiscardDialog";
import { LogBar, LogDrawer } from "./components/CommandLog";
import { CtxHost } from "./components/CtxHost";
import { dialogOpen } from "./components/Dialog";
import { BlockedByEdits } from "./components/BlockedByEdits";
import { ForcePush } from "./components/ForcePush";
import { GraphPane } from "./components/GraphPane";
import { HistoryPane } from "./components/HistoryPane";
import { Home } from "./components/Home";
import { Icon } from "./components/Icon";
import { Notices } from "./components/Notices";
import { Rail } from "./components/Rail";
import { useSidebar } from "./components/RepoBar";
import { RemoteDialogHost, SettingsModal } from "./components/SettingsModal";
import { StashDialog } from "./components/StashDialog";
import { StashPane } from "./components/StashPane";
import { Strip } from "./components/Strip";
import { SubmodulesPane } from "./components/SubmodulesPane";
import { WorktreeDialogs } from "./components/WorktreeDialogs";
import { WorktreesPane } from "./components/WorktreesPane";
import { api } from "./lib/api";
import { applyLook } from "./lib/look";
import { listenMenu } from "./lib/menu";
import { isMod } from "./lib/platform";
import { useRepo, useStore } from "./store";
import type { RepoState } from "./store/types";

const SIDEBAR_MIN = 220;
const SIDEBAR_MAX = 560;
/** dragging the edge this far below the minimum hides the sidebar */
const SIDEBAR_HIDE_AT = SIDEBAR_MIN - 80;

/** the sidebar's edge is being dragged: it hides and shows at once, without the slide */
let dragging = false;

/** Drag the sidebar's edge: resize between the limits, hide past the minimum, back when dragged out again. ypacapy's. */
function startSideResize(e: ReactMouseEvent) {
  e.preventDefault();
  const x0 = e.clientX;
  const w0 = useSidebar.getState().width;
  const panel = e.currentTarget.parentElement;
  dragging = true;
  panel?.setAttribute("data-drag", "");
  document.body.classList.add("col-resizing");
  const move = (ev: MouseEvent) => {
    const w = w0 + ev.clientX - x0;
    useSidebar.getState().set(w < SIDEBAR_HIDE_AT ? { width: w0, hidden: true } : { width: Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, w)), hidden: false });
  };
  const up = () => {
    window.removeEventListener("mousemove", move);
    window.removeEventListener("mouseup", up);
    document.body.classList.remove("col-resizing");
    panel?.removeAttribute("data-drag");
    dragging = false;
  };
  window.addEventListener("mousemove", move);
  window.addEventListener("mouseup", up);
}

/** a focus right after another refreshes nothing (switching apps back and forth) */
const FOCUS_GAP_MS = 2000;

// StrictMode runs effects twice in dev; the start (settings, tabs, the repository from the command line) runs once
let started = false;
async function start(ready: () => void) {
  if (started) return;
  started = true;
  const st = useStore.getState();
  await st.loadSettings();
  ready();
  await st.loadWorkspace();
  // `nyct <path>` (or NYCT_REPO): the repository that path lies in, its superproject too for a submodule
  const first = await api.initialRepo().catch(() => null);
  if (first) await useStore.getState().openPath(first);
}

/** The pane for the tab's screen. Each draws its sidebar and its work area; the panel holds them and the log bar. */
function Pane({ repo }: { repo: RepoState }) {
  if (!repo.snap) {
    if (repo.error)
      return (
        <main className="work app-state">
          <div className="error-box">
            <Icon name="circle-alert" />
            <strong>Couldn't read {repo.name}</strong>
            <span className="msg">{repo.error}</span>
            <div className="actions">
              <button type="button" className="btn" onClick={() => void useStore.getState().refresh(repo.root, true)}>
                <Icon name="refresh-cw" />
                Try again
              </button>
            </div>
          </div>
        </main>
      );
    return (
      <main className="work app-state">
        <div className="empty">
          <span className="spinner" />
        </div>
      </main>
    );
  }
  switch (repo.view) {
    case "history":
      return <HistoryPane key={repo.root} root={repo.root} />;
    case "graph":
      return <GraphPane key={repo.root} root={repo.root} />;
    case "branches":
      return <BranchesPane key={repo.root} root={repo.root} />;
    case "stashes":
      return <StashPane key={repo.root} root={repo.root} />;
    case "worktrees":
      return <WorktreesPane key={repo.root} root={repo.root} />;
    case "submodules":
      return <SubmodulesPane key={repo.root} root={repo.root} />;
    default:
      return <ChangesPane key={repo.root} root={repo.root} />;
  }
}

export default function App() {
  const [ready, setReady] = useState(false);
  const repo = useRepo();
  const settings = useStore((s) => s.settings);
  const settingsOpen = useStore((s) => s.settingsOpen !== null);
  const fetchMinutes = useStore((s) => s.settings.sync.fetchMinutes);
  const sideHidden = useSidebar((s) => s.hidden);
  const sideWidth = useSidebar((s) => s.width);
  // Hiding or showing the sidebar slides its column (App.css); the sidebar clips its content only while it moves or
  // is hidden, so its resize grip can still reach past the edge. A drag hides it at once (no slide while dragging).
  const [sideMoving, setSideMoving] = useState(false);
  const sideWas = useRef(sideHidden);
  useLayoutEffect(() => {
    if (sideWas.current === sideHidden) return;
    sideWas.current = sideHidden;
    if (dragging || matchMedia("(prefers-reduced-motion: reduce)").matches) return setSideMoving(false);
    setSideMoving(true);
    const t = setTimeout(() => setSideMoving(false), 260);
    return () => clearTimeout(t);
  }, [sideHidden]);
  const [osDark, setOsDark] = useState(() => window.matchMedia("(prefers-color-scheme: dark)").matches);

  useEffect(() => {
    void start(() => setReady(true));
  }, []);

  // the look: Theme, the scheme for it, fonts and density, again when the Mac switches between light and dark
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => setOsDark(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  useEffect(() => applyLook(settings, osDark), [settings, osDark]);

  useEffect(() => listenMenu(), []);

  // `nyct <path>` while nyct is open: the running window opens it (a new tab, or the tab it already has)
  useEffect(() => {
    const off = listen<string>("open-repo", (e) => void useStore.getState().openPath(e.payload));
    return () => void off.then((f) => f());
  }, []);

  // back in the window: the repository in front is read again (an edit, a commit made in a terminal)
  useEffect(() => {
    let last = 0;
    const onFocus = () => {
      const now = Date.now();
      const a = useStore.getState().active;
      if (a === "home" || now - last < FOCUS_GAP_MS) return;
      last = now;
      void useStore.getState().refresh(a);
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  // Settings > Pull and push > Fetch every N minutes: each open repository with a remote, in the background
  useEffect(() => {
    if (!(fetchMinutes > 0)) return;
    const t = setInterval(() => {
      const s = useStore.getState();
      for (const r of Object.values(s.repos)) if (r.snap?.remotes.length) void s.fetch(r.root, true);
    }, fetchMinutes * 60_000);
    return () => clearInterval(t);
  }, [fetchMinutes]);

  // the keys the native menu has no item for: ⌘3 Branches, ⌘\ the sidebar, ⌘, Settings
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isMod(e) || e.altKey || e.shiftKey) return;
      const s = useStore.getState();
      if (e.key === ",") {
        e.preventDefault();
        if (!s.settingsOpen && !dialogOpen()) s.openSettings();
        return;
      }
      if (s.active === "home" || dialogOpen() || s.dialog || s.settingsOpen) return;
      if (e.key === "3") {
        e.preventDefault();
        s.setView(s.active, "branches");
      } else if (e.key === "\\") {
        e.preventDefault();
        useSidebar.getState().toggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!ready) return <div className="boot" />;

  return (
    <div className="app" style={{ "--side-w": `${sideWidth}px` } as CSSProperties}>
      <Strip />
      {repo ? (
        <>
          <Rail root={repo.root} />
          <div className={sideHidden ? "panel no-side" : "panel"} data-moving={sideMoving ? "" : undefined}>
            <Pane repo={repo} />
            {/* biome-ignore lint/a11y/useSemanticElements: a drag handle, not a rule; an <hr> cannot take the pointer handlers or the grip styling */}
            {!sideHidden && <div className="side-resize" role="separator" aria-orientation="vertical" aria-label="Resize sidebar" onMouseDown={startSideResize} />}
            <LogBar />
          </div>
          <LogDrawer />
        </>
      ) : (
        <Home />
      )}
      <BranchSwitch />
      <Actions />
      <ForcePush />
      <BlockedByEdits />
      <BranchDialogs />
      <StashDialog />
      <WorktreeDialogs />
      <AddRepo />
      <DiscardDialog />
      <RemoteDialogHost />
      {settingsOpen && <SettingsModal />}
      <CtxHost />
      <Notices />
    </div>
  );
}
