import "./CommandLog.css";
import { useEffect, useState } from "react";
import { keyLabel } from "../lib/platform";
import { clock } from "../lib/time";
import { useStore } from "../store";
import { dialogOpen } from "./Dialog";
import { Icon } from "./Icon";

/** The foot bar of the work area: the last git command nyct ran (the last write, else the last read), its exit code
 *  and time. A click opens the log (⌘J). */
export function LogBar() {
  const log = useStore((s) => s.commandLog);
  const open = useStore((s) => s.logOpen);
  const e = log.find((x) => x.write) ?? log[0];
  return (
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
  );
}

/** The log itself: every git command nyct ran, newest first; reads hidden until asked for. Escape closes it. */
export function LogDrawer() {
  const log = useStore((s) => s.commandLog);
  const open = useStore((s) => s.logOpen);
  const [reads, setReads] = useState(false);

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

  if (!open) return null;
  const rows = [...log].sort((a, b) => b.at - a.at).filter((e) => reads || e.write);
  return (
    <section className="log" id="log" aria-labelledby="log-h">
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
