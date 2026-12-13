import "./SplitButton.css";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { MenuItem } from "../store/types";
import { MenuList } from "./CtxHost";
import { Icon } from "./Icon";

/**
 * The joined button: the action, then a chevron that opens more ways to do it (Commit ▾, Push ▾, Apply ▾, Undo
 * commit ▾). Disabled reads as aria-disabled, as the preview's, so the title still says why. The menu closes on a
 * click outside, Escape (focus back on the chevron) or Tab.
 */
export function SplitButton({ children, onClick, items, primary, disabled, tailDisabled, className, label = "More", title, submit }: {
  children: ReactNode;
  onClick: () => void;
  items: MenuItem[];
  primary?: boolean;
  disabled?: boolean;
  /** the chevron alone; it follows disabled when left out */
  tailDisabled?: boolean;
  className?: string;
  /** the chevron's name: "More ways to commit" */
  label?: string;
  /** the action's tooltip: its shortcut, or why it can't run */
  title?: string;
  /** the action submits its form (the commit line) */
  submit?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const tail = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const tailOff = tailDisabled ?? disabled;

  useEffect(() => {
    if (!open) return;
    host.current?.querySelector<HTMLButtonElement>(".menu button:not(:disabled)")?.focus();
    const away = (e: MouseEvent) => {
      if (!host.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" && e.key !== "Tab") return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      setOpen(false);
      tail.current?.focus();
    };
    document.addEventListener("mousedown", away, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", away, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  const tone = primary ? "btn btn--primary" : "btn";
  return (
    <div ref={host} className={`joined${className ? ` ${className}` : ""}`}>
      <button
        type={submit ? "submit" : "button"}
        className={tone}
        aria-disabled={disabled || undefined}
        title={title}
        onClick={(e) => {
          if (disabled) {
            e.preventDefault();
            return;
          }
          if (!submit) onClick();
        }}
      >
        {children}
      </button>
      <button
        ref={tail}
        type="button"
        className={`${tone} joined-tail`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={label}
        aria-disabled={tailOff || undefined}
        onClick={() => !tailOff && setOpen((o) => !o)}
      >
        <Icon name="chevron-down" />
      </button>
      {open && <MenuList id={menuId} items={items} label={label} onDone={() => setOpen(false)} />}
    </div>
  );
}
