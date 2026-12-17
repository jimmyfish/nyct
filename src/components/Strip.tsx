import "./Strip.css";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type TransitionEvent as ReactTransitionEvent,
} from "react";
import { api, errText } from "../lib/api";
import { copyText, ctxAt } from "../lib/ctx";
import { basename, COPY, keyLabel } from "../lib/platform";
import { mainRemote } from "../lib/host";
import { colourOf, nameOf, repoIcon, tint } from "../lib/repoLook";
import { collapsedHeads, groupTabs, type TabEntry, type TabUnit } from "../lib/tabGroups";
import { useStore } from "../store";
import type { MenuItem } from "../store/types";
import { Icon } from "./Icon";

/** a submodule's tab: its superproject, with the submodule picked under Submodules */
export async function showInSuperproject(root: string, parent: string) {
  const st = useStore.getState();
  await st.openRepo(parent);
  if (!useStore.getState().repos[parent]) return;
  st.setView(parent, "submodules");
  st.patchRepo(parent, () => ({ submodulesView: { selected: root.startsWith(`${parent}/`) ? root.slice(parent.length + 1) : root } }));
}

/** a repository tab's right-click menu, kit.mjs's "repo". group: the tab sits in a group (its superproject's root, and
 *  whether the group is shown collapsed), which adds Collapse group or Expand group */
export function repoMenu(root: string, parent?: string, group?: { head: string; collapsed: boolean }): MenuItem[] {
  const st = useStore.getState();
  const fail = (what: string) => (e: unknown) => st.notify({ tone: "error", text: `Couldn't ${what}`, detail: errText(e) });
  const fold: MenuItem[] = !group
    ? []
    : group.collapsed
      ? [{ icon: "chevrons-up-down", label: "Expand group", onSelect: () => st.foldGroup(group.head, false) }]
      : [{ icon: "chevrons-down-up", label: "Collapse group", onSelect: () => st.foldGroup(group.head, true) }];
  return [
    { icon: "cloud-download", label: "Fetch", onSelect: () => void st.fetch(root) },
    { icon: "folder-open", label: COPY.reveal, onSelect: () => void api.reveal(root, "").catch(fail("show the folder")) },
    { icon: "square-terminal", label: "Open in terminal", onSelect: () => void api.openTerminal(root).catch(fail("open the terminal")) },
    { icon: "copy", label: "Copy path", onSelect: () => copyText(root) },
    "-",
    ...(parent ? [{ icon: "tree-structure", label: "Show in its superproject", onSelect: () => void showInSuperproject(root, parent) }] : []),
    ...fold,
    { icon: "x", label: "Close", onSelect: () => st.closeTab(root) },
    { icon: "x", label: "Close other repositories", disabled: useStore.getState().workspace.tabs.length < 2, onSelect: () => st.closeOthers(root) },
  ];
}

// ---------- moving a tab, and where it lands (the preview's page.js) ----------
// Press a repository tab and drag: a copy lifts and follows the pointer, the tab's own place in the row becomes a
// dashed slot that moves as you go, and the tabs it passes slide aside (each one played from where it was drawn to its
// new place). Let go and the copy settles into the slot; Esc puts the tab back where it started. A superproject's tab
// carries its whole group; a submodule moves only among its group's submodules and its copy stops at the group's ends;
// a tab outside a group lands before or after it, never inside. ⌥⇧← and ⌥⇧→ move the focused tab by the same rules.
// The row never moves a node itself: the order it shows while a tab moves is state, React renders it, and the slide is
// played after the render from where each unit was drawn before it.

/** a tab being moved. key: what moves, a tab's root (a group's is its superproject's, its first tab); scope: the
 *  superproject whose submodules it moves among, null for the row's tabs and groups; peers: the keys it moves among, in
 *  the order shown now, the moving one where it would land; from: their order when it lifted; w: its width; sx: the
 *  strip's left edge; settle: let go, its copy settling into the slot */
type Drag = { key: string; scope: string | null; peers: string[]; from: string[]; w: number; sx: number; settle: boolean };
/** the pointer behind a move: pressed (on: false) until it travels 4px, then moving. grab: where on the tab it was
 *  pressed; min and max: the copy's reach, across its peers; gx: the copy's left edge in the strip */
type Press = { key: string; scope: string | null; id: number; x0: number; on: boolean; grab: number; min: number; max: number; gx: number };

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** a box's left edge in the layout, without the slide it may be in the middle of */
const layoutLeft = (el: HTMLElement) => el.getBoundingClientRect().left - new DOMMatrixReadOnly(getComputedStyle(el).transform).m41;
/** a unit's key: its first tab's root, the superproject's for a group */
const unitKey = (u: TabUnit) => (u.kind === "tab" ? u.tab.root : u.head.root);
const same = (a: string[], b: string[]) => a.length === b.length && a.every((k, i) => k === b[i]);
/** the copy is never pressed, focused or read out; React 18 has no typed `inert` */
const INERT = { inert: "" } as object;

/** these items in this order, by key; any the order doesn't name go last, as they were */
function inOrder<T>(xs: T[], order: string[], key: (x: T) => string): T[] {
  const at = new Map(order.map((k, i) => [k, i]));
  return [...xs].sort((a, b) => (at.get(key(a)) ?? order.length) - (at.get(key(b)) ?? order.length));
}

/** the units as the row shows them: while a tab moves, its peers in the order it is dragged to */
function arrange(units: TabUnit[], drag: Drag | null): TabUnit[] {
  if (!drag) return units;
  if (!drag.scope) return inOrder(units, drag.peers, unitKey);
  return units.map((u) => (u.kind === "group" && u.head.root === drag.scope ? { ...u, subs: inOrder(u.subs, drag.peers, (t) => t.root) } : u));
}

/** the moving of tabs: the pointer drag, the slide of the tabs it passes, the copy's settle, and ⌥⇧←/→ */
function useTabMove(units: TabUnit[]) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const press = useRef<Press | null>(null);
  // the row's units (and a group's submodules) by key: what slides, and what the slot is measured against
  const els = useRef(new Map<string, HTMLElement>());
  // where the units that may move were drawn before the render that moves them
  const flipFrom = useRef<Map<string, number> | null>(null);
  const refocus = useRef<HTMLElement | null>(null);
  const swallow = useRef(false);
  const escaped = useRef<number | null>(null);
  const settling = useRef(false);
  const timer = useRef(0);
  const barRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const unitsRef = useRef(units);
  unitsRef.current = units;

  const put = (d: Drag | null) => {
    dragRef.current = d;
    setDrag(d);
  };
  const bind = (key: string) => (el: HTMLElement | null) => {
    if (el) els.current.set(key, el);
    else els.current.delete(key);
  };
  // what a tab moves among: a submodule among its group's submodules, anything else among the row's tabs and groups
  const peersOf = (scope: string | null) => {
    if (!scope) return unitsRef.current.map(unitKey);
    const g = unitsRef.current.find((u) => u.kind === "group" && u.head.root === scope);
    return g?.kind === "group" ? g.subs.map((t) => t.root) : [];
  };
  // read where these units are drawn now; the next render slides them from there to their new places
  const flipNext = (keys: string[]) => {
    const was = new Map<string, number>();
    for (const k of keys) {
      const el = els.current.get(k);
      if (el) was.set(k, el.getBoundingClientRect().left);
    }
    flipFrom.current = was;
  };
  // a group about to collapse or expand: the row's units slide to their new places, as a move's do. A group's hidden
  // submodules are never among them; a tab moving at that moment keeps its own slide
  const flipUnits = () => {
    if (!dragRef.current) flipNext(unitsRef.current.map(unitKey));
  };
  const done = () => {
    window.clearTimeout(timer.current);
    if (dragRef.current?.settle) put(null);
  };

  // the document's pointer and Esc listeners, once: they read refs only
  // biome-ignore lint/correctness/useExhaustiveDependencies: peersOf, put and flipNext read refs only, so the listeners bound on mount stay current
  useEffect(() => {
    const start = (p: Press, x: number) => {
      const peers = peersOf(p.scope);
      const unit = els.current.get(p.key), bar = barRef.current;
      const first = els.current.get(peers[0]), last = els.current.get(peers[peers.length - 1]);
      if (!unit || !bar || !first || !last) {
        press.current = null;
        return false;
      }
      const r = unit.getBoundingClientRect(), s = bar.getBoundingClientRect();
      // the copy's reach: across its peers, from the first one's left edge to the last one's right
      Object.assign(p, { on: true, grab: x - r.left, min: first.getBoundingClientRect().left - s.left, max: last.getBoundingClientRect().right - s.left - r.width, gx: r.left - s.left });
      settling.current = false;
      put({ key: p.key, scope: p.scope, peers, from: peers, w: r.width, sx: s.left, settle: false });
      // held by the row, a drag that leaves the window still ends where it is let go
      try {
        navRef.current?.setPointerCapture(p.id);
      } catch {
        /* the pointer is already gone: its pointerup ends the move */
      }
      return true;
    };
    const follow = (p: Press, x: number) => {
      const d = dragRef.current;
      if (!d || d.settle) return;
      p.gx = Math.max(p.min, Math.min(p.max, x - d.sx - p.grab));
      ghostRef.current?.style.setProperty("--gx", `${p.gx}px`);
      // the slot goes before the first peer whose middle is right of the copy's middle, else after the last
      const others = d.peers.filter((k) => k !== d.key), mid = d.sx + p.gx + d.w / 2;
      const i = others.findIndex((k) => {
        const el = els.current.get(k);
        return !!el && layoutLeft(el) + el.offsetWidth / 2 > mid;
      });
      const peers = i < 0 ? [...others, d.key] : [...others.slice(0, i), d.key, ...others.slice(i)];
      if (same(peers, d.peers)) return;
      flipNext(others);
      put({ ...d, peers });
    };
    // let go: the store takes the new order and the copy settles into the slot; cancelled: the tab goes back first
    const finish = (cancel: boolean) => {
      const p = press.current, d = dragRef.current;
      press.current = null;
      if (!p?.on || !d || d.settle) return;
      const moved = !same(d.peers, d.from);
      if (cancel && moved) flipNext(d.from.filter((k) => k !== d.key));
      put({ ...d, peers: cancel ? d.from : d.peers, settle: true });
      if (!cancel && moved) useStore.getState().moveTab(d.key, d.peers[d.peers.indexOf(d.key) + 1] ?? null);
    };
    // a drag ends in a click on the tab it started on: that click opens nothing
    const swallowClick = () => {
      swallow.current = true;
      window.setTimeout(() => (swallow.current = false), 60);
    };
    const move = (e: PointerEvent) => {
      const p = press.current;
      if (!p || e.pointerId !== p.id) return;
      if (!p.on && (Math.abs(e.clientX - p.x0) < 4 || !start(p, e.clientX))) return;
      follow(p, e.clientX);
    };
    const up = (e: PointerEvent) => {
      if (escaped.current === e.pointerId) {
        escaped.current = null;
        swallowClick();
      }
      const p = press.current;
      if (!p || e.pointerId !== p.id) return;
      if (p.on) swallowClick();
      finish(false);
    };
    const cancel = (e: PointerEvent) => {
      if (press.current && e.pointerId === press.current.id) finish(true);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !press.current?.on) return;
      e.preventDefault();
      e.stopPropagation();
      escaped.current = press.current.id;
      finish(true);
    };
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", up);
    document.addEventListener("pointercancel", cancel);
    document.addEventListener("keydown", esc, true);
    return () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", cancel);
      document.removeEventListener("keydown", esc, true);
      window.clearTimeout(timer.current);
    };
  }, []);

  useLayoutEffect(() => {
    // the slide: every unit that moved is set back to where it was drawn, then let go to its new place (the row's
    // transform transition, Strip.css). Read mid-slide, a unit starts from where it is drawn at that moment
    const was = flipFrom.current;
    flipFrom.current = null;
    if (was && !still()) {
      const moved = [...was].flatMap(([k, x]) => {
        const el = els.current.get(k);
        return el ? [{ el, x }] : [];
      });
      for (const { el } of moved) {
        el.style.transition = "none";
        el.style.transform = "";
      }
      const dx = moved.map(({ el, x }) => x - el.getBoundingClientRect().left);
      moved.forEach(({ el }, i) => {
        if (dx[i]) el.style.transform = `translateX(${dx[i]}px)`;
      });
      void navRef.current?.offsetWidth;
      for (const { el } of moved) {
        el.style.transition = "";
        el.style.transform = "";
      }
    }
    // a keyboard move keeps the moved tab focused
    const f = refocus.current;
    refocus.current = null;
    if (f?.isConnected && document.activeElement !== f) f.focus({ preventScroll: true });
    // the copy: under the pointer while it moves; let go, it settles into the slot, then the move is over
    const d = dragRef.current, ghost = ghostRef.current;
    if (!d || !ghost) return;
    if (!d.settle) {
      ghost.style.setProperty("--gx", `${press.current?.gx ?? 0}px`);
      return;
    }
    if (settling.current) return;
    settling.current = true;
    const slot = els.current.get(d.key);
    if (!slot || still()) {
      done();
      return;
    }
    ghost.style.setProperty("--gx", `${layoutLeft(slot) - d.sx}px`);
    timer.current = window.setTimeout(done, 400);
  });

  const onPress = (e: ReactPointerEvent<HTMLElement>, key: string, scope: string | null) => {
    if (e.button !== 0 || dragRef.current || (e.target as Element).closest(".ptab-close")) return;
    press.current = { key, scope, id: e.pointerId, x0: e.clientX, on: false, grab: 0, min: 0, max: 0, gx: 0 };
  };
  // ⌥⇧← and ⌥⇧→: the focused tab one place over among its peers, sliding as a drag would
  const nudge = (e: ReactKeyboardEvent<HTMLElement>, key: string, scope: string | null) => {
    if (!e.altKey || !e.shiftKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    e.preventDefault();
    if (dragRef.current) return;
    const peers = peersOf(scope), i = peers.indexOf(key), j = i + (e.key === "ArrowLeft" ? -1 : 1);
    if (i < 0 || j < 0 || j >= peers.length) return;
    const st = useStore.getState(), tabs = st.workspace.tabs;
    flipNext(peers);
    refocus.current = e.target as HTMLElement;
    st.moveTab(key, j < i ? peers[j] : (peers[j + 1] ?? null));
    // a move the store turns down renders nothing: the reading must not play on a later render
    if (useStore.getState().workspace.tabs === tabs) {
      flipFrom.current = null;
      refocus.current = null;
    }
  };
  const onClickCapture = (e: ReactMouseEvent) => {
    if (!swallow.current) return;
    e.preventDefault();
    e.stopPropagation();
  };
  const onGhostEnd = (e: ReactTransitionEvent) => {
    if (e.target === e.currentTarget && e.propertyName === "transform") done();
  };

  return { drag, barRef, navRef, ghostRef, bind, flipUnits, onPress, nudge, onClickCapture, onGhostEnd };
}

type Kind = "tab" | "head" | "sub";

/** by root: the url of its main remote, null when it has none. Read once per repository */
const logos = new Map<string, string | null>();
/** the main remotes of these repositories, read in the background; the render that follows a read shows their logos */
function useHostLogos(roots: string[]): Map<string, string | null> {
  const [, bump] = useState(0);
  const key = roots.join("\n");
  // biome-ignore lint/correctness/useExhaustiveDependencies: roots is a new array each render; key is its content, so the read runs only when the roots change
  useEffect(() => {
    let live = true;
    for (const root of roots) {
      if (logos.has(root)) continue;
      logos.set(root, null);
      api.remotes(root).then(
        (rs) => {
          const r = mainRemote(rs);
          logos.set(root, r ? r.fetch_url : null);
          if (live) bump((n) => n + 1);
        },
        () => logos.delete(root),
      );
    }
    return () => {
      live = false;
    };
  }, [key]);
  return logos;
}

/** The title strip: Home and the open repositories, beside the native traffic lights, Settings at the far right.
 *  A superproject and the submodules opened from it sit together as one group, as Chrome draws its tab groups: the
 *  superproject's tab is the group's chip, filled in its colour, and a line in that colour runs under the group.
 *  Drag the strip to move the window; drag a tab to put it elsewhere in the row. */
export function Strip() {
  const tabs = useStore((s) => s.workspace.tabs);
  const active = useStore((s) => s.active);
  const busy = useStore((s) => s.busy);
  const settingsOpen = useStore((s) => s.settingsOpen !== null);
  const recent = useStore((s) => s.workspace.recent);
  // which repositories hold submodules: their tile, with no known host, is the plugs-connected mark
  const withSubs = useStore((s) => s.workspace.tabs.filter((t) => (s.repos[t.root]?.submodules?.length ?? 0) > 0).map((t) => t.root).join("\n"));
  const tabPeek = useStore((s) => s.tabPeek);
  const st = useStore.getState();
  const units = useMemo(() => groupTabs(tabs), [tabs]);
  // the groups shown collapsed: their superproject's tab only, the submodules hidden
  const collapsed = useMemo(() => collapsedHeads(tabs, tabPeek), [tabs, tabPeek]);
  const move = useTabMove(units);
  const { drag } = move;
  // a group collapsing or expanding, whatever did it (a double-click, the menu, opening a tab): read where the units are
  // drawn before the render that folds it, so they slide to their new places. The store's listeners run before React
  // renders the change
  const { flipUnits } = move;
  // biome-ignore lint/correctness/useExhaustiveDependencies: one store subscription for the strip's life; flipUnits reads refs only
  useEffect(
    () =>
      useStore.subscribe((s, prev) => {
        if (s.workspace.tabs === prev.workspace.tabs && s.tabPeek === prev.tabPeek) return;
        const now = collapsedHeads(s.workspace.tabs, s.tabPeek), was = collapsedHeads(prev.workspace.tabs, prev.tabPeek);
        if (now.size !== was.size || [...now].some((h) => !was.has(h))) flipUnits();
      }),
    [],
  );
  // the click that showed a collapsed group's tabs by opening its superproject: the double-click it begins keeps them
  // shown (the preview's `opened`)
  const opened = useRef<{ head: string; at: number } | null>(null);
  const shownCollapsed = (head: string) => {
    const s = useStore.getState();
    return collapsedHeads(s.workspace.tabs, s.tabPeek).has(head);
  };
  const openHead = (head: string) => {
    if (shownCollapsed(head)) opened.current = { head, at: performance.now() };
    st.activate(head);
  };
  // a double-click on the superproject's tab (the chip, or its own tab when open) collapses or expands its group
  const toggleGroup = (head: string) => {
    const o = opened.current;
    opened.current = null;
    if (o?.head === head && performance.now() - o.at < 600) st.foldGroup(head, false);
    else st.foldGroup(head, !shownCollapsed(head));
  };
  const holders = new Set(withSubs.split("\n"));
  // every top-level repository: a group's head, or a tab that is no submodule
  const tops = units.flatMap((u) => (u.kind === "group" ? [u.head.root] : !u.tab.parent ? [u.tab.root] : []));
  const hosts = useHostLogos(tops);

  // a submodule's tile is the tree-structure mark (the owner's pick); any other's, open or the chip, the logo of its host
  // (GitHub, GitLab and the rest, from its main remote), else the plugs-connected mark when it holds submodules, else the folder
  const icon = (t: TabEntry, kind: Kind) =>
    repoIcon({ sub: kind !== "head" && !!t.parent, remote: hosts.get(t.root), holder: kind === "head" || holders.has(t.root) });
  // the name the owner gave it, else its folder's
  const shownName = (t: TabEntry) => nameOf(recent, t.root, t.name);
  // a tab's insides. live: false for the lifted copy, which has nothing to press. subs: a head's, for its title
  const body = (t: TabEntry, kind: Kind, live: boolean, subs = 0) => {
    // inside its group a submodule needs no "in platform"; one standing alone names its superproject
    const parentTab = kind === "tab" && t.parent ? tabs.find((x) => x.root === t.parent) : undefined;
    const parentName = kind === "tab" && t.parent ? nameOf(recent, t.parent, parentTab?.name ?? basename(t.parent)) : null;
    const head = kind === "head";
    const title = head
      ? `${t.root}\nDouble-click to ${collapsed.has(t.root) ? `show its ${subs} submodule${subs === 1 ? "" : "s"}` : "collapse the group"}`
      : t.root;
    return (
      <>
        <button
          type="button"
          className="ptab-main"
          title={title}
          onClick={live ? () => (head ? openHead(t.root) : st.activate(t.root)) : undefined}
          onDoubleClick={live && head ? () => toggleGroup(t.root) : undefined}
        >
          <span className="proj-tile proj-tile--sm" style={tint(colourOf(recent, t.root))}>
            <Icon name={icon(t, kind)} />
          </span>
          <span className="ptab-name">{shownName(t)}</span>
          {parentName && <span className="ptab-parent">in {parentName}</span>}
        </button>
        <button type="button" className="icon-btn ptab-close" aria-label={`Close ${shownName(t)}`} title="Close" onClick={live ? () => st.closeTab(t.root) : undefined}>
          <Icon name="x" />
        </button>
      </>
    );
  };
  // one repository tab in the row. head: the superproject's tab in a group, its chip until it is open, and what moves
  // the group; sub: a submodule in its group, moving among the group's submodules (scope). group: a head's or a
  // submodule's group, by its superproject, and how many submodules it holds
  const tab = (t: TabEntry, kind: Kind, scope: string | null = null, group?: { head: string; subs: number }) => {
    const folded = !!group && collapsed.has(group.head);
    return (
      // biome-ignore lint/a11y/noStaticElementInteractions: the tab is a wrapper; its buttons carry focus and clicks, the press, arrow keys, middle-click and context menu reach it from them
      // biome-ignore lint/a11y/noNoninteractiveElementInteractions: as above, the handlers catch events from the tab's own buttons
      <div
        key={t.root}
        ref={kind === "head" ? undefined : move.bind(t.root)}
        className="ptab ptab--project"
        aria-current={active === t.root ? "page" : undefined}
        data-head={kind === "head" || undefined}
        data-sub={kind === "sub" || undefined}
        data-folded={(kind === "head" && folded) || undefined}
        data-tab-slot={(kind !== "head" && drag?.key === t.root) || undefined}
        onPointerDown={(e) => move.onPress(e, t.root, scope)}
        onKeyDown={(e) => move.nudge(e, t.root, scope)}
        onAuxClick={(e) => {
          if (e.button !== 1) return;
          e.preventDefault();
          st.closeTab(t.root);
        }}
        onContextMenu={(e) => ctxAt(e, repoMenu(t.root, t.parent, group && { head: group.head, collapsed: folded }))}
      >
        {body(t, kind, true, group?.subs)}
      </div>
    );
  };
  const groupStyle = (head: TabEntry) => ({ "--fg": `var(--proj-${colourOf(recent, head.root)}-fg)` }) as CSSProperties;
  const groupLabel = (head: TabEntry, subs: TabEntry[]) => `${shownName(head)} and ${subs.length} of its submodules`;

  // the lifted copy of what moves, laid over the strip; its left edge is --gx, set as the pointer moves
  const ghost = () => {
    if (!drag) return null;
    const g = { ref: move.ghostRef, "aria-hidden": true, ...INERT, onTransitionEnd: move.onGhostEnd, "data-settle": drag.settle || undefined };
    for (const u of units) {
      if (u.kind === "group" && (drag.scope ? u.head.root === drag.scope : u.head.root === drag.key)) {
        const sub = drag.scope ? u.subs.find((t) => t.root === drag.key) : undefined;
        if (sub)
          return (
            <div {...g} className="ptab ptab--project ptab-ghost" data-sub style={{ width: drag.w }}>
              {body(sub, "sub", false)}
            </div>
          );
        if (drag.scope) return null;
        return (
          <div {...g} className="ptab-group ptab-ghost" style={{ ...groupStyle(u.head), width: drag.w }} data-collapsed={collapsed.has(u.head.root) || undefined}>
            <div className="ptab ptab--project" data-head data-folded={collapsed.has(u.head.root) || undefined}>
              {body(u.head, "head", false, u.subs.length)}
            </div>
            {u.subs.map((s) => (
              <div key={s.root} className="ptab ptab--project" data-sub>
                {body(s, "sub", false)}
              </div>
            ))}
          </div>
        );
      }
      if (u.kind === "tab" && !drag.scope && u.tab.root === drag.key)
        return (
          <div {...g} className="ptab ptab--project ptab-ghost" style={{ width: drag.w }}>
            {body(u.tab, "tab", false)}
          </div>
        );
    }
    return null;
  };

  return (
    <div className="app-strip" ref={move.barRef} data-tauri-drag-region>
      {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: the nav only cancels native drags and swallows the click that ends a tab move */}
      <nav
        className="ptabs"
        ref={move.navRef}
        aria-label="Repositories"
        data-tauri-drag-region
        data-tab-row
        data-drag={drag ? (drag.scope ? "sub" : "tab") : undefined}
        onDragStart={(e) => e.preventDefault()}
        onClickCapture={move.onClickCapture}
      >
        <button type="button" className="ptab" aria-current={active === "home" ? "page" : undefined} onClick={() => st.activate("home")}>
          <Icon name="house" />
          <span className="ptab-name">Home</span>
        </button>
        {tabs.length > 0 && <span className="ptab-sep" aria-hidden="true" />}
        {arrange(units, drag).map((u) =>
          u.kind === "tab" ? (
            tab(u.tab, "tab")
          ) : (
            // biome-ignore lint/a11y/useSemanticElements: a fieldset brings its own border, padding and min-width and breaks the tab row's flex layout
            <div
              key={u.head.root}
              ref={move.bind(u.head.root)}
              className="ptab-group"
              role="group"
              aria-label={groupLabel(u.head, u.subs)}
              style={groupStyle(u.head)}
              data-tab-slot={(!drag?.scope && drag?.key === u.head.root) || undefined}
              data-drag-scope={drag?.scope === u.head.root || undefined}
              data-collapsed={collapsed.has(u.head.root) || undefined}
            >
              {tab(u.head, "head", null, { head: u.head.root, subs: u.subs.length })}
              {u.subs.map((s) => tab(s, "sub", u.head.root, { head: u.head.root, subs: u.subs.length }))}
            </div>
          ),
        )}
      </nav>
      {ghost()}
      <div className="strip-end">
        {busy && (
          <span className="strip-busy" role="status">
            <span className="spinner" aria-hidden="true" />
            {busy}
          </span>
        )}
        <button
          type="button"
          className="icon-btn strip-settings"
          title={`Settings  ${keyLabel("⌘,")}`}
          aria-label="Settings"
          aria-expanded={settingsOpen}
          onClick={() => st.openSettings()}
        >
          <Icon name="settings" />
        </button>
      </div>
    </div>
  );
}
