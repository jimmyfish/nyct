import "./Dialog.css";
import { useEffect, useId, useRef, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type Ref } from "react";
import { Icon, type IconName } from "./Icon";

/*
 * Escape closes the dialog on top, and only that one: every open Dialog joins this list as it mounts, so the last one
 * in it is the one in front. One listener for all of them, in the bubble phase on window, skipping a key something
 * inside already used (defaultPrevented): an open menu closes itself first (CtxHost, SplitButton listen on document,
 * in the capture phase), a filter clears itself first. ypacapy's Dialog.
 */
const open: { close: () => void }[] = [];
const onKey = (e: KeyboardEvent) => {
  if (e.key !== "Escape" || e.defaultPrevented) return;
  const top = open[open.length - 1];
  if (!top) return;
  e.preventDefault();
  top.close();
};

/** whether a dialog is open, for app-wide keys that must not reach behind it */
export const dialogOpen = () => open.length > 0;

const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

export type Tone = "warn" | "danger" | "info" | "ok";

/**
 * A dialog: the backdrop (a press on it closes), the box with its role and name, the head and Escape. With an icon the
 * head is the asks' (a tinted badge, the title and the line under it); without, the title alone. A dialog with a
 * head of its own (Settings) passes `head` and `labelledBy`, or `label` when it shows no title (Switch branch).
 * Focus moves in (the first field, else the footer's last button), Tab stays inside, and goes back where it was.
 */
export function Dialog({ title, icon, tone, sub, wide, className, onClose, children, footer, head, label, labelledBy, boxRef }: {
  title?: ReactNode;
  icon?: IconName;
  /** the badge's tint: blue without */
  tone?: Tone;
  sub?: ReactNode;
  wide?: boolean;
  /** classes after .dialog on the box */
  className?: string;
  onClose: () => void;
  children?: ReactNode;
  footer?: ReactNode;
  /** a head of its own, in place of the title */
  head?: ReactNode;
  /** the dialog's name when it shows no title */
  label?: string;
  /** the id of the title in a head of its own */
  labelledBy?: string;
  boxRef?: Ref<HTMLDivElement>;
}) {
  const id = useId();
  const tId = `${id}t`;
  const dId = `${id}d`;
  const box = useRef<HTMLDivElement | null>(null);
  // the latest onClose, for the Escape list
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const me = { close: () => closeRef.current() };
    if (!open.length) window.addEventListener("keydown", onKey);
    open.push(me);
    const back = document.activeElement as HTMLElement | null;
    const el = box.current;
    if (el && !el.contains(document.activeElement)) {
      const field = el.querySelector<HTMLElement>("[autofocus], input:not(:disabled):not([type=checkbox]), textarea:not(:disabled), select:not(:disabled)");
      const go = [...el.querySelectorAll<HTMLElement>("footer button:not(:disabled)")].pop();
      (field ?? go ?? el.querySelector<HTMLElement>(FOCUSABLE) ?? el).focus();
    }
    return () => {
      open.splice(open.indexOf(me), 1);
      if (!open.length) window.removeEventListener("keydown", onKey);
      if (back?.isConnected) back.focus();
    };
  }, []);

  // Tab and Shift+Tab go round inside the box
  const trap = (e: ReactKeyboardEvent) => {
    if (e.key !== "Tab" || !box.current) return;
    const all = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null);
    if (!all.length) return;
    const first = all[0];
    const last = all[all.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const setBox = (el: HTMLDivElement | null) => {
    box.current = el;
    if (typeof boxRef === "function") boxRef(el);
    else if (boxRef) (boxRef as { current: HTMLDivElement | null }).current = el;
  };

  const titled = !head && title !== undefined;
  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: a press on the backdrop closes, a mouse shortcut; Escape closes it from the keyboard
    // biome-ignore lint/a11y/noStaticElementInteractions: a press on the backdrop closes, a mouse shortcut; Escape closes it from the keyboard
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: the dialog box traps Tab inside itself; it is a container, not a control */}
      <div
        ref={setBox}
        className={`dialog${wide ? " wide" : ""}${className ? ` ${className}` : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        aria-labelledby={titled ? tId : labelledBy}
        aria-describedby={titled && sub ? dId : undefined}
        tabIndex={-1}
        onKeyDown={trap}
      >
        {titled ? (
          icon ? (
            <header className="ask-head">
              <span className="ask-badge" data-tone={tone}>
                <Icon name={icon} />
              </span>
              <div>
                <h3 id={tId}>{title}</h3>
                {sub && <p id={dId}>{sub}</p>}
              </div>
            </header>
          ) : (
            <>
              <h3 id={tId}>{title}</h3>
              {sub && <p id={dId}>{sub}</p>}
            </>
          )
        ) : (
          head
        )}
        {children}
        {footer}
      </div>
    </div>
  );
}
