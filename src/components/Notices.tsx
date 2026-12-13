import "./Notices.css";
import { useStore } from "../store";
import type { Notice } from "../store/types";
import { Icon, type IconName } from "./Icon";

const ICON: Record<Notice["tone"], IconName> = { ok: "circle-check", warn: "triangle-alert", error: "circle-alert" };

/** What an action did, or git's error when it failed: quiet toasts at the foot of the window, as ypacapy's. A
 *  confirmation goes by itself; an error stays until it's closed, with git's own words under it. */
export function Notices() {
  const notices = useStore((s) => s.notices);
  const dismiss = useStore((s) => s.dismissNotice);
  if (!notices.length) return null;
  return (
    <div className="notices">
      {notices.map((n) => (
        <div key={n.id} className="notice" data-tone={n.tone} role={n.tone === "error" ? "alert" : "status"}>
          <Icon name={ICON[n.tone]} />
          <div className="notice-text">
            <span>{n.text}</span>
            {n.detail && <code className="notice-detail">{n.detail}</code>}
          </div>
          <button type="button" className="icon-btn" aria-label="Dismiss" title="Dismiss" onClick={() => dismiss(n.id)}>
            <Icon name="x" />
          </button>
        </div>
      ))}
    </div>
  );
}
