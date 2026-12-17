import "./AddRepo.css";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { useStore } from "../store";
import { api } from "../lib/api";
import type { AddItem } from "../lib/addPlan";
import { basename, tilde } from "../lib/platform";
import { COLOURS, colourOf, repoIcon, tint } from "../lib/repoLook";
import type { Identity, Probe } from "../types";
import { Dialog, dialogOpen } from "./Dialog";
import { Icon, type IconName } from "./Icon";

/**
 * Add a repository: the drop over the window (store.dragOver), then the dialog for what the drop or Open folder found
 * (store.addFlow): the submodule ask, the form (one repository, or one under review from the list) and the list for
 * several. Nothing here writes: the store's commitAdd applies it all. Preview: home-add-*.html (add-pages.mjs).
 */
export function AddRepo() {
  const over = useStore((s) => s.dragOver);
  const flow = useStore((s) => s.addFlow);
  useDragDrop();
  const me = useGlobalIdentity(flow !== null);
  return (
    <>
      {over && <DropOverlay probes={over} />}
      {flow?.step === "ask" && <SubAsk key={flow.item.root} item={flow.item} />}
      {flow?.step === "form" && <AddForm key={`${flow.item.root}|${flow.item.pick}`} item={flow.item} edit={flow.edit} me={me} />}
      {flow?.step === "list" && (
        <>
          <ListDialog items={flow.items} ticked={flow.ticked} leftOut={flow.leftOut} me={me} />
          {flow.review !== null && flow.items[flow.review] && (
            <AddForm
              key={`${flow.review}|${flow.items[flow.review].pick}`}
              item={flow.items[flow.review]}
              index={flow.review}
              review={{ n: flow.review + 1, of: flow.items.length, next: flow.items[flow.review + 1] ? shown(flow.items[flow.review + 1]).name : null }}
              me={me}
            />
          )}
        </>
      )}
    </>
  );
}

/** The webview's drag events: entering with folders probes them for the overlay, leaving clears it, a drop starts the
 *  add. Ignored while a dialog is open, so a drop can't replace one. */
function useDragDrop() {
  useEffect(() => {
    let gone = false;
    let unlisten: (() => void) | null = null;
    // the probe for the latest enter; a later enter or a leave makes an older answer stale
    let turn = 0;
    try {
      void getCurrentWebview()
        .onDragDropEvent(({ payload: e }) => {
          const st = useStore.getState();
          if (e.type === "enter") {
            const t = ++turn;
            if (!e.paths.length || dialogOpen()) return;
            void api
              .probe(e.paths)
              .then((p) => t === turn && useStore.getState().setDragOver(p))
              .catch(() => undefined);
          } else if (e.type === "leave") {
            turn++;
            st.setDragOver(null);
          } else if (e.type === "drop") {
            turn++;
            st.setDragOver(null);
            if (e.paths.length && !dialogOpen()) void st.startAdd(e.paths, "drop");
          }
        })
        .then((u) => {
          if (gone) u();
          else unlisten = u;
        })
        .catch(() => undefined);
    } catch {
      // not in Tauri (a plain browser): no drops
    }
    return () => {
      gone = true;
      unlisten?.();
    };
  }, []);
}

/** the global identity, read when an add opens, for "Your global identity" */
function useGlobalIdentity(on: boolean) {
  const [me, setMe] = useState<Identity | null>(null);
  useEffect(() => {
    if (!on) return;
    let live = true;
    api
      .identity(null)
      .then((x) => live && setMe(x))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [on]);
  return me;
}

/** a path as written: forward slashes, no trailing one */
const norm = (p: string) => {
  const s = p.replace(/\\/g, "/");
  return s.length > 1 ? s.replace(/\/+$/, "") : s;
};
const WORDS = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
/** "a", "a and b", "a, b and c" */
const and = (xs: string[]) => (xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** What the form shows for an item: a submodule picked as "parent" in the list shows its parent, the one added */
function shown(item: AddItem) {
  if (item.pick === "parent" && item.parent)
    return { root: item.parent, name: basename(norm(item.parent)) || item.parent, branch: null, icon: repoIcon({ sub: false, holder: true }) };
  return { root: item.root, name: item.name, branch: item.branch, icon: repoIcon({ sub: !!item.parent && item.pick === "self", remote: item.remote, holder: item.submodules }) };
}

// ---------- the drop: the whole window below the strip says what will land ----------

function DropOverlay({ probes }: { probes: Probe[] }) {
  const recent = useStore((s) => s.workspace.recent);
  const found = probes.filter((p): p is Probe & { root: string } => !!p.root).filter((p, i, all) => all.findIndex((q) => q.root === p.root) === i);
  let tone: "warn" | undefined;
  let many = false;
  let icon: IconName = "folder-plus";
  let colour: number | null = null;
  let title: string;
  let line: string;
  if (!found.length) {
    tone = "warn";
    icon = "circle-alert";
    title = probes.length === 1 ? `${basename(norm(probes[0].path))} has no Git repository in it` : `No Git repository in these ${probes.length} folders`;
    line = "Drop a repository’s folder, or any folder inside one.";
  } else if (found.length > 1) {
    many = true;
    title = `Drop to add ${found.length} repositories`;
    line = `From ${probes.length} folders, ${found.length} with a repository.`;
  } else {
    const p = found[0];
    const name = basename(norm(p.root)) || p.root;
    colour = colourOf(recent, p.root);
    title = `Drop to add ${name}`;
    if (p.parent) {
      const parent = basename(norm(p.parent)) || p.parent;
      icon = "tree-structure";
      line = `${tilde(p.root)}, a submodule of ${parent}. Next: just ${name}, or ${parent}?`;
    } else line = p.inside ? `${tilde(p.root)}/${p.inside} is inside it` : tilde(p.root);
  }
  return (
    <div className="ar-drop" role="status" data-tone={tone} data-many={many ? "" : undefined}>
      <div className="ar-drop-in">
        <span className="proj-tile ar-drop-tile" style={colour ? tint(colour) : undefined}>
          <Icon name={icon} />
        </span>
        <strong>{title}</strong>
        <span>{line}</span>
      </div>
    </div>
  );
}

// ---------- the colour: ypacapy's ColorPicker, a field showing the tile and its name over a menu of all eight ----------

function ColourPick({ id, value, icon, onPick }: { id: string; value: number; icon: IconName; onPick: (n: number) => void }) {
  const [open, setOpen] = useState(false);
  const host = useRef<HTMLSpanElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const menuId = `${id}-menu`;
  const name = COLOURS.find((c) => c.id === value)?.name ?? "";

  // as SplitButton's menu: the picked one focused, closed by a click outside, Escape (focus back) or Tab
  useEffect(() => {
    if (!open) return;
    const m = host.current?.querySelector<HTMLElement>(".menu");
    (m?.querySelector<HTMLButtonElement>('[aria-checked="true"]') ?? m?.querySelector<HTMLButtonElement>("button"))?.focus();
    const away = (e: MouseEvent) => {
      if (!host.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape" && e.key !== "Tab") return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      setOpen(false);
      btn.current?.focus();
    };
    document.addEventListener("mousedown", away, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", away, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  // arrows, Home and End move between the colours (MenuList's keys)
  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const all = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button")];
    const i = all.indexOf(document.activeElement as HTMLButtonElement);
    const to = e.key === "ArrowDown" ? (i + 1) % all.length : e.key === "ArrowUp" ? (i - 1 + all.length) % all.length : e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    all[to].focus();
  };

  return (
    <span className="ar-pick" ref={host}>
      <button
        ref={btn}
        type="button"
        className="field ar-pick-btn"
        id={id}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="proj-tile proj-tile--sm" style={tint(value)}>
          <Icon name={icon} />
        </span>
        <span className="ar-pick-name">{name}</span>
        <Icon name="chevron-down" className="ar-chev" />
      </button>
      {open && (
        <div className="menu ar-pick-menu" id={menuId} role="menu" aria-label="Colour" onKeyDown={onMenuKey}>
          {COLOURS.map((c) => (
            <button
              key={c.id}
              type="button"
              role="menuitemradio"
              aria-checked={c.id === value}
              onClick={() => {
                onPick(c.id);
                setOpen(false);
                btn.current?.focus();
              }}
            >
              <span className="proj-tile proj-tile--sm" style={tint(c.id)}>
                <Icon name={icon} />
              </span>
              {c.name}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}

// ---------- one repository: ypacapy's connection form, cut to what a repository needs ----------

function AddForm({ item, index, review, edit, me }: {
  item: AddItem;
  /** the item's place in the list, when it is under review */
  index?: number;
  review?: { n: number; of: number; next: string | null };
  /** a repository already on Home, opened from its tile's Edit…: Save stores it and opens nothing */
  edit?: boolean;
  me: Identity | null;
}) {
  const st = useStore.getState();
  const id = useId();
  const hId = `${id}h`;
  const r = shown(item);
  const [name, setName] = useState(item.alias || r.name);
  const [busy, setBusy] = useState(false);
  // the name it showed when the edit opened, so the title holds still while the name is typed
  const [editing] = useState(item.alias || r.name);
  // the own identity typed before switching back to the global one, kept for switching again
  const lastOwn = useRef(item.identity);
  const own = item.identity !== null;
  const update = (patch: Partial<AddItem>) => st.updateItem(patch, index);

  const isSub = !!item.parent && item.pick === "self";
  const parentName = item.parent ? basename(norm(item.parent)) || item.parent : "";
  const title = edit ? `Edit ${editing}` : review ? `Review ${r.name}` : item.known ? `Open ${r.name}` : `Add ${r.name}`;
  const line = edit
    ? r.branch
      ? `${tilde(r.root)}, on ${r.branch}`
      : tilde(r.root)
    : review
    ? `Repository ${review.n} of ${review.of} from the drop. Nothing is added here: your changes go back to the list, and Add there adds them.`
    : item.known
      ? "Already on Home. What you change here applies to its tab and its tile."
      : r.branch
        ? `${tilde(r.root)}, on ${r.branch}`
        : tilde(r.root);
  const note = edit ? null : item.inside && item.pick === "self" ? (
    <>
      <code>{item.inside}</code> is a folder inside {r.name}, so {r.name} is what gets added.
    </>
  ) : isSub ? (
    `${r.name}, a submodule of ${parentName}${r.branch ? `, on ${r.branch}` : ""}.`
  ) : null;

  const setOwn = (on: boolean) => {
    if (on === own) return;
    if (on) update({ identity: lastOwn.current ?? { name: me?.name ?? "", email: me?.email ?? "" } });
    else {
      lastOwn.current = item.identity;
      update({ identity: null });
    }
  };
  const missing = own && (!item.identity?.name.trim() || !item.identity?.email.trim());
  const go = async () => {
    if (busy || missing) return;
    setBusy(true);
    try {
      await st.commitAdd();
    } finally {
      setBusy(false);
    }
  };
  const close = () => (review ? st.reviewItem(null) : st.cancelAdd());
  const global = me && (me.name || me.email) ? `${[me.name, me.email].filter(Boolean).join(", ")}, from your global git config` : "Not set in your global git config";

  return (
    <Dialog
      className="ask ar"
      labelledBy={hId}
      onClose={close}
      head={
        <header className="ask-head">
          <span className="proj-tile ar-badge" style={tint(item.colour)}>
            <Icon name={r.icon} />
          </span>
          <div>
            <h3 id={hId}>{title}</h3>
            <p>{line}</p>
          </div>
        </header>
      }
      footer={
        <footer className="ask-act">
          {review ? (
            <>
              {review.next && index !== undefined && (
                <button type="button" className="btn" onClick={() => st.reviewItem(index + 1)}>
                  Review {review.next} next
                </button>
              )}
              <button type="button" className="btn btn--primary" onClick={() => st.reviewItem(null)}>
                <Icon name="chevron-left" />
                Back to the list
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn" onClick={close}>
                Cancel
              </button>
              <button type="button" className="btn btn--primary" aria-disabled={busy || missing || undefined} onClick={() => void go()}>
                <Icon name={edit ? "check" : "folder-open"} />
                {edit ? "Save" : item.known ? "Save and open" : "Add and open"}
              </button>
            </>
          )}
        </footer>
      }
    >
      {note && (
        <div className="ar-note">
          <Icon name="circle-check" />
          <p>
            <strong>Found in the drop.</strong> {note}
          </p>
        </div>
      )}
      <div className="ar-id-panel">
        <div className="ar-f">
          <label htmlFor={`${id}n`}>Name</label>
          <input
            className="field"
            id={`${id}n`}
            value={name}
            placeholder={r.name}
            spellCheck={false}
            autoComplete="off"
            onChange={(e) => {
              setName(e.target.value);
              const v = e.target.value.trim();
              update({ alias: v === r.name ? "" : v });
            }}
          />
        </div>
        <div className="ar-f">
          <label htmlFor={`${id}c`}>Colour</label>
          <ColourPick id={`${id}c`} value={item.colour} icon={r.icon} onPick={(n) => update({ colour: n })} />
        </div>
      </div>
      <div className="ar-form">
        <span className="ar-l">Commit as</span>
        <div className="ar-c">
          {/* biome-ignore lint/a11y/useSemanticElements: a segmented control styled by .seg; a fieldset brings its own border, padding and min-width */}
          <span className="seg seg--lg" role="group" aria-label="Commit as">
            <button type="button" aria-pressed={!own} onClick={() => setOwn(false)}>
              Your global identity
            </button>
            <button type="button" aria-pressed={own} onClick={() => setOwn(true)}>
              Its own
            </button>
          </span>
          {!own && <span className="ar-help">{global}</span>}
        </div>
        {own && item.identity && (
          <>
            <label className="ar-l" htmlFor={`${id}un`}>
              Name
            </label>
            <div className="ar-c">
              <input
                className="field"
                id={`${id}un`}
                value={item.identity.name}
                spellCheck={false}
                autoComplete="off"
                onChange={(e) => item.identity && update({ identity: { ...item.identity, name: e.target.value } })}
              />
            </div>
            <label className="ar-l" htmlFor={`${id}ue`}>
              Email
            </label>
            <div className="ar-c">
              <input
                className="field"
                id={`${id}ue`}
                type="email"
                value={item.identity.email}
                spellCheck={false}
                autoComplete="off"
                onChange={(e) => item.identity && update({ identity: { ...item.identity, email: e.target.value } })}
              />
              <span className="ar-help">
                Written to {r.name}’s own <code>.git/config</code> as <code>user.name</code> and <code>user.email</code>, so the terminal uses them there too.
              </span>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}

// ---------- a submodule dropped or picked: asked first, before the form ----------

function SubAsk({ item }: { item: AddItem }) {
  const st = useStore.getState();
  const recent = useStore((s) => s.workspace.recent);
  const id = useId();
  const [pick, setPick] = useState<"self" | "parent">("self");
  const [busy, setBusy] = useState(false);
  const parent = item.parent ?? "";
  const parentName = basename(norm(parent)) || parent;
  // the parent's remote, for its tile's mark
  const [parentRemote, setParentRemote] = useState<string | null>(null);
  useEffect(() => {
    if (!parent) return;
    let live = true;
    api
      .probe([parent])
      .then((p) => live && setParentRemote(p[0]?.remote ?? null))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [parent]);

  const go = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await st.pickSub(pick);
    } finally {
      setBusy(false);
    }
  };
  const opt = (value: "self" | "parent", colour: number, icon: IconName, title: string, line: string) => (
    <label className="ar-opt">
      <input type="radio" name={`${id}which`} checked={pick === value} onChange={() => setPick(value)} />
      <span className="proj-tile" style={tint(colour)}>
        <Icon name={icon} />
      </span>
      <span className="ar-opt-text">
        <strong>{title}</strong>
        <span>{line}</span>
      </span>
    </label>
  );

  return (
    <Dialog
      className="ask ar"
      icon="tree-structure"
      title={`${item.name} is a submodule of ${parentName}`}
      sub={`Add just ${item.name}, or ${parentName}, the repository it sits in?`}
      onClose={() => st.cancelAdd()}
      footer={
        <footer className="ask-act">
          <button type="button" className="btn" onClick={() => st.cancelAdd()}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" aria-disabled={busy || undefined} onClick={() => void go()}>
            Continue
          </button>
        </footer>
      }
    >
      <fieldset className="ar-which">
        <legend className="visually-hidden">What to add</legend>
        {opt("self", item.colour, "tree-structure", `Just ${item.name}`, `${tilde(item.root)}. Its own tab, grouped with ${parentName}’s when both are open`)}
        {opt(
          "parent",
          colourOf(recent, parent),
          repoIcon({ sub: false, remote: parentRemote, holder: true }),
          parentName,
          `${tilde(parent)}. ${item.name} and its other submodules show under its Submodules`,
        )}
      </fieldset>
    </Dialog>
  );
}

// ---------- several folders: ypacapy's Import from clipboard list ----------

function ListDialog({ items, ticked, leftOut, me }: { items: AddItem[]; ticked: boolean[]; leftOut: string[]; me: Identity | null }) {
  const st = useStore.getState();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const n = items.length;
  const count = ticked.filter(Boolean).length;
  const go = async () => {
    if (busy || !count) return;
    setBusy(true);
    try {
      await st.commitAdd();
    } finally {
      setBusy(false);
    }
  };
  const left = leftOut.map((p) => basename(norm(p)) || p);
  const it = left.length === 1 ? "it" : "them";

  return (
    <Dialog
      className="ask ar ar--list"
      icon="folder-plus"
      title={`${WORDS[n] ?? n} repositories in the drop`}
      sub={`From ${n + leftOut.length} folders, ${n} with a repository. Tick the ones to add.`}
      onClose={() => st.cancelAdd()}
      footer={
        <footer className="ask-act">
          <button type="button" className="btn" onClick={() => st.cancelAdd()}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" aria-disabled={busy || !count || undefined} onClick={() => void go()}>
            <Icon name="plus" />
            Add {count} {count === 1 ? "repository" : "repositories"}
          </button>
        </footer>
      }
    >
      <ul className="ar-items" aria-label="Repositories in the drop">
        {items.map((x, i) => {
          const rid = `${id}${i}`;
          const sub = !!x.parent;
          const parentName = x.parent ? basename(norm(x.parent)) || x.parent : "";
          return (
            <li key={x.root} className="ar-item">
              <input type="checkbox" className="ar-check" id={rid} checked={!!ticked[i]} aria-describedby={`${rid}w`} onChange={(e) => st.setTicked(i, e.target.checked)} />
              <span className="proj-tile ar-item-tile" style={tint(x.colour)}>
                <Icon name={repoIcon({ sub: sub && x.pick === "self", remote: x.remote, holder: x.submodules })} />
              </span>
              <div className="ar-item-main">
                <label className="ar-item-name" htmlFor={rid}>
                  {x.alias || x.name}
                  <span className="ar-item-kind">{sub ? `Submodule of ${parentName}` : "Repository"}</span>
                </label>
                <code className="ar-item-where" id={`${rid}w`}>
                  {tilde(x.root)}
                </code>
                {x.branch && (
                  <span className="ar-item-meta">
                    <Icon name="git-branch" />
                    {x.branch}
                  </span>
                )}
                {sub && (
                  <span className="ar-item-meta ar-item-ask">
                    <Icon name="tree-structure" />A submodule of {parentName}. Add{" "}
                    {/* biome-ignore lint/a11y/useSemanticElements: an inline segmented control inside a sentence; a fieldset would break the line and bring its own border */}
                    <span className="seg ar-seg" role="group" aria-label={`What to add for ${x.name}`}>
                      <button type="button" aria-pressed={x.pick === "self"} onClick={() => void st.pickSub("self", i)}>
                        just {x.name}
                      </button>
                      <button type="button" aria-pressed={x.pick === "parent"} onClick={() => void st.pickSub("parent", i)}>
                        {parentName}
                      </button>
                    </span>
                  </span>
                )}
                <span className="ar-item-meta">
                  {x.identity ? `Commits as ${x.identity.name || x.identity.email}, its own identity` : me?.name ? `Commits as ${me.name}, your global identity` : "Commits as your global identity"}
                </span>
              </div>
              <button type="button" className="icon-btn ar-review" aria-label={`Review and edit ${x.alias || x.name}`} title="Review and edit" onClick={() => st.reviewItem(i)}>
                <Icon name="file-pen-line" />
              </button>
            </li>
          );
        })}
      </ul>
      {left.length > 0 && (
        <p className="ar-left">
          <Icon name="circle-alert" />
          <span>
            {and(left)} {left.length === 1 ? "is" : "are"} left out: no Git repository in {it}, or in any folder above {it}.
          </span>
        </p>
      )}
    </Dialog>
  );
}
