import "./CommandLog.css";
import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { api, errText } from "../lib/api";
import { copyText } from "../lib/ctx";
import { behind, chunks, gitSaid, headline, hostName, lineKind, prLink, remoteSaid, resultWord, shows, took, type Who } from "../lib/logOut";
import { basename, keyLabel } from "../lib/platform";
import { clock } from "../lib/time";
import { useStore } from "../store";
import type { LogEntry } from "../types";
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
  subs.forEach((f) => {
    f();
  });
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
  const { h } = useGrip();
  const open = useStore((s) => s.logOpen);
  // the value is the log's height in px: 0 while closed (End), H_MIN..maxH() while open
  const max = maxH();
  return (
    // biome-ignore lint/a11y/useSemanticElements: a focusable drag-and-key resize grip, not a rule; an <hr> cannot take the handlers or the grip styling
    <div
      className={className}
      role="separator"
      aria-orientation="horizontal"
      aria-controls="log"
      aria-label="Resize the command log"
      aria-valuenow={open ? Math.min(h, max) : 0}
      aria-valuemin={0}
      aria-valuemax={max}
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

// ---------- the log's rows, after ypacapy's console history ----------
// One mono line each, newest first; a click opens its card under it (Fold), another folds it. The card has the
// outcome on the left and what git printed on the right, numbered. What the remote said (the pull request a push
// offers) and the error git gave are lifted out into a note under the output; links open in the browser.

/** how long a card takes to fold shut (--dur-short); it stays mounted until then */
const FOLD_MS = 220;
/** how long a copy button says Copied */
const COPIED_MS = 1400;

/**
 * A row's card, unfolding from nothing to its own height (CSS grid rows 0fr to 1fr) as it fades in. Mounted on open,
 * one frame closed and then open, so the unfold plays; on close it folds back and unmounts after FOLD_MS. Closed, it
 * is inert: out of focus and the accessibility tree.
 */
function Fold({ open, id, children }: { open: boolean; id: string; children: ReactNode }) {
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(open);
  useEffect(() => {
    if (open) {
      setMounted(true);
      if (calm()) {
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
    const t = setTimeout(() => setMounted(false), calm() ? 0 : FOLD_MS);
    return () => clearTimeout(t);
  }, [open]);
  if (!mounted) return null;
  return (
    <div className="log-x" id={id} data-shown={shown} {...(shown ? {} : { inert: "" })}>
      <div className="log-x-in">{children}</div>
    </div>
  );
}

/** a copy button's answer: copy(text, key) copies and marks key for COPIED_MS, so the button says Copied */
function useCopied() {
  const [mark, setMark] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = useCallback((text: string, key: string) => {
    copyText(text);
    clearTimeout(timer.current);
    setMark(key);
    timer.current = setTimeout(() => setMark(null), COPIED_MS);
  }, []);
  return { copied: (key: string) => mark === key, copy };
}

/** a link git or the remote printed: it opens in the browser, never in the webview */
function openLink(e: ReactMouseEvent, url: string) {
  e.preventDefault();
  api.openUrl(url).catch((err) => useStore.getState().notify({ tone: "error", text: "The link could not be opened", detail: errText(err) }));
}

function Linked({ line }: { line: string }) {
  return (
    <>
      {chunks(line).map((c, i) =>
        "url" in c ? (
          <a key={i} href={c.url} onClick={(e) => openLink(e, c.url)}>
            {c.url}
          </a>
        ) : (
          c.text
        ),
      )}
    </>
  );
}

/** what git printed, one numbered line each; errors red, hints and the remote's words muted */
function OutLine({ line }: { line: string }) {
  const k = lineKind(line);
  return (
    <span className={k === "plain" ? "log-l" : k === "err" ? "log-l o-err" : k === "hint" ? "log-l o-hint" : "log-l o-remote"}>
      <Linked line={line} />
    </span>
  );
}

/** what the remote or git said, lifted out of the output: the pull request a push offers, the error a push met */
function LogNote({ e, out }: { e: LogEntry; out: string }) {
  const known = useStore((s) => !!s.repos[e.repo]);
  if (e.code) {
    const { errors, hint } = gitSaid(out);
    // a push origin turned away because it has commits this branch lacks ("fetch first", "non-fast-forward"): the
    // way on is to bring them in, so the note offers it. Pull brings them in and rebases or merges, as Settings says;
    // Fetch only looks, for someone who wants to see what came first. Neither pushes again by itself.
    const b = behind(out);
    const name = basename(e.repo);
    return (
      <div className="log-note log-note--err" role="note">
        <Icon name="circle-alert" />
        <div>
          <p className="log-note-who">git says</p>
          {errors.map((l, i) => (
            <p key={i} className="log-note-msg">
              {l}
            </p>
          ))}
          {b ? (
            <>
              <p className="log-note-fix">origin/{b.ref} has commits you don't have yet. Bring them in, then push again.</p>
              <div className="log-note-acts">
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={!known}
                  title={known ? `git pull  ${keyLabel("⌘⌥↓")}` : `Open ${name} to pull`}
                  onClick={() => void useStore.getState().pull(e.repo)}
                >
                  <Icon name="arrow-down" />
                  Pull
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!known}
                  title={known ? `git fetch origin  ${keyLabel("⌘⇧F")}` : `Open ${name} to fetch`}
                  onClick={() => void useStore.getState().fetch(e.repo)}
                >
                  <Icon name="cloud-download" />
                  Fetch
                </button>
              </div>
            </>
          ) : (
            hint && <p className="log-note-hint">{hint}</p>
          )}
        </div>
      </div>
    );
  }
  const said = remoteSaid(out);
  if (!said.length) return null;
  const pr = prLink(out);
  return (
    <div className="log-note" role="note">
      <Icon name="cloud" />
      <div>
        <p className="log-note-who">{hostName(out)} says</p>
        {(pr ? said.filter((l) => !/https?:\/\//.test(l)) : said).map((l, i) => (
          <p key={i} className="log-note-msg">
            <Linked line={l} />
          </p>
        ))}
        {pr && (
          <p className="log-note-link">
            <a href={pr} onClick={(ev) => openLink(ev, pr)}>
              {pr.replace(/^https:\/\//, "")}
            </a>
          </p>
        )}
      </div>
      {pr && (
        <a className="btn log-pr" href={pr} onClick={(ev) => openLink(ev, pr)}>
          <Icon name="external-link" />
          Open pull request
        </a>
      )}
    </div>
  );
}

/** an opened row: the outcome on the left, what git printed on the right */
function LogCard({ e, k, copied, copy }: { e: LogEntry; k: string; copied: (key: string) => boolean; copy: (text: string, key: string) => void }) {
  const fail = !!e.code;
  const out = (e.out ?? "").replace(/\n+$/, "");
  const lines = out ? out.split("\n") : [];
  const outKey = `${k}:out`;
  const cmdKey = `${k}:cmd`;
  return (
    <div className="log-card">
      <aside className="log-outcome" data-tone={fail ? "err" : "ok"}>
        <p className="log-outcome-head">
          <Icon name={fail ? "circle-x" : "circle-check"} />
          <span>{headline(e)}</span>
          <small>exit {e.code}</small>
        </p>
        <dl className="log-facts">
          <div>
            <dt>Took</dt>
            <dd className="num">{took(e.ms)}</dd>
          </div>
          <div>
            <dt>Ran</dt>
            <dd className="num">{clock(e.at)}</dd>
          </div>
          <div>
            <dt>In</dt>
            <dd title={e.repo}>{basename(e.repo)}</dd>
          </div>
          <div>
            <dt>By</dt>
            <dd>{e.by === "you" ? "You" : "nyct, by itself"}</dd>
          </div>
        </dl>
      </aside>
      <div className="log-src">
        <div className="log-src-bar">
          <span className="log-lang">git</span>
          <span>{lines.length ? `${lines.length} ${lines.length === 1 ? "line" : "lines"} printed` : "Printed nothing"}</span>
          <span className="log-x-acts">
            {lines.length > 0 && (
              <button
                type="button"
                className="icon-btn"
                aria-label={copied(outKey) ? "Copied" : "Copy the output"}
                title={copied(outKey) ? "Copied" : "Copy the output"}
                data-copied={copied(outKey) || undefined}
                onClick={() => copy(out, outKey)}
              >
                <Icon name={copied(outKey) ? "check" : "copy"} />
              </button>
            )}
            <button
              type="button"
              className="icon-btn"
              aria-label={copied(cmdKey) ? "Copied" : "Copy the command"}
              title={copied(cmdKey) ? "Copied" : "Copy the command"}
              data-copied={copied(cmdKey) || undefined}
              onClick={() => copy(e.args, cmdKey)}
            >
              <Icon name={copied(cmdKey) ? "check" : "square-terminal"} />
            </button>
          </span>
        </div>
        {lines.length ? (
          <pre className="log-full">
            {lines.map((l, i) => (
              <OutLine key={i} line={l} />
            ))}
          </pre>
        ) : (
          <p className="log-empty">git printed nothing for this one.</p>
        )}
        {out && <LogNote e={e} out={out} />}
      </div>
    </div>
  );
}

/** The log itself: every git command nyct ran in this repository, newest first; reads hidden until the Reads chip is
 *  on, Failed keeps only what failed, Started by keeps what you or nyct started (All each time it opens). A line
 *  opens its card; Collapse all folds every one. Escape closes the log.
 *  Opening, it rises 16px out of the bar as it fades in: mounted one frame at its closed place, then moved to its own
 *  (CommandLog.css). Closing plays that back, inert at once, and unmounts after CLOSE_MS, as ypacapy's console Fold.
 *  Opened by a drag on the bar's grip it is there at once, under the pointer. */
export function LogDrawer() {
  const log = useStore((s) => s.commandLog);
  const open = useStore((s) => s.logOpen);
  // in a repository's tab, only what ran there; on Home, everything, in every repository
  const repo = useStore((s) => (s.repos[s.active] ? s.active : null));
  const g = useGrip();
  const [reads, setReads] = useState(false);
  const [errs, setErrs] = useState(false);
  // who started it: All each time the log opens (it unmounts when closed), never remembered
  const [who, setWho] = useState<Who>("all");
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set());
  // set by Clear the log, so its empty line says why the list is empty; reset when the log closes (it unmounts)
  const [cleared, setCleared] = useState(false);
  const { copied, copy } = useCopied();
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

  // each entry's key, stable as new ones arrive: oldest first, its time and command, and how many came before it
  // with both the same
  const keyed = useMemo(() => {
    const seen = new Map<string, number>();
    return [...log]
      .filter((e) => repo === null || e.repo === repo)
      .sort((a, b) => a.at - b.at)
      .map((e) => {
        const base = `${e.at}|${e.args}`;
        const n = seen.get(base) ?? 0;
        seen.set(base, n + 1);
        return { e, k: `${base}|${n}`, flag: e.code ? "err" : e.write ? "" : "read" };
      })
      .reverse();
  }, [log, repo]);

  if (!mounted) return null;
  const rows = keyed.filter(({ e }) => shows(e, { who, reads, failed: errs }));
  const writes = keyed.filter(({ e }) => e.write).length;
  const flip = (k: string) =>
    setOpened((s) => {
      const n = new Set(s);
      if (!n.delete(k)) n.add(k);
      return n;
    });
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
          <span className="log-n num">{writes}</span>
        </h2>
        <span className="log-in">
          {repo ? (
            <>
              in <strong>{basename(repo)}</strong>
            </>
          ) : (
            "in every repository"
          )}
        </span>
        {/* biome-ignore lint/a11y/useSemanticElements: a segmented control of pressed-state buttons; a <fieldset> would bring its border, padding and min-width */}
        <span className="seg log-who-seg" role="group" aria-label="Started by">
          <button type="button" aria-pressed={who === "all"} onClick={() => setWho("all")}>
            All
          </button>
          <button type="button" aria-pressed={who === "you"} title="What your actions ran: buttons, menus, shortcuts, dialogs" onClick={() => setWho("you")}>
            You
          </button>
          <button type="button" aria-pressed={who === "nyct"} title="What nyct ran by itself: refreshing the screen, the fetch timer" onClick={() => setWho("nyct")}>
            nyct
          </button>
        </span>
        <button
          type="button"
          className="log-chip"
          aria-pressed={reads}
          title="Reads: status, log, diff and the rest nyct runs to draw the screen"
          onClick={() => setReads((v) => !v)}
        >
          <Icon name="eye" />
          Reads
        </button>
        <button type="button" className="log-chip log-chip--err" aria-pressed={errs} onClick={() => setErrs((v) => !v)}>
          <Icon name="circle-alert" />
          Failed
        </button>
        <button type="button" className="icon-btn log-fold-all" aria-label="Collapse all" title="Collapse all" onClick={() => setOpened(new Set())}>
          <Icon name="chevrons-down-up" />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="Clear the log"
          title="Clear the log"
          onClick={() => {
            setOpened(new Set());
            setCleared(true);
            void useStore.getState().clearLog(repo);
          }}
        >
          <Icon name="broom" />
        </button>
        <button type="button" className="icon-btn" aria-label="Close the command log" title={`Close  ${keyLabel("⌘J")}`} onClick={() => useStore.getState().toggleLog(false)}>
          <Icon name="x" />
        </button>
      </header>
      <ol className="log-list">
        {rows.map(({ e, k, flag }, i) => {
          const isOpen = opened.has(k);
          const id = `log-x-${i}`;
          return (
            <li key={k} className="log-row" data-flag={flag || undefined} data-by={e.by} data-open={isOpen || undefined}>
              <button type="button" className="log-line" title={e.error ?? undefined} aria-expanded={isOpen} aria-controls={isOpen ? id : undefined} onClick={() => flip(k)}>
                <span className="log-time">{clock(e.at)}</span>
                <span className="log-who" title={e.by === "you" ? "An action you took ran it" : "nyct ran it by itself"}>
                  {e.by}
                </span>
                <code className="log-cmd">{e.args}</code>
                <span className="log-res">{resultWord(e)}</span>
                <span className="log-ms">{took(e.ms)}</span>
              </button>
              <Fold open={isOpen} id={id}>
                <LogCard e={e} k={k} copied={copied} copy={copy} />
              </Fold>
            </li>
          );
        })}
      </ol>
      {cleared && keyed.length === 0 && <p className="log-empty">Cleared. Commands nyct runs from now on show here.</p>}
    </section>
  );
}
