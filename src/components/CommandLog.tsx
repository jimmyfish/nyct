import "./CommandLog.css";
import { type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, useEffect, useState, useSyncExternalStore } from "react";
import { keyLabel } from "../lib/platform";
import { clock } from "../lib/time";
import { useStore } from "../store";
import { dialogOpen } from "./Dialog";
import { Icon } from "./Icon";

// ---------- the log's height and its grips, after ypacapy's console history ----------
// The log's height: what the last drag left (kept on this Mac), 260 px until then; never under H_MIN, never over the
// work area less 200 px. A grip on the log's top edge (open) and one on the bar's (closed) both drag it: the log
// follows the pointer with no slide while dragging (drag). Dragged under H_MIN it dims (snap); let go there and it
// closes, keeping the height the drag began with for next time. Closed, a drag up past H_MIN opens it; a nudge that
// stays under leaves it closed. Keys on a grip: ↑ opens it or makes it taller, ↓ shorter, End closes it.
const H_KEY = "nyct.log.height";
const H_DEFAULT = 260;
const H_MIN = 120;
/** how long the log takes to sink shut (--dur-short); it stays mounted until then */
const CLOSE_MS = 220;

const calm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const kept = (): number => {
  try {
    return Math.max(H_MIN, Number(localStorage.getItem(H_KEY)) || H_DEFAULT);
  } catch {
    return H_DEFAULT;
  }
};
const keep = (h: number) => {
  try {
    localStorage.setItem(H_KEY, String(h));
  } catch {
    /* private storage off: it just isn't remembered */
  }
};

type Grip = { h: number; drag: boolean; snap: boolean };
let grip: Grip = { h: kept(), drag: false, snap: false };
const subs = new Set<() => void>();
const setGrip = (p: Partial<Grip>) => {
  grip = { ...grip, ...p };
  subs.forEach((f) => f());
};
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
const useGrip = () => useSyncExternalStore(subscribe, () => grip);
const maxH = () => Math.max(H_MIN, (document.querySelector(".panel > .work")?.clientHeight ?? 600) - 200);

function startResize(e: ReactPointerEvent<HTMLDivElement>) {
  if (e.button !== 0) return;
  const el = e.currentTarget;
  // no text selection: left to the browser, a press here starts one that the drag stretches across the pane
  e.preventDefault();
  el.setPointerCapture(e.pointerId);
  const y0 = e.clientY;
  const start = grip.h;
  const max = maxH();
  let shut = !useStore.getState().logOpen;
  const h0 = shut ? 0 : start;
  let snap = false;
  let h = start;
  setGrip({ drag: true });
  document.body.classList.add("row-resizing");
  const move = (ev: PointerEvent) => {
    const raw = h0 + y0 - ev.clientY;
    snap = raw < H_MIN;
    if (shut && snap) return;
    h = Math.round(Math.max(H_MIN, Math.min(max, raw)));
    setGrip({ h, snap });
    if (shut) {
      useStore.getState().toggleLog(true);
      shut = false;
    }
  };
  const up = (ev: PointerEvent) => {
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerup", up);
    el.removeEventListener("pointercancel", up);
    document.body.classList.remove("row-resizing");
    // the drag is over: a close on release slides
    setGrip({ drag: false, snap: false });
    if (shut) return;
    if (snap && ev.type === "pointerup") {
      // it sinks at the height it has, then takes back the one the drag began with
      useStore.getState().toggleLog(false);
      keep(start);
      setTimeout(() => setGrip({ h: start }), calm() ? 0 : CLOSE_MS);
      return;
    }
    keep(h);
  };
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);
}

function gripKey(e: ReactKeyboardEvent<HTMLDivElement>) {
  const st = useStore.getState();
  if (e.key === "End") {
    e.preventDefault();
    st.toggleLog(false);
    return;
  }
  if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
  e.preventDefault();
  if (!st.logOpen) {
    if (e.key === "ArrowUp") st.toggleLog(true);
    return;
  }
  const h = Math.round(Math.max(H_MIN, Math.min(maxH(), e.key === "ArrowUp" ? grip.h * 1.1 : grip.h * 0.9)));
  setGrip({ h });
  keep(h);
}

/** the grip: the log's top edge while open ("log-grip", with three dots), the bar's while closed ("lb-grip") */
function LogGrip({ className }: { className: string }) {
  return (
    <div
      className={className}
      role="separator"
      aria-orientation="horizontal"
      aria-controls="log"
      aria-label="Resize the command log"
      tabIndex={0}
      onPointerDown={startResize}
      onKeyDown={gripKey}
    />
  );
}

/** The foot bar of the work area: the last git command nyct ran (the last write, else the last read), its exit code
 *  and time. A click opens the log (⌘J); its top edge is the log's grip while the log is closed. */
export function LogBar() {
  const log = useStore((s) => s.commandLog);
  const open = useStore((s) => s.logOpen);
  const e = log.find((x) => x.write) ?? log[0];
  return (
    <>
      <LogGrip className="lb-grip" />
      <button
      type="button"
      className="logbar"
      aria-controls="log"
      aria-expanded={open}
      title={`Command log  ${keyLabel("⌘J")}`}
      onClick={() => useStore.getState().toggleLog()}
    >
      <Icon name="square-terminal" />
      <span className="lb-label">Last command</span>
      <code>{e?.args ?? ""}</code>
      {e && (
        <span className="lb-meta num">
          <span className={e.code ? "fail" : "ok"}>exit {e.code}</span> {e.ms} ms
        </span>
      )}
      <Icon name="chevron-up" />
      </button>
    </>
  );
}

/** The log itself: every git command nyct ran, newest first; reads hidden until asked for. Escape closes it.
 *  Opening, it rises 16px out of the bar as it fades in: mounted one frame at its closed place, then moved to its own
 *  (CommandLog.css). Closing plays that back, inert at once, and unmounts after CLOSE_MS, as ypacapy's console Fold.
 *  Opened by a drag on the bar's grip it is there at once, under the pointer. */
export function LogDrawer() {
  const log = useStore((s) => s.commandLog);
  const open = useStore((s) => s.logOpen);
  const g = useGrip();
  const [reads, setReads] = useState(false);
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(open);

  useEffect(() => {
    if (open) {
      setMounted(true);
      if (grip.drag || calm()) {
        setShown(true);
        return;
      }
      let inner = 0;
      const outer = requestAnimationFrame(() => {
        inner = requestAnimationFrame(() => setShown(true));
      });
      return () => {
        cancelAnimationFrame(outer);
        cancelAnimationFrame(inner);
      };
    }
    setShown(false);
    const t = setTimeout(() => setMounted(false), calm() ? 0 : CLOSE_MS);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || dialogOpen() || useStore.getState().ctx) return;
      e.preventDefault();
      useStore.getState().toggleLog(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!mounted) return null;
  const rows = [...log].sort((a, b) => b.at - a.at).filter((e) => reads || e.write);
  return (
    <section
      className="log"
      id="log"
      aria-labelledby="log-h"
      data-shown={shown}
      data-drag={g.drag || undefined}
      data-snap={g.snap || undefined}
      style={{ "--log-h": `${g.h}px` } as CSSProperties}
      {...(shown ? {} : { inert: "" })}
    >
      <LogGrip className="log-grip" />
      <header className="log-head">
        <h2 id="log-h">
          <Icon name="square-terminal" />
          Command log
        </h2>
        <span className="muted">Every git command nyct ran, newest first.</span>
        <label className="log-reads">
          <input type="checkbox" checked={reads} onChange={(e) => setReads(e.target.checked)} /> Show reads
        </label>
        <button type="button" className="icon-btn" aria-label="Close the command log" title={`Close  ${keyLabel("⌘J")}`} onClick={() => useStore.getState().toggleLog(false)}>
          <Icon name="x" />
        </button>
      </header>
      <div className="log-scroll">
        <table className="log-table">
          <thead>
            <tr>
              <th scope="col">Time</th>
              <th scope="col">Command</th>
              <th scope="col" className="r">
                Took
              </th>
              <th scope="col" className="r">
                Exit
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((e, i) => (
              <tr key={`${e.at}:${i}`} className={e.write ? undefined : "is-read"} title={e.error ?? undefined}>
                <td className="num">{clock(e.at)}</td>
                <td>
                  <code>{e.args}</code>
                </td>
                <td className="num r">{e.ms} ms</td>
                <td className={`num r ${e.code ? "fail" : "ok"}`}>{e.code}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
