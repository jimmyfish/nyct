import { useEffect, useState } from "react";
import { useStore } from "../store";
import { short } from "../store/history";
import { Ask } from "./Ask";

/**
 * Edit message… (dialog kind "edit-message", arg: the hash): a new summary and description for a commit not pushed
 * yet. Only the message changes; Save message rewrites it with git and History shows the new commit.
 */
export function EditMessageDialog({ root, hash }: { root: string; hash: string }) {
  const st = useStore.getState();
  const subject = useStore((s) => s.repos[root]?.log.find((c) => c.hash === hash)?.subject ?? "");
  const [summary, setSummary] = useState(subject);
  const [desc, setDesc] = useState("");
  const [busy, setBusy] = useState(false);
  // the description comes from the commit's body, read once per hash
  useEffect(() => {
    let live = true;
    useStore.getState().loadCommitDetail(root, hash).then(
      (d) => live && setDesc((now) => now || d.body.trim()),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [root, hash]);

  const close = () => st.closeDialog();
  const save = async () => {
    if (!summary.trim() || busy) return;
    setBusy(true);
    const message = desc.trim() ? `${summary.trim()}\n\n${desc.trim()}` : summary.trim();
    const ok = await st.rewordCommit(root, hash, message);
    setBusy(false);
    if (ok) close();
  };

  return (
    <Ask
      tone="info"
      icon="file-pen-line"
      title={`Edit the message of ${short(hash)}?`}
      sub="Only the message changes. The files stay as they are. It is not pushed yet, so nobody else has it."
      go="Save message"
      goIcon="check"
      busy={busy}
      onGo={() => void save()}
      onClose={close}
    >
      <label>
        Summary
        <input
          className="field"
          value={summary}
          maxLength={200}
          spellCheck
          // biome-ignore lint/a11y/noAutofocus: the dialog opens to edit this field
          autoFocus
          onChange={(e) => setSummary(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void save();
            }
          }}
        />
      </label>
      <label>
        Description
        <textarea className="field ask-desc" placeholder="Optional. Why you changed it, what it fixes." spellCheck value={desc} onChange={(e) => setDesc(e.target.value)} />
      </label>
    </Ask>
  );
}
