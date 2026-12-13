import "./CommitLine.css";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { useStore, type MenuItem } from "../store";
import { isMod, keyLabel } from "../lib/platform";
import { Icon } from "./Icon";
import { SplitButton } from "./SplitButton";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** what a merge, rebase, cherry-pick or revert shows in place of the draft: its message, locked, and one button */
export type CommitLock = { mode: string; message: string; label: string; disabled: boolean; title?: string; onGo: () => void };

/** The commit line: the summary in one filled field with its counter, the description under it growing with its
 *  text, and Commit beside them (Commit and push, or Stash instead, in its menu). count is the files in the commit;
 *  empty is the nothing-changed state. lock shows a merge or rebase's own message and finish button instead. */
export function CommitLine({ root, count, empty = false, lock }: { root: string; count: number; empty?: boolean; lock?: CommitLock }) {
  const summary = useStore((s) => s.repos[root]?.changes.summary ?? "");
  const description = useStore((s) => s.repos[root]?.changes.description ?? "");
  const limit = useStore((s) => s.settings.commit.summaryLength);
  const button = useStore((s) => s.settings.commit.button);
  const setDraft = useStore((s) => s.setDraft);
  const commitNow = useStore((s) => s.commitNow);
  const openDialog = useStore((s) => s.openDialog);
  const sumRef = useRef<HTMLInputElement>(null);
  const descRef = useRef<HTMLTextAreaElement>(null);
  const [invalid, setInvalid] = useState(false);

  const off = empty || count === 0;
  const go = (push: boolean) => {
    if (lock || off) return;
    if (!summary.trim()) {
      // the summary becomes the commit's title, so there's nothing to commit without one
      setInvalid(true);
      sumRef.current?.focus();
      return;
    }
    void commitNow(root, { push });
  };
  const goDefault = () => go(button === "commit-push");

  // the description grows with its text, up to its max-height
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-measure whenever the text changes
  useEffect(() => {
    const t = descRef.current;
    if (!t) return;
    t.style.height = "auto";
    t.style.height = `${t.scrollHeight + 2}px`;
  }, [description]);

  // the native menu's Commit (⌘↵) reaches the active repository's Changes through this event
  const goRef = useRef(goDefault);
  goRef.current = goDefault;
  useEffect(() => {
    const on = () => {
      if (useStore.getState().active === root) goRef.current();
    };
    window.addEventListener("nyct:commit", on);
    return () => window.removeEventListener("nyct:commit", on);
  }, [root]);

  // the native menu's Commit and push asks through store.dialog ("commit-push"); it is an action, not a dialog
  const ask = useStore((s) => (s.dialog?.kind === "commit-push" && s.dialog.root === root ? s.dialog : null));
  const closeDialog = useStore((s) => s.closeDialog);
  const goPush = useRef(() => go(true));
  goPush.current = () => go(true);
  useEffect(() => {
    if (!ask) return;
    closeDialog();
    goPush.current();
  }, [ask, closeDialog]);

  const key = (e: KeyboardEvent) => {
    if (e.key === "Enter" && isMod(e)) {
      e.preventDefault();
      goDefault();
    }
  };

  if (lock) {
    return (
      <form className="request-line commit-line" noValidate onSubmit={(e) => e.preventDefault()}>
        <div className="cl-box">
          <div className="url-field">
            <span className="cl-mode">{lock.mode}</span>
            <input name="summary" type="text" aria-label="Summary" value={lock.message} disabled readOnly />
          </div>
          <textarea name="description" className="cl-desc" rows={2} aria-label="Description" placeholder="Description, optional. Why you changed it, what it fixes." disabled />
        </div>
        <button type="button" className="btn btn--primary" aria-disabled={lock.disabled || undefined} title={lock.disabled ? lock.title : undefined} onClick={() => !lock.disabled && lock.onGo()}>
          <Icon name="check" />
          {lock.label}
        </button>
      </form>
    );
  }

  const n = summary.length;
  const items: MenuItem[] = [
    button === "commit-push"
      ? { icon: "check", label: "Commit", onSelect: () => go(false) }
      : { icon: "arrow-up", label: "Commit and push", onSelect: () => go(true) },
    { icon: "archive", label: "Stash instead, commit nothing", disabled: empty, onSelect: () => openDialog("stash") },
  ];
  const label = empty ? "Commit" : `${button === "commit-push" ? "Commit and push" : "Commit"}${count ? ` ${plural(count, "file")}` : ""}`;
  return (
    <form
      className="request-line commit-line"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        goDefault();
      }}
    >
      <div className="cl-box">
        <div className="url-field">
          <input
            ref={sumRef}
            name="summary"
            type="text"
            aria-label="Summary"
            aria-invalid={invalid || undefined}
            placeholder={empty ? "Nothing to commit" : "Say what changed"}
            value={summary}
            autoComplete="off"
            spellCheck
            maxLength={200}
            disabled={empty}
            onChange={(e) => {
              setInvalid(false);
              setDraft(root, e.target.value, description);
            }}
            onKeyDown={key}
          />
          <span className={`cl-count num${n > limit ? " is-over" : ""}`} title={`Summaries over ${limit} characters get cut off in most tools`}>
            {n} of {limit}
          </span>
        </div>
        <textarea
          ref={descRef}
          name="description"
          className="cl-desc"
          rows={2}
          aria-label="Description"
          placeholder="Description, optional. Why you changed it, what it fixes."
          spellCheck
          value={description}
          disabled={empty}
          onChange={(e) => setDraft(root, summary, e.target.value)}
          onKeyDown={key}
        />
      </div>
      <SplitButton
        primary={!empty}
        disabled={off}
        items={items}
        label="More ways to commit"
        title={empty ? "Change a file first" : off ? "Tick a file first" : `Commit  ${keyLabel("⌘↵")}`}
        onClick={goDefault}
      >
        <Icon name="check" />
        {label}
      </SplitButton>
    </form>
  );
}
