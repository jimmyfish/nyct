import "./BranchSwitch.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../lib/api";
import { when } from "../lib/time";
import { useStore } from "../store";
import type { Forecast } from "../types";
import { Dialog } from "./Dialog";
import { Icon } from "./Icon";

/** how many branches get a merge forecast (each one is a merge run on a scratch copy) */
const FORECAST_MAX = 40;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Switch branch (⌘B), the preview's quick-open box: find a branch by name, or type a new one to create it from the
 *  branch you're on. Each branch says whether it would merge into yours cleanly. Arrows move, Enter switches. */
export function BranchSwitch() {
  const dialog = useStore((s) => s.dialog);
  if (dialog?.kind !== "switch-branch" || !dialog.root) return null;
  return <SwitchBox root={dialog.root} />;
}

function SwitchBox({ root }: { root: string }) {
  const snap = useStore((s) => s.repos[root]?.snap ?? null);
  const log = useStore((s) => s.repos[root]?.log);
  const updateSubs = useStore((s) => s.settings.submodules.updateOnSwitch);
  const st = useStore.getState();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const [fc, setFc] = useState<Record<string, Forecast>>({});
  const list = useRef<HTMLUListElement>(null);

  const here = snap?.head.branch ?? null;
  const locals = useMemo(() => (snap?.refs ?? []).filter((r) => r.kind === "local"), [snap]);
  const times = useMemo(() => new Map((log ?? []).map((c) => [c.hash, c.time])), [log]);
  const changed = snap?.changes.length ?? 0;

  // what merging each branch into yours would do, read once as the box opens
  useEffect(() => {
    if (!here) return;
    let live = true;
    for (const r of locals.filter((x) => x.name !== here).slice(0, FORECAST_MAX))
      api.forecast(root, here, r.name).then(
        (f) => live && setFc((m) => ({ ...m, [r.name]: f })),
        () => undefined,
      );
    return () => {
      live = false;
    };
  }, [root, here, locals]);

  const query = q.trim();
  const shown = locals.filter((r) => !query || r.name.toLowerCase().includes(query.toLowerCase()));
  const create = query && !shown.length && !/\s/.test(query) ? query : null;
  const count = shown.length + (create ? 1 : 0);
  const at = Math.min(sel, Math.max(0, count - 1));

  // biome-ignore lint/correctness/useExhaustiveDependencies: the highlighted row moved, so it is brought into view
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [at]);

  const close = () => st.closeDialog();
  const pick = (i: number) => {
    close();
    if (create && i === shown.length) {
      void st.act(root, `Create ${create}`, async () => {
        await api.createBranch(root, create, null);
        await api.switchBranch(root, create, updateSubs);
      });
      return;
    }
    const name = shown[i]?.name;
    if (name && name !== here) void st.act(root, `Switch to ${name}`, () => api.switchBranch(root, name, updateSubs));
  };

  const tag = (name: string) => {
    if (name === here) return <span className="qo-tag">you are here</span>;
    const f = fc[name];
    if (!f) return null;
    if (f.up_to_date) return <span className="qo-tag">already in</span>;
    return f.clean ? (
      <span className="qo-tag qo-tag--ok">
        <Icon name="circle-check" />
        merges cleanly
      </span>
    ) : (
      <span className="qo-tag qo-tag--warn">
        <Icon name="triangle-alert" />
        {plural(f.conflicts.length, "conflict")}
      </span>
    );
  };

  return (
    <Dialog className="qo" label="Switch branch" onClose={close}>
      <label className="qo-search">
        <Icon name="search" />
        <span className="visually-hidden">Find a branch, or type a new name</span>
        <input
          type="text"
          autoComplete="off"
          spellCheck={false}
          placeholder="Find a branch, or type a new name"
          role="combobox"
          aria-expanded="true"
          aria-controls="switch-list"
          aria-activedescendant={count ? `switch-o${at}` : undefined}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setSel(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              if (count) setSel(Math.max(0, Math.min(count - 1, at + (e.key === "ArrowDown" ? 1 : -1))));
            } else if (e.key === "Enter") {
              e.preventDefault();
              if (count) pick(at);
            }
          }}
        />
        <kbd>esc</kbd>
      </label>
      {/* biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: a combobox popup driven from the search field; ul keeps the .qo-list list styling */}
      <ul className="qo-list" id="switch-list" role="listbox" aria-label="Branches" ref={list}>
        {shown.map((r, i) => (
          // biome-ignore lint/a11y/useKeyWithClickEvents: the search field carries the keys (arrows and Enter)
          // biome-ignore lint/a11y/useFocusableInteractive: the search field owns focus and keys via aria-activedescendant; options are pointer targets
          // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: an option of the combobox listbox; li keeps the .qo-list row styling
          <li key={r.name} id={`switch-o${i}`} role="option" aria-selected={i === at} onMouseMove={() => i !== at && setSel(i)} onClick={() => pick(i)}>
            <Icon name="git-branch" />
            <span className="qo-name">{r.name}</span>
            {tag(r.name)}
            <span className="qo-when">{times.has(r.hash) ? when(times.get(r.hash) as number) : ""}</span>
          </li>
        ))}
        {create && (
          // biome-ignore lint/a11y/useKeyWithClickEvents: the search field carries the keys (arrows and Enter)
          // biome-ignore lint/a11y/useFocusableInteractive: the search field owns focus and keys via aria-activedescendant; options are pointer targets
          // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: an option of the combobox listbox; li keeps the .qo-list row styling
          <li id={`switch-o${shown.length}`} role="option" aria-selected={at === shown.length} className="qo-create" onClick={() => pick(shown.length)}>
            <Icon name="git-branch-plus" />
            <span className="qo-name">
              Create <b>{create}</b> from {here ?? snap?.head.hash?.slice(0, 7)}
            </span>
          </li>
        )}
      </ul>
      {changed > 0 && (
        <p className="qo-foot">
          Your {plural(changed, "changed file")} {changed === 1 ? "comes" : "come"} with you when you switch.
        </p>
      )}
    </Dialog>
  );
}
