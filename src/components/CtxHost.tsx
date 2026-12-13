import "./CtxHost.css";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type Ref } from "react";
import { useStore } from "../store";
import { onOpener } from "../lib/ctx";
import type { MenuItem } from "../store/types";
import { Icon, isIconName } from "./Icon";

/**
 * A menu's items (a right-click menu, a ⋯ menu, a split button's): icon, label, the shortcut at the right, "-" as a
 * rule. Arrow keys, Home and End move between items; an item closes the menu (onDone), then runs, so a dialog it
 * opens takes the focus the menu gives back.
 */
export function MenuList({ items, onDone, label, className, style, menuRef, id }: {
  items: MenuItem[];
  onDone: () => void;
  label?: string;
  className?: string;
  style?: CSSProperties;
  menuRef?: Ref<HTMLDivElement>;
  id?: string;
}) {
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const all = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
    const i = all.indexOf(document.activeElement as HTMLButtonElement);
    const to = e.key === "ArrowDown" ? (i + 1) % all.length : e.key === "ArrowUp" ? (i - 1 + all.length) % all.length : e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : -1;
    if (to < 0 || !all.length) return;
    e.preventDefault();
    all[to].focus();
  };
  return (
    <div ref={menuRef} id={id} className={`menu${className ? ` ${className}` : ""}`} role="menu" aria-label={label} style={style} onKeyDown={onKey} onContextMenu={(e) => e.preventDefault()}>
      {items.map((it, i) =>
        it === "-" ? (
          <hr key={`-${i}`} />
        ) : (
          <button
            key={`${i}:${it.label}`}
            type="button"
            role="menuitem"
            className={it.danger ? "danger" : undefined}
            disabled={it.disabled}
            onClick={() => {
              onDone();
              it.onSelect();
            }}
          >
            {isIconName(it.icon) && <Icon name={it.icon} />}
            {it.label}
            {it.kbd && <kbd>{it.kbd}</kbd>}
          </button>
        ),
      )}
    </div>
  );
}

/** The one right-click (or ⋯) menu, from store.ctx: kept inside the window, the first item focused. A click outside,
 *  Escape, a scroll, a resize or the window losing focus closes it; Escape gives focus back where it was. */
export function CtxHost() {
  const ctx = useStore((s) => s.ctx);
  if (!ctx) return null;
  // a new menu (another row) starts fresh: its own place and its own focus
  return <CtxMenuBox key={`${ctx.x},${ctx.y}`} />;
}

function CtxMenuBox() {
  const ctx = useStore((s) => s.ctx);
  const close = useStore((s) => s.closeCtx);
  const ref = useRef<HTMLDivElement>(null);
  const back = useRef<Element | null>(document.activeElement);
  const [pos, setPos] = useState<{ left: number; top: number; visibility?: "hidden" }>({ left: ctx?.x ?? 0, top: ctx?.y ?? 0, visibility: "hidden" });

  useLayoutEffect(() => {
    const m = ref.current;
    if (!m || !ctx) return;
    const r = m.getBoundingClientRect();
    setPos({ left: Math.max(8, Math.min(ctx.x, innerWidth - r.width - 8)), top: Math.max(8, Math.min(ctx.y, innerHeight - r.height - 8)) });
    m.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
  }, [ctx]);

  useEffect(() => {
    const away = (e: Event) => {
      if (ref.current && e.target instanceof Node && ref.current.contains(e.target)) return;
      // a press on the ⋯ button that opened this menu: its click closes the menu (ctxBelow), so closing here too would
      // only let that click open it again
      if (e.type === "mousedown" && e.target instanceof Node && onOpener(e.target)) return;
      close();
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        // the menu goes, not the dialog or drawer under it
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
        (back.current as HTMLElement | null)?.focus?.();
      } else if (e.key === "Tab") {
        e.preventDefault();
        close();
        (back.current as HTMLElement | null)?.focus?.();
      }
    };
    document.addEventListener("mousedown", away, true);
    document.addEventListener("scroll", away, true);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", close);
    window.addEventListener("blur", close);
    return () => {
      document.removeEventListener("mousedown", away, true);
      document.removeEventListener("scroll", away, true);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("blur", close);
    };
  }, [close]);

  if (!ctx) return null;
  return <MenuList menuRef={ref} className="ctx-menu" items={ctx.items} onDone={close} style={pos} />;
}
