import "./SettingsModal.css";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { open as openFile } from "@tauri-apps/plugin-dialog";
import { useStore } from "../store";
import type { SettingsSection } from "../store/types";
import { DEFAULT_SETTINGS, type DataPaths, type GitTool, type Identity, type Remote, type Settings } from "../types";
import { api, errText } from "../lib/api";
import { useCli } from "../lib/cli";
import { MONO_FALLBACK, MONO_FONTS, UI_FALLBACK, UI_FONTS, face, stack, systemFonts } from "../lib/fonts";
import { tilde } from "../lib/platform";
import { DEFAULT_SCHEME } from "../lib/themes";
import { Icon, type IconName } from "./Icon";
import { Dialog } from "./Dialog";
import { Ask } from "./Ask";
import { SetPicker, type PickItem } from "./SetPicker";
import { SchemePicker } from "./SchemePicker";

// ---------- Settings ----------
// ypacapy's wide Settings dialog: the section list on the left, one pane at a time on the right. The open repository's
// own settings sit on top (git's config and .gitignore, written straight away), the app-wide ones under them
// (settings.toml, through setSettings). Preview: .hallmark/preview/settings.html, built by .hallmark/build/settings.mjs.

type NavItem = { key: SettingsSection; icon: IconName; label: string };
const REPO_NAV: NavItem[] = [
  { key: "remotes", icon: "link", label: "Remotes" },
  { key: "repo-identity", icon: "id-card", label: "Identity here" },
  { key: "ignore", icon: "eye-off", label: "Ignored files" },
];
const GLOBAL_NAV: NavItem[] = [
  { key: "identity", icon: "id-card", label: "Identity" },
  { key: "appearance", icon: "type", label: "Appearance" },
  { key: "commits", icon: "git-commit-horizontal", label: "Commits" },
  { key: "sync", icon: "arrow-up-down", label: "Pull and push" },
  { key: "submodules", icon: "tree-structure", label: "Submodules" },
  { key: "accounts", icon: "key-round", label: "Accounts" },
  { key: "tools", icon: "wrench", label: "Tools" },
  { key: "data", icon: "hard-drive", label: "Data on this Mac" },
  { key: "updates", icon: "circle-arrow-down", label: "Updates" },
];
const REPO_KEYS = new Set<SettingsSection>(REPO_NAV.map((n) => n.key));

const useSet = () => useStore((s) => s.setSettings);
/** a failed read or write as a notice; outside act, so the panes that write git config or settings say it themselves */
const fail = (text: string, e: unknown) => useStore.getState().notify({ tone: "error", text, detail: errText(e) });

export function SettingsModal() {
  const section = useStore((s) => s.settingsOpen);
  const repo = useStore((s) => (s.active === "home" ? null : (s.repos[s.active] ?? null)));
  const openSettings = useStore((s) => s.openSettings);
  const closeSettings = useStore((s) => s.closeSettings);

  // a repository's section with no repository open (Settings opened from Home) falls back to Identity
  const key: SettingsSection = section && (repo || !REPO_KEYS.has(section)) ? section : "identity";
  const navItem = (n: NavItem) => (
    <li key={n.key}>
      <button type="button" aria-current={key === n.key} onClick={() => openSettings(n.key)}>
        <Icon name={n.icon} />
        {n.label}
      </button>
    </li>
  );

  // the head: a tinted tile and the title, close at the right. No sub line: the nav's first group names the repository
  const head = (
    <div className="sh-head">
      <span className="sh-tile">
        <Icon name="settings-2" />
      </span>
      <div className="sh-title">
        <h2 id="set-t">Settings</h2>
      </div>
      <button type="button" className="icon-btn sh-close" aria-label="Close" title="Close  Esc" onClick={closeSettings}>
        <Icon name="x" />
      </button>
    </div>
  );
  return (
    <>
      <Dialog wide className="set-dlg" head={head} labelledBy="set-t" onClose={closeSettings}>
        <div className="vars settings">
          <ul>
            {repo && <li className="group">{repo.name}</li>}
            {repo && REPO_NAV.map(navItem)}
            {repo && <li className="group">Everywhere</li>}
            {GLOBAL_NAV.map(navItem)}
          </ul>
          <div className="set-panes">
            {key === "remotes" && repo && <RemotesPane key={repo.root} root={repo.root} name={repo.name} />}
            {key === "repo-identity" && repo && <RepoIdentityPane key={repo.root} root={repo.root} name={repo.name} />}
            {key === "ignore" && repo && <IgnorePane key={repo.root} root={repo.root} />}
            {key === "identity" && <IdentityPane />}
            {key === "appearance" && <AppearancePane />}
            {key === "commits" && <CommitsPane />}
            {key === "sync" && <SyncPane />}
            {key === "submodules" && <SubmodulesSetPane />}
            {key === "accounts" && <AccountsPane />}
            {key === "tools" && <ToolsPane />}
            {key === "data" && <DataPane />}
            {key === "updates" && <UpdatesPane />}
          </div>
        </div>
      </Dialog>
      <RemoteDialogs />
    </>
  );
}

/** The add-remote and edit-remote dialogs, drawn while store.dialog asks for one. Settings draws them over itself;
 *  App mounts RemoteDialogHost too, for a menu elsewhere (Branches' origin group) asking with Settings closed. */
function RemoteDialogs() {
  const dialog = useStore((s) => s.dialog);
  if (dialog?.kind === "add-remote") return <RemoteDialog key="add" root={dialog.root} />;
  if (dialog?.kind === "edit-remote" && dialog.arg) return <RemoteDialog key={dialog.arg} root={dialog.root} name={dialog.arg} />;
  return null;
}

/** RemoteDialogs while Settings is closed (while it is open, it draws them itself) */
export function RemoteDialogHost() {
  const settingsOpen = useStore((s) => s.settingsOpen !== null);
  return settingsOpen ? null : <RemoteDialogs />;
}

// ---------- the rows: settings.mjs's item, sw, unit, choice, seg, text, path ----------

/** under: a path set right below the label (the git and nyct commands), so the control column keeps only buttons */
function Item({ label, desc, htmlFor, under, children }: { label: ReactNode; desc?: ReactNode; htmlFor?: string; under?: ReactNode; children?: ReactNode }) {
  return (
    <div className="set-item">
      <div className="set-text">
        {htmlFor ? <label htmlFor={htmlFor}>{label}</label> : <span className="set-label">{label}</span>}
        {under && <Path>{under}</Path>}
        {desc && <span className="desc">{desc}</span>}
      </div>
      <div className="set-ctl">{children}</div>
    </div>
  );
}

function Pane({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="set-pane">
      <h3>{title}</h3>
      {children}
    </div>
  );
}

function Switch({ id, on, disabled, onChange }: { id: string; on: boolean; disabled?: boolean; onChange: (on: boolean) => void }) {
  return <input id={id} className="switch" type="checkbox" role="switch" checked={on} aria-checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />;
}

/** a whole number with its unit inside the field; it saves on Enter or leaving the field, a bad value goes back */
function Unit({ id, value, unit, min, max, onChange }: { id: string; value: number; unit: string; min: number; max: number; onChange: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const n = Number(text.trim());
  const bad = !/^\d+$/.test(text.trim()) || n < min || n > max;
  const commit = () => {
    if (bad) setText(String(value));
    else if (n !== value) onChange(n);
  };
  return (
    <span className="unit-field">
      <input
        id={id}
        className="field"
        inputMode="numeric"
        value={text}
        aria-invalid={bad || undefined}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && commit()}
      />
      <span className="unit">{unit}</span>
    </span>
  );
}

function Choice<T extends string>({ id, value, options, onChange }: { id: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <span className="select-wrap">
      <select id={id} className="field set-choice" value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
      <Icon name="chevron-down" className="select-chev" />
    </span>
  );
}

function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset brings its own border, padding and min-width; the segmented control is a styled div
    <div className="seg seg--lg" role="group" aria-label={label}>
      {options.map(([v, t]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>
          {t}
        </button>
      ))}
    </div>
  );
}

const Path = ({ children }: { children: ReactNode }) => <span className="set-path">{children}</span>;

// ---------- the repository's own: git writes them at once ----------

function RemotesPane({ root, name }: { root: string; name: string }) {
  const [remotes, setRemotes] = useState<Remote[] | null>(null);
  const openDialog = useStore((s) => s.openDialog);
  // read again when a remote dialog closes, and after any write (refresh brings a new snapshot): both are deps on purpose
  const dialogOpen = useStore((s) => s.dialog !== null);
  const snap = useStore((s) => s.repos[root]?.snap);
  // biome-ignore lint/correctness/useExhaustiveDependencies: dialogOpen and snap are not read; they re-run the read when a dialog closes or a write lands
  useEffect(() => {
    let live = true;
    api.remotes(root).then(
      (r) => live && setRemotes(r),
      (e) => live && fail("Couldn't read the remotes", e),
    );
    return () => {
      live = false;
    };
  }, [root, dialogOpen, snap]);
  return (
    <Pane title={`Remotes of ${name}`}>
      {remotes && remotes.length > 0 && (
        <div className="set-list">
          {remotes.map((r) => (
            <Item key={r.name} label={r.name} desc={r.push_url && r.push_url !== r.fetch_url ? `Fetch, and push to ${r.push_url}` : "Fetch and push"}>
              <Path>{r.fetch_url}</Path>
              <button type="button" className="btn" onClick={() => openDialog("edit-remote", r.name)}>
                Edit…
              </button>
            </Item>
          ))}
        </div>
      )}
      <button type="button" className="btn" onClick={() => openDialog("add-remote")}>
        <Icon name="plus" />
        Add a remote…
      </button>
    </Pane>
  );
}

/** add-remote, and edit-remote (arg: its name): the URL, and Remove behind an ask */
function RemoteDialog({ root, name }: { root: string; name?: string }) {
  const act = useStore((s) => s.act);
  const closeDialog = useStore((s) => s.closeDialog);
  const [remoteName, setRemoteName] = useState(name ?? "");
  const [url, setUrl] = useState("");
  const [was, setWas] = useState("");
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    api.remotes(root).then(
      (list) => {
        if (!live) return;
        const r = name ? list.find((x) => x.name === name) : undefined;
        if (r) {
          setUrl(r.fetch_url);
          setWas(r.fetch_url);
        } else if (!name && !list.some((x) => x.name === "origin")) setRemoteName("origin");
      },
      (e) => live && fail("Couldn't read the remotes", e),
    );
    return () => {
      live = false;
    };
  }, [root, name]);

  const n = remoteName.trim(), u = url.trim();
  const ready = !!n && !!u && !/\s/.test(n) && (!name || u !== was);
  const save = async () => {
    if (!ready || busy) return;
    setBusy(true);
    const ok = name ? await act(root, `Change the URL of ${name}`, () => api.remoteSetUrl(root, name, u).then(() => true)) : await act(root, `Add remote ${n}`, () => api.remoteAdd(root, n, u).then(() => true));
    setBusy(false);
    if (ok) closeDialog();
  };
  const remove = async () => {
    if (!name) return;
    setBusy(true);
    const ok = await act(root, `Remove remote ${name}`, () => api.remoteRemove(root, name).then(() => true));
    setBusy(false);
    if (ok) closeDialog();
  };

  if (removing && name)
    return (
      <Ask
        tone="danger"
        icon="trash-2"
        title={`Remove ${name}?`}
        sub="Its branches on this Mac go with it. Nothing changes on the server."
        cancel="Keep it"
        go="Remove remote"
        goIcon="trash-2"
        danger
        busy={busy}
        onGo={() => void remove()}
        onClose={() => setRemoving(false)}
      />
    );
  return (
    <Dialog title={name ? `Edit ${name}` : "Add a remote"} icon="link" onClose={closeDialog}>
      <form
        className="set-remote-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        {!name && (
          <label>
            Name
            <input className="field" value={remoteName} onChange={(e) => setRemoteName(e.target.value)} spellCheck={false} autoComplete="off" autoFocus />
          </label>
        )}
        <label>
          URL
          <input className="field" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="git@github.com:you/repo.git" spellCheck={false} autoComplete="off" autoFocus={!!name} />
        </label>
        <footer>
          {name && (
            <button type="button" className="btn btn--quiet set-remote-remove" onClick={() => setRemoving(true)}>
              <Icon name="trash-2" />
              Remove…
            </button>
          )}
          <button type="button" className="btn" onClick={closeDialog}>
            Cancel
          </button>
          <button type="submit" className="btn btn--primary" disabled={!ready || busy}>
            {name ? "Save" : "Add remote"}
          </button>
        </footer>
      </form>
    </Dialog>
  );
}

function RepoIdentityPane({ root, name }: { root: string; name: string }) {
  const act = useStore((s) => s.act);
  const [here, setHere] = useState<Identity | null>(null);
  const [global, setGlobal] = useState<Identity | null>(null);
  const [own, setOwn] = useState(false);
  const [who, setWho] = useState({ name: "", email: "" });
  const saved = useRef({ name: "", email: "" });
  useEffect(() => {
    let live = true;
    Promise.all([api.identity(root), api.identity(null)]).then(
      ([h, g]) => {
        if (!live) return;
        const mine = h.scope === "local";
        setHere(h);
        setGlobal(g);
        setOwn(mine);
        const v = mine ? { name: h.name ?? "", email: h.email ?? "" } : { name: "", email: "" };
        setWho(v);
        saved.current = v;
      },
      (e) => live && fail("Couldn't read the identity", e),
    );
    return () => {
      live = false;
    };
  }, [root]);

  // the repository's own name and email are written once both are filled in; switching off drops them
  const save = async () => {
    const v = { name: who.name.trim(), email: who.email.trim() };
    if (!own || !v.name || !v.email || (v.name === saved.current.name && v.email === saved.current.email)) return;
    const ok = await act(root, `Set the identity in ${name}`, () => api.setIdentity(root, v.name, v.email, here?.sign ?? false).then(() => true));
    if (ok) saved.current = v;
  };
  const toggle = async (on: boolean) => {
    setOwn(on);
    if (on || !saved.current.name) return;
    const ok = await act(root, `Use your global identity in ${name}`, () => api.unsetRepoIdentity(root).then(() => true));
    if (ok) {
      saved.current = { name: "", email: "" };
      setWho({ name: "", email: "" });
    } else setOwn(true);
  };
  const g = global ? [global.name, global.email].filter(Boolean).join(", ") : "";
  return (
    <Pane title={`Identity in ${name}`}>
      <div className="set-list">
        <Item label="Use a different name or email here" desc={g ? `Otherwise commits here use your global identity: ${g}` : "Otherwise commits here use your global identity"} htmlFor="set-own-id">
          <Switch id="set-own-id" on={own} disabled={!here} onChange={(on) => void toggle(on)} />
        </Item>
        <Item label="Name" htmlFor="set-repo-name">
          <input
            id="set-repo-name"
            className="field set-text-field"
            value={who.name}
            placeholder={global?.name ?? ""}
            disabled={!own}
            onChange={(e) => setWho({ ...who, name: e.target.value })}
            onBlur={() => void save()}
            onKeyDown={(e) => e.key === "Enter" && void save()}
          />
        </Item>
        <Item label="Email" desc="For example your work address in a work repository" htmlFor="set-repo-email">
          <input
            id="set-repo-email"
            className="field set-text-field"
            value={who.email}
            placeholder={global?.email ?? ""}
            disabled={!own}
            onChange={(e) => setWho({ ...who, email: e.target.value })}
            onBlur={() => void save()}
            onKeyDown={(e) => e.key === "Enter" && void save()}
          />
        </Item>
      </div>
    </Pane>
  );
}

function IgnorePane({ root }: { root: string }) {
  const act = useStore((s) => s.act);
  const [saved, setSaved] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    let live = true;
    api.ignoreRead(root).then(
      (t) => {
        if (!live) return;
        setSaved(t);
        setText(t);
        setEditing(t.length > 0);
      },
      (e) => live && fail("Couldn't read .gitignore", e),
    );
    return () => {
      live = false;
    };
  }, [root]);
  const save = async () => {
    const ok = await act(root, "Save .gitignore", () => api.ignoreWrite(root, text).then(() => true));
    if (ok) setSaved(text);
  };
  const none = saved === "";
  return (
    <Pane title="Ignored files">
      <div className="set-list">
        <Item label=".gitignore" desc={none && !editing ? "Shared with everyone through the repository. This one has none yet." : "Shared with everyone through the repository"}>
          {none && !editing ? (
            <button type="button" className="btn" onClick={() => setEditing(true)}>
              <Icon name="plus" />
              Create .gitignore
            </button>
          ) : (
            editing && (
              <button type="button" className="btn btn--primary" disabled={saved === null || text === saved} onClick={() => void save()}>
                Save
              </button>
            )
          )}
        </Item>
        {editing && (
          <div className="set-ignore">
            <textarea
              className="field set-ignore-text"
              aria-label=".gitignore"
              value={text}
              spellCheck={false}
              // biome-ignore lint/a11y/noAutofocus: an empty .gitignore opens with its field focused, ready to type into
              autoFocus={none}
              placeholder={"node_modules/\n*.log"}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "s" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  if (text !== saved) void save();
                }
              }}
            />
          </div>
        )}
      </div>
    </Pane>
  );
}

// ---------- Everywhere ----------

function IdentityPane() {
  const [id, setId] = useState<Identity | null>(null);
  const [who, setWho] = useState({ name: "", email: "" });
  useEffect(() => {
    let live = true;
    api.identity(null).then(
      (x) => {
        if (!live) return;
        setId(x);
        setWho({ name: x.name ?? "", email: x.email ?? "" });
      },
      (e) => live && fail("Couldn't read your identity", e),
    );
    return () => {
      live = false;
    };
  }, []);
  // git's own user.name and user.email, so it is written at once; both must be there
  const save = async (sign = id?.sign ?? false) => {
    const v = { name: who.name.trim(), email: who.email.trim() };
    if (!id || !v.name || !v.email || (v.name === (id.name ?? "") && v.email === (id.email ?? "") && sign === id.sign)) return;
    try {
      await api.setIdentity(null, v.name, v.email, sign);
      setId({ ...id, name: v.name, email: v.email, sign });
    } catch (e) {
      fail("Couldn't save your identity", e);
    }
  };
  const field = (k: "name" | "email", fid: string) => (
    <input
      id={fid}
      className="field set-text-field"
      value={who[k]}
      disabled={!id}
      onChange={(e) => setWho({ ...who, [k]: e.target.value })}
      onBlur={() => void save()}
      onKeyDown={(e) => e.key === "Enter" && void save()}
    />
  );
  return (
    <Pane title="Identity">
      <div className="set-list">
        <Item label="Name" desc="On every commit you make" htmlFor="set-name">
          {field("name", "set-name")}
        </Item>
        <Item label="Email" htmlFor="set-email">
          {field("email", "set-email")}
        </Item>
        <Item label="Sign your commits" desc="With your SSH or GPG key, so others can check a commit is yours" htmlFor="set-sign">
          <Switch id="set-sign" on={id?.sign ?? false} disabled={!id || !who.name.trim() || !who.email.trim()} onChange={(on) => void save(on)} />
        </Item>
      </div>
      <p className="set-note">
        <Icon name="info" />
        This is git's own setting (user.name and user.email), so the terminal uses it too.
      </p>
    </Pane>
  );
}

/** What a font or size menu has highlighted, shown on the sample until the menu closes. A font of "" is the default. */
type Peek = { ui?: string; code?: string; uiSize?: number; codeSize?: number };

/*
 * One font row (ypacapy's FontRow): a font picker (a glyph, the family in its own face; search, the default first, the
 * families in their own faces, Use "…" for one the scan missed) and a size picker that marks the default. Both peek
 * on the sample.
 */
function FontRow(p: {
  id: string;
  label: string;
  desc: string;
  placeholder: string;
  heading: string;
  mono: boolean;
  lead: IconName;
  fonts: string[];
  font: string;
  size: number;
  sizes: number[];
  defaultSize: number;
  onFont: (v: string) => void;
  onSize: (n: number) => void;
  onPeekFont: (v: string | null) => void;
  onPeekSize: (n: number | null) => void;
}) {
  // every word must hit the family; no search shows the default first. A family the scan missed can be typed in.
  const fontItems = (q: string): PickItem[] => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const rows: PickItem[] = words.length ? [] : [{ value: "", label: p.placeholder, group: "Default", unset: true }];
    for (const f of p.fonts) if (words.every((w) => f.toLowerCase().includes(w))) rows.push({ value: f, label: f, group: p.heading, style: { fontFamily: face(f, p.mono) } });
    const typed = q.trim();
    if (typed && !p.fonts.some((f) => f.toLowerCase() === typed.toLowerCase())) rows.push({ value: typed, label: typed, use: true });
    return rows;
  };
  return (
    <Item label={p.label} desc={p.desc} htmlFor={p.id}>
      <SetPicker
        id={p.id}
        label={p.label}
        className="set-font"
        menuClass="set-font-menu"
        lead={<Icon name={p.lead} />}
        face={
          p.font ? (
            <span className="name" style={{ fontFamily: face(p.font, p.mono) }}>
              {p.font}
            </span>
          ) : (
            <span className="name unset">{p.placeholder}</span>
          )
        }
        value={p.font}
        items={fontItems}
        search="Search fonts"
        empty="No font matches"
        onPick={(v) => p.onFont(v.trim())}
        onPeek={p.onPeekFont}
      />
      <SetPicker
        id={`${p.id}-size`}
        label={`${p.label} size`}
        className="set-size"
        menuClass="set-size-menu"
        face={<span className="name">{p.size}</span>}
        value={String(p.size)}
        items={() => p.sizes.map((n) => ({ value: String(n), label: String(n), meta: n === p.defaultSize ? "default" : undefined }))}
        onPick={(v) => p.onSize(Number(v))}
        onPeek={(v) => p.onPeekSize(v === null ? null : Number(v))}
      />
    </Item>
  );
}

function AppearancePane() {
  const s = useStore((st) => st.settings);
  const set = useSet();
  const mode = s.theme.mode;
  const [fonts, setFonts] = useState({ all: UI_FONTS, mono: MONO_FONTS });
  useEffect(() => {
    let live = true;
    void systemFonts().then((f) => {
      if (live && f.all.length) setFonts({ all: f.all, mono: f.mono.length ? f.mono : MONO_FONTS });
    });
    return () => {
      live = false;
    };
  }, []);
  const [peek, setPeek] = useState<Peek>({});
  const peekKey = <K extends keyof Peek>(k: K) => (v: Peek[K] | null) => setPeek((x) => ({ ...x, [k]: v ?? undefined }));
  // the highlighted font or size on a sample line; nothing highlighted leaves the line on the app's own
  const peekStyle = (font: string | undefined, fallback: string, size: number | undefined): CSSProperties => ({
    ...(font !== undefined && { fontFamily: stack(font, fallback) ?? fallback }),
    ...(size && { fontSize: `${size}px` }),
  });
  const fontsTo = (patch: Partial<Settings["fonts"]>) => set((x) => ({ ...x, fonts: { ...x.fonts, ...patch } }));
  const diffTo = (patch: Partial<Settings["diff"]>) => set((x) => ({ ...x, diff: { ...x.diff, ...patch } }));
  const scheme = (slot: "light" | "dark") => (id: string) => set((x) => ({ ...x, theme: { ...x.theme, [slot]: id } }));
  return (
    <div className="set-pane">
      <h3>Appearance</h3>
      <div className="set-list">
        <Item label="Theme" desc="Auto follows your Mac">
          <Seg label="Theme" value={mode} options={[["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]] as const} onChange={(m) => set((x) => ({ ...x, theme: { ...x.theme, mode: m } }))} />
        </Item>
        {mode === "auto" ? (
          <>
            <Item label="Light theme" desc="Used while your Mac is light" htmlFor="set-scheme-light">
              <SchemePicker id="set-scheme-light" slot="light" label="Light theme" value={s.theme.light || DEFAULT_SCHEME.light} onChange={scheme("light")} />
            </Item>
            <Item label="Dark theme" desc="Used while your Mac is dark" htmlFor="set-scheme-dark">
              <SchemePicker id="set-scheme-dark" slot="dark" label="Dark theme" value={s.theme.dark || DEFAULT_SCHEME.dark} onChange={scheme("dark")} />
            </Item>
          </>
        ) : (
          <Item label="Color scheme" desc={`Any ${mode} scheme`} htmlFor="set-scheme">
            <SchemePicker id="set-scheme" slot={mode} label="Color scheme" value={s.theme[mode] || DEFAULT_SCHEME[mode]} onChange={scheme(mode)} />
          </Item>
        )}
        <Item label="Compact rows" desc="More files and commits on screen" htmlFor="set-compact">
          <Switch id="set-compact" on={s.compact} onChange={(on) => set((x) => ({ ...x, compact: on }))} />
        </Item>
        <FontRow
          id="set-ui-font"
          label="Interface font"
          desc="Menus, lists, tabs and dialogs"
          placeholder="System default"
          heading="Installed"
          mono={false}
          lead="type"
          fonts={fonts.all}
          font={s.fonts.ui}
          size={s.fonts.uiSize}
          sizes={[12, 13, 14, 15, 16]}
          defaultSize={DEFAULT_SETTINGS.fonts.uiSize}
          onFont={(ui) => fontsTo({ ui })}
          onSize={(uiSize) => fontsTo({ uiSize })}
          onPeekFont={peekKey("ui")}
          onPeekSize={peekKey("uiSize")}
        />
        <FontRow
          id="set-code-font"
          label="Code font"
          desc="Diffs, the conflict view, hashes and the command log"
          placeholder="System monospace"
          heading="Monospaced"
          mono
          lead="code"
          fonts={fonts.mono}
          font={s.fonts.code}
          size={s.fonts.codeSize}
          sizes={[11, 12, 13, 14, 15, 16, 18]}
          defaultSize={DEFAULT_SETTINGS.fonts.codeSize}
          onFont={(code) => fontsTo({ code })}
          onSize={(codeSize) => fontsTo({ codeSize })}
          onPeekFont={peekKey("code")}
          onPeekSize={peekKey("codeSize")}
        />
        {/* biome-ignore lint/a11y/useSemanticElements: a fieldset brings its own border, padding and min-width; the sample is a styled div */}
        <div className="set-sample" role="group" aria-label="Sample">
          <span className="set-sample-ui" style={peekStyle(peek.ui, UI_FALLBACK, peek.uiSize)}>
            Stream CSV rows to the response <span className="muted">src/export/csv.rs</span>
          </span>
          <code style={peekStyle(peek.code, MONO_FALLBACK, peek.codeSize)}>+ w.flush().await.map_err(ExportError::Write)?;</code>
        </div>
      </div>
      <h3>Diffs</h3>
      <div className="set-list">
        <Item label="Diff layout">
          <Seg label="Diff layout" value={s.diff.layout} options={[["unified", "Unified"], ["split", "Side by side"]] as const} onChange={(layout) => diffTo({ layout })} />
        </Item>
        <Item label="Wrap long lines" desc="In unified diffs. Side by side always wraps." htmlFor="set-diff-wrap">
          <Switch id="set-diff-wrap" on={s.diff.wrap} onChange={(wrap) => diffTo({ wrap })} />
        </Item>
        <Item label="Tab width" desc="Spaces per tab" htmlFor="set-tab">
          <Choice id="set-tab" value={String(s.diff.tabWidth) as "2" | "4" | "8"} options={[["2", "2"], ["4", "4"], ["8", "8"]] as const} onChange={(v) => diffTo({ tabWidth: Number(v) as 2 | 4 | 8 })} />
        </Item>
        <Item label="Show whitespace changes" desc="Off hides lines that only changed indentation" htmlFor="set-ws">
          <Switch id="set-ws" on={s.diff.showWhitespace} onChange={(showWhitespace) => diffTo({ showWhitespace })} />
        </Item>
      </div>
      <button
        type="button"
        className="btn set-reset"
        onClick={() => set((x) => ({ ...x, theme: DEFAULT_SETTINGS.theme, compact: DEFAULT_SETTINGS.compact, fonts: DEFAULT_SETTINGS.fonts, diff: DEFAULT_SETTINGS.diff }))}
      >
        <Icon name="rotate-ccw" />
        Reset to defaults
      </button>
    </div>
  );
}

function CommitsPane() {
  const c = useStore((st) => st.settings.commit);
  const set = useSet();
  const to = (patch: Partial<Settings["commit"]>) => set((x) => ({ ...x, commit: { ...x.commit, ...patch } }));
  return (
    <Pane title="Commits">
      <div className="set-list">
        <Item label="Summary length" desc="The counter turns red past this" htmlFor="set-sum">
          <Unit id="set-sum" value={c.summaryLength} unit="chars" min={20} max={200} onChange={(summaryLength) => to({ summaryLength })} />
        </Item>
        <Item label="Wrap the description" desc="At the same width, when you commit" htmlFor="set-wrap">
          <Switch id="set-wrap" on={c.wrapDescription} onChange={(wrapDescription) => to({ wrapDescription })} />
        </Item>
        <Item label="Commit button" desc="What a click does. The other one stays in its menu." htmlFor="set-commit-btn">
          <Choice id="set-commit-btn" value={c.button} options={[["commit", "Commit"], ["commit-push", "Commit and push"]] as const} onChange={(button) => to({ button })} />
        </Item>
        <Item label="Save a stash before discarding" desc="So Discard can always be taken back from Stashes" htmlFor="set-discard-stash">
          <Switch id="set-discard-stash" on={c.stashBeforeDiscard} onChange={(stashBeforeDiscard) => to({ stashBeforeDiscard })} />
        </Item>
      </div>
    </Pane>
  );
}

function SyncPane() {
  const y = useStore((st) => st.settings.sync);
  const set = useSet();
  const to = (patch: Partial<Settings["sync"]>) => set((x) => ({ ...x, sync: { ...x.sync, ...patch } }));
  return (
    <Pane title="Pull and push">
      <div className="set-list">
        <Item label="Pull with" desc="Merge never rewrites your commits. Rebase keeps history in one line.">
          <Seg label="Pull with" value={y.pull} options={[["merge", "Merge"], ["rebase", "Rebase"]] as const} onChange={(pull) => to({ pull })} />
        </Item>
        <Item label="Fetch in the background" desc="0 turns it off" htmlFor="set-fetch">
          <Unit id="set-fetch" value={y.fetchMinutes} unit="min" min={0} max={1440} onChange={(fetchMinutes) => to({ fetchMinutes })} />
        </Item>
        <Item label="Forget branches deleted on origin" desc="When fetching" htmlFor="set-prune">
          <Switch id="set-prune" on={y.prune} onChange={(prune) => to({ prune })} />
        </Item>
        <Item label="Push tags with their commits" htmlFor="set-tags">
          <Switch id="set-tags" on={y.pushTags} onChange={(pushTags) => to({ pushTags })} />
        </Item>
        <Item label="Ask before replacing what origin has" desc="Push, replacing what origin has, always shows what it removes" htmlFor="set-force-ask">
          <Switch id="set-force-ask" on={y.askBeforeForce} onChange={(askBeforeForce) => to({ askBeforeForce })} />
        </Item>
      </div>
    </Pane>
  );
}

function SubmodulesSetPane() {
  const m = useStore((st) => st.settings.submodules);
  const set = useSet();
  const to = (patch: Partial<Settings["submodules"]>) => set((x) => ({ ...x, submodules: { ...x.submodules, ...patch } }));
  return (
    <Pane title="Submodules">
      <div className="set-list">
        <Item label="Update submodules when you switch branch" desc="Each one checks out what the branch records" htmlFor="set-sub-recurse">
          <Switch id="set-sub-recurse" on={m.updateOnSwitch} onChange={(updateOnSwitch) => to({ updateOnSwitch })} />
        </Item>
        <Item label="Fetch submodules" desc="With the superproject" htmlFor="set-sub-fetch">
          <Choice
            id="set-sub-fetch"
            value={m.fetch}
            options={[["changed", "When the recorded commit changed"], ["always", "Always"], ["never", "Never"]] as const}
            onChange={(fetch) => to({ fetch })}
          />
        </Item>
        <Item label="Warn before recording a commit that is not pushed" desc="Nobody else could check out the superproject" htmlFor="set-sub-warn">
          <Switch id="set-sub-warn" on={m.warnUnpushed} onChange={(warnUnpushed) => to({ warnUnpushed })} />
        </Item>
        <Item label="Open a submodule in" htmlFor="set-sub-open">
          <Choice id="set-sub-open" value={m.openIn} options={[["tab", "A new tab"], ["same", "The same tab"]] as const} onChange={(openIn) => to({ openIn })} />
        </Item>
      </div>
    </Pane>
  );
}

// Signing in to a host needs its OAuth flow, which nyct doesn't have yet: the rows are there, their buttons off.
function AccountsPane() {
  const keychain = useStore((st) => st.settings.accounts.keychain);
  const set = useSet();
  const host = (h: string) => (
    <Item key={h} label={h} desc="Not signed in">
      <button type="button" className="btn" disabled>
        Sign in…
      </button>
    </Item>
  );
  return (
    <Pane title="Accounts">
      <div className="set-list">{["GitHub", "GitLab", "Bitbucket"].map(host)}</div>
      <h3>SSH and passwords</h3>
      <div className="set-list">
        <Item label="SSH keys" desc="nyct uses the keys git uses: ~/.ssh and your SSH agent">
          {/* reveal works inside a repository only; ~/.ssh is outside every one */}
          <button type="button" className="btn" disabled>
            <Icon name="folder-open" />
            Show in Finder
          </button>
        </Item>
        <Item label="Remember HTTPS passwords" desc="In the macOS Keychain" htmlFor="set-keychain">
          <Switch id="set-keychain" on={keychain} onChange={(on) => set((x) => ({ ...x, accounts: { keychain: on } }))} />
        </Item>
      </div>
    </Pane>
  );
}

const CHOOSE = "choose-an-app";
const EDITORS = ["Visual Studio Code", "Zed", "Sublime Text", "Xcode"];
const TERMINALS = ["Terminal", "iTerm", "Ghostty", "Warp"];
const MERGE_TOOLS = ["nyct", "FileMerge", "Kaleidoscope", "From git config"];

/** an app picked from the list, or Choose an app… for any other in /Applications; a saved one not in the list stays listed */
function AppChoice({ id, value, apps, chooser, onChange }: { id: string; value: string; apps: string[]; chooser: boolean; onChange: (v: string) => void }) {
  const list = apps.includes(value) || !value ? apps : [...apps, value];
  const options = [...list.map((a) => [a, a] as const), ...(chooser ? [[CHOOSE, "Choose an app…"] as const] : [])];
  const choose = async () => {
    try {
      const picked = await openFile({ defaultPath: "/Applications", directory: false, multiple: false, filters: [{ name: "Applications", extensions: ["app"] }] });
      const path = typeof picked === "string" ? picked : null;
      if (path) onChange(path.replace(/\/+$/, "").split("/").pop()!.replace(/\.app$/, ""));
    } catch (e) {
      fail("Couldn't open the app picker", e);
    }
  };
  return <Choice id={id} value={value} options={options} onChange={(v) => (v === CHOOSE ? void choose() : onChange(v))} />;
}

function ToolsPane() {
  const t = useStore((st) => st.settings.tools);
  const set = useSet();
  const to = (patch: Partial<Settings["tools"]>) => set((x) => ({ ...x, tools: { ...x.tools, ...patch } }));
  const [git, setGit] = useState<GitTool | null>(null);
  useEffect(() => {
    let live = true;
    api.gitTool().then(
      (g) => live && setGit(g),
      (e) => live && fail("Couldn't find git", e),
    );
    return () => {
      live = false;
    };
  }, []);
  return (
    <Pane title="Tools">
      <div className="set-list">
        <Item label="Editor" desc="Open in editor, from a file or a line" htmlFor="set-editor">
          <AppChoice id="set-editor" value={t.editor} apps={EDITORS} chooser onChange={(editor) => to({ editor })} />
        </Item>
        <Item label="Terminal" desc="Open in terminal, from a repository tab" htmlFor="set-term">
          <AppChoice id="set-term" value={t.terminal} apps={TERMINALS} chooser onChange={(terminal) => to({ terminal })} />
        </Item>
        <Item label="Merge tool" desc="For conflicts you would rather solve elsewhere" htmlFor="set-merge">
          <AppChoice id="set-merge" value={t.mergeTool} apps={MERGE_TOOLS} chooser={false} onChange={(mergeTool) => to({ mergeTool })} />
        </Item>
        <Item label="git" desc={git ? `Version ${git.version}` : undefined} under={git?.path ?? "git"}>
          {/* nyct runs the git on PATH; picking another one has no command yet */}
          <button type="button" className="btn" disabled>
            Change…
          </button>
        </Item>
        <CliRow />
      </div>
      <CliNote />
    </Pane>
  );
}

/** the nyct command: `nyct .` in a terminal opens the repository you are in. Off until installed, as VS Code's code
 *  command is (Actions: Install nyct command in PATH). Preview: settings.mjs's cliRow */
function CliRow() {
  const { cli, busy, error } = useCli();
  const [asking, setAsking] = useState(false);
  useEffect(() => void useCli.getState().load(), []);
  const how = (
    <>
      Type <code>nyct .</code> in a terminal to open the repository you are in
    </>
  );
  const label = "Command line";
  const install = (replace = false) => void useCli.getState().install(replace);

  if (busy)
    return (
      <Item label={label} desc="Your Mac asks for your password: /usr/local/bin belongs to the system">
        <button type="button" className="btn" aria-busy="true" disabled>
          <span className="spinner" aria-hidden="true" />
          Installing…
        </button>
      </Item>
    );
  if (cli?.state === "on")
    return (
      <Item label={label} desc={how} under={cli.path}>
        <button type="button" className="btn" onClick={() => void useCli.getState().remove()}>
          Remove
        </button>
      </Item>
    );
  if (cli?.state === "taken")
    return (
      <Item label={label} desc={`Another program called nyct is at ${cli.path}`}>
        <button type="button" className="btn" onClick={() => setAsking(true)}>
          Replace…
        </button>
        {asking && (
          <Ask
            tone="danger"
            icon="square-terminal"
            title="Replace the other nyct?"
            sub={`Another program called nyct is at ${cli.path}. nyct's own command takes its place, and your Mac asks for your password.`}
            item={<Path>{cli.target ?? cli.path}</Path>}
            go="Replace"
            danger
            onGo={() => {
              setAsking(false);
              install(true);
            }}
            onClose={() => setAsking(false)}
          />
        )}
      </Item>
    );
  return (
    <Item label={label} desc={how}>
      <button type="button" className="btn" onClick={() => install()}>
        <Icon name="square-terminal" />
        {error ? "Try again" : "Install nyct command"}
      </button>
    </Item>
  );
}

/** under the Tools list: why the last install failed, or what Replace does */
function CliNote() {
  const { cli, busy, error } = useCli();
  if (busy) return null;
  if (cli?.state === "taken")
    return (
      <p className="set-note">
        <Icon name="info" />
        Replace asks first, and says what the other one is.
      </p>
    );
  if (error && cli?.state !== "on")
    return (
      <p className="set-note set-note--error">
        <Icon name="circle-alert" />
        Not installed: {error}.
      </p>
    );
  return null;
}

function DataPane() {
  const days = useStore((st) => st.settings.data.logDays);
  const set = useSet();
  const [paths, setPaths] = useState<DataPaths | null>(null);
  useEffect(() => {
    let live = true;
    api.dataPaths().then(
      (d) => live && setPaths(d),
      (e) => live && fail("Couldn't find nyct's files", e),
    );
    return () => {
      live = false;
    };
  }, []);
  return (
    <Pane title="Data on this Mac">
      <div className="set-list">
        <Item label="Settings">{paths && <Path>{tilde(paths.settings)}</Path>}</Item>
        <Item label="Repositories" desc="The ones on Home. No passwords.">
          {paths && <Path>{tilde(paths.repositories)}</Path>}
        </Item>
        <Item label="Command log">{paths && <Path>{tilde(paths.command_log)}</Path>}</Item>
        <Item label="Keep the command log for" htmlFor="set-log-days">
          <Unit id="set-log-days" value={days} unit="days" min={1} max={3650} onChange={(logDays) => set((x) => ({ ...x, data: { logDays } }))} />
        </Item>
      </div>
    </Pane>
  );
}

function UpdatesPane() {
  const check = useStore((st) => st.settings.updates.check);
  const set = useSet();
  const [version, setVersion] = useState("");
  useEffect(() => {
    let live = true;
    getVersion().then(
      (v) => live && setVersion(v),
      () => {},
    );
    return () => {
      live = false;
    };
  }, []);
  return (
    <Pane title="Updates">
      <div className="set-list">
        <Item label="Check for updates" desc="Once a day, and when nyct starts" htmlFor="set-updates">
          <Switch id="set-updates" on={check} onChange={(on) => set((x) => ({ ...x, updates: { check: on } }))} />
        </Item>
        <Item label="Version">{version && <Path>{version}</Path>}</Item>
      </div>
    </Pane>
  );
}
