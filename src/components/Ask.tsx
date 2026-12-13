import "./Ask.css";
import type { ReactNode } from "react";
import { Dialog, type Tone } from "./Dialog";
import { Icon, type IconName } from "./Icon";

export type AskRow = { icon: IconName; text: ReactNode; tone?: string };

/**
 * An ask, in the preview's ask() shape (ypacapy's confirm): a tinted badge (red when something goes for good), the
 * title and why, what it acts on in a card, what goes and what stays as rows, any fields, a note, then Cancel and the
 * action in equal halves. The action says what it does, never OK. Busy: the action is running, so it waits.
 */
export function Ask({ tone = "warn", icon, title, sub, item, rows, children, note, cancel = "Cancel", go, goIcon, danger, busy, disabled, onGo, onClose }: {
  tone?: Tone;
  icon: IconName;
  title: ReactNode;
  sub?: ReactNode;
  item?: ReactNode;
  rows?: AskRow[];
  children?: ReactNode;
  note?: ReactNode;
  cancel?: string;
  go: string;
  goIcon?: IconName;
  danger?: boolean;
  busy?: boolean;
  /** the action can't run yet (an empty name); the fields say why */
  disabled?: boolean;
  onGo: () => void;
  onClose: () => void;
}) {
  const off = busy || disabled;
  return (
    <Dialog
      className="ask"
      icon={icon}
      tone={tone}
      title={title}
      sub={sub}
      onClose={onClose}
      footer={
        <footer className="ask-act">
          <button type="button" className="btn" onClick={onClose}>
            {cancel}
          </button>
          <button
            type="button"
            className={`btn ${danger ? "btn--fill-danger" : "btn--primary"}`}
            aria-disabled={off || undefined}
            aria-busy={busy || undefined}
            onClick={() => !off && onGo()}
          >
            {goIcon && <Icon name={goIcon} />}
            {go}
          </button>
        </footer>
      }
    >
      {item && <div className="ask-item">{item}</div>}
      {rows && rows.length > 0 && (
        <ul className="ask-rows">
          {rows.map((r, i) => (
            <li key={i} data-tone={r.tone}>
              <Icon name={r.icon} />
              <span>{r.text}</span>
            </li>
          ))}
        </ul>
      )}
      {children}
      {note && <p className="ask-note">{note}</p>}
    </Dialog>
  );
}
