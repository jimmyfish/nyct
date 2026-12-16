import "./SetPicker.css";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type RefObject } from "react";
import { Icon } from "./Icon";

/** One row of a SetPicker menu. `use` marks a "Use "…"" row that takes what was typed. */
export interface PickItem {
  value: string;
  label: string;
  /** heading the row sits under; a run of rows with the same group shares one heading */
  group?: string;
  /** muted text on the right, e.g. "default" */
  meta?: string;
  /** drawn on the label, e.g. a font family in its own face */
  style?: CSSProperties;
  /** drawn before the label, e.g. a colour scheme's chip */
  lead?: ReactNode;
  /** the "nothing picked" row, drawn muted */
  unset?: boolean;
  use?: boolean;
}

/** the first search word, underlined in a name */
export function Hl({ name, q }: { name: string; q: string }) {
  const w = q.trim().toLowerCase().split(/\s+/)[0];
  const i = w ? name.toLowerCase().indexOf(w) : -1;
  if (i < 0) return <>{name}</>;
  return (
    <>
      {name.slice(0, i)}
      <mark>{name.slice(i, i + w.length)}</mark>
      {name.slice(i + w.length)}
    </>
  );
}

/**
 * Closes an open menu on a press outside it or Escape (ypacapy's useDismiss). Escape is marked used (preventDefault), so
 * Settings under the menu stays open: its own listener skips a used key.
 */
function useDismiss(open: boolean, close: () => void, onEscape: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const latest = useRef({ close, onEscape });
  latest.current = { close, onEscape };
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) latest.current.close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      latest.current.onEscape();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return ref;
}

/**
 * The menu fixed to the window beside its trigger (ypacapy's useBeside): right edges lined up, under it, or above it when
 * only that side has room (pinned by its bottom edge, so the menu shrinking as the search narrows keeps it against the
 * trigger). The page moving under it (a scroll outside it, a resize) calls `drift`; its own list may scroll.
 */
function useBeside(on: boolean, triggerRef: RefObject<HTMLElement>, menuRef: RefObject<HTMLElement>, drift: () => void) {
  const latest = useRef(drift);
  latest.current = drift;
  useLayoutEffect(() => {
    const m = menuRef.current, t = triggerRef.current;
    if (!on || !m || !t) return;
    const a = t.getBoundingClientRect(), r = m.getBoundingClientRect();
    const room = innerHeight - a.bottom - 12;
    m.style.left = `${Math.max(8, a.right - r.width)}px`;
    if (r.height > room && a.top - 12 > room) {
      m.style.top = "";
      m.style.bottom = `${innerHeight - a.top + 4}px`;
    } else {
      m.style.bottom = "";
      m.style.top = `${a.bottom + 4}px`;
    }
  });
  useEffect(() => {
    if (!on) return;
    const onMove = (e: Event) => {
      if (!(e.target instanceof Node && menuRef.current?.contains(e.target))) latest.current();
    };
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [on, menuRef]);
}

/**
 * A Settings dropdown with the scheme picker's look and keys (ypacapy's SetPicker): a 40px trigger with an optional
 * glyph, a .menu fixed to the window beside it, an optional search field, grouped rows with a check on the current
 * one. Arrows move, Enter picks, Escape and Tab close the menu (not Settings). `onPeek` hears the highlighted value
 * while the menu is open and null when it closes. Preview: .hallmark/preview/settings.html (Appearance).
 */
export function SetPicker(p: {
  id: string;
  label: string;
  lead?: ReactNode;
  /** what the trigger shows */
  face: ReactNode;
  value: string;
  items: (q: string) => PickItem[];
  /** search field placeholder; leave out for a short list with no search */
  search?: string;
  empty?: string;
  className?: string;
  menuClass?: string;
  /** the menu's name; the trigger's label when left out */
  menuLabel?: string;
  /** the list's name; the trigger's label when left out */
  listLabel?: string;
  onPick: (v: string) => void;
  onPeek?: (v: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const findRef = useRef<HTMLInputElement>(null);
  const list = open ? p.items(q) : [];
  const peek = useRef(p.onPeek);
  peek.current = p.onPeek;

  const close = (pick?: string, refocus = true) => {
    setOpen(false);
    setQ("");
    peek.current?.(null);
    if (pick !== undefined) p.onPick(pick);
    if (refocus) trigger.current?.focus();
  };
  const move = (i: number) => {
    setActive(i);
    peek.current?.(list[i] && !list[i].use ? list[i].value : null);
  };

  // a press outside closes it; Escape closes it (marked used, so Settings stays open) and gives focus back to the trigger
  const wrap = useDismiss(open, () => close(undefined, false), () => close());
  // Settings closing with the menu open must not leave a peek on show
  useEffect(() => () => peek.current?.(null), []);
  useBeside(open, trigger, menuRef, () => close(undefined, false));
  // opening focuses the search, or the list when there is none
  useEffect(() => {
    if (open) (findRef.current ?? listRef.current)?.focus();
  }, [open]);
  // keep the highlighted row in view by scrolling the list only (scrollIntoView could move the page and close the menu);
  // a group's first row brings its heading along
  useLayoutEffect(() => {
    const l = listRef.current;
    const b = l?.querySelector<HTMLElement>(".active");
    if (!l || !b) return;
    const head = b.previousElementSibling as HTMLElement | null;
    const top = head?.classList.contains("ths-group") ? head.offsetTop : b.offsetTop;
    if (top < l.scrollTop) l.scrollTop = top;
    else if (b.offsetTop + b.offsetHeight > l.scrollTop + l.clientHeight) l.scrollTop = b.offsetTop + b.offsetHeight - l.clientHeight;
  });

  const keys = (e: ReactKeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (list.length) move((active + (e.key === "ArrowDown" ? 1 : list.length - 1)) % list.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (list[active]) close(list[active].value);
    } else if (e.key === "Tab") {
      e.preventDefault();
      close();
    }
  };

  const listId = `${p.id}-list`;
  return (
    <div className="ths" ref={wrap}>
      <button
        ref={trigger}
        id={p.id}
        type="button"
        className={`field ths-trigger${p.className ? ` ${p.className}` : ""}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={p.label}
        onClick={() => {
          if (open) return close();
          setQ("");
          setActive(Math.max(0, p.items("").findIndex((x) => !x.use && x.value === p.value)));
          setOpen(true);
        }}
      >
        {p.lead && <span className="lead">{p.lead}</span>}
        {p.face}
        <Icon name="chevron-down" />
      </button>
      {open && (
        // biome-ignore lint/a11y/noNoninteractiveElementInteractions: the popover handles keys bubbling from its search field and options; it is a container, not a control
        <div ref={menuRef} className={`menu ths-menu${p.menuClass ? ` ${p.menuClass}` : ""}`} role="dialog" aria-label={p.menuLabel ?? p.label} onKeyDown={keys}>
          {p.search && (
            <div className="search">
              <Icon name="search" />
              <input
                ref={findRef}
                className="field"
                placeholder={p.search}
                aria-label={p.search}
                aria-controls={listId}
                aria-activedescendant={list[active] ? `${p.id}-o${active}` : undefined}
                spellCheck={false}
                autoComplete="off"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setActive(0);
                  peek.current?.(null);
                }}
              />
            </div>
          )}
          {list.length === 0 ? (
            <div className="ths-empty">{p.empty ?? "No matches"}</div>
          ) : (
            // mousedown keeps focus where it is, so the arrow keys still work after a click
            <div
              className="ths-list"
              id={listId}
              role="listbox"
              aria-label={p.listLabel ?? p.label}
              aria-activedescendant={p.search ? undefined : `${p.id}-o${active}`}
              tabIndex={p.search ? undefined : -1}
              ref={listRef}
              onMouseDown={(e) => e.preventDefault()}
            >
              {list.map((x, i) => {
                const cur = !x.use && x.value === p.value;
                const head = x.group && x.group !== list[i - 1]?.group ? <div className="ths-group">{x.group}</div> : null;
                return (
                  <div key={`${x.use ? "use:" : ""}${x.value}`} role="presentation">
                    {head}
                    <button
                      id={`${p.id}-o${i}`}
                      type="button"
                      role="option"
                      aria-selected={cur}
                      className={i === active ? "active" : undefined}
                      onMouseMove={() => i !== active && move(i)}
                      onClick={() => close(x.value)}
                    >
                      {x.use ? (
                        <>
                          <Icon name="plus" />
                          <span className="name use">
                            Use <q>{x.label}</q>
                          </span>
                        </>
                      ) : (
                        <>
                          {cur ? <Icon name="check" /> : <span className="tick-gap" />}
                          {x.lead}
                          <span className={`name${x.unset ? " unset" : ""}`} style={x.style}>
                            {p.search ? <Hl name={x.label} q={q} /> : x.label}
                          </span>
                          {x.meta && <span className="meta">{x.meta}</span>}
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
