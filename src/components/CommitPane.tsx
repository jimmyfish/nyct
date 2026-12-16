import { useEffect, useState } from "react";
import { useStore } from "../store";
import type { MenuItem } from "../store/types";
import type { Commit, CommitDetail, FileStat } from "../types";
import { api, errText } from "../lib/api";
import { copyText } from "../lib/ctx";
import { COPY } from "../lib/platform";
import { CommitInfo, type CommitFlags, FileChips, FileHead, MessageView } from "./CommitInfo";
import { DiffLayoutSwitch, DiffView, DiffWrapSwitch } from "./DiffView";
import { EditMessageDialog } from "./EditMessageDialog";

/**
 * The picked commit, as History and Graph show it in the work area: its head (CommitInfo), its files as chips with
 * the diff, or its whole message. The tab and the picked file are History's (repo.history), shared by both screens.
 */
export function CommitPane({ root, commit: sel, flags, onPick }: { root: string; commit: Commit; flags: CommitFlags; onPick: (hash: string) => void }) {
  const repo = useStore((s) => s.repos[root]);
  const dialog = useStore((s) => s.dialog);
  const st = useStore.getState();
  const hv = repo?.history ?? { selected: null, file: null, filter: "", tab: "files" as const };

  // the picked commit's details and its file's diff, read once per hash (the store keeps them)
  const [det, setDet] = useState<{ hash: string; d: CommitDetail | null; error?: string } | null>(null);
  const selHash = sel.hash;
  useEffect(() => {
    let live = true;
    setDet({ hash: selHash, d: null });
    useStore
      .getState()
      .loadCommitDetail(root, selHash)
      .then(
        (d) => live && setDet({ hash: selHash, d }),
        (e) => live && setDet({ hash: selHash, d: null, error: errText(e) }),
      );
    return () => {
      live = false;
    };
  }, [root, selHash]);
  const detail = det?.hash === selHash ? det : null;
  const files = detail?.d?.files ?? [];
  const file = files.find((f) => f.path === hv.file)?.path ?? files[0]?.path ?? null;

  const [diff, setDiff] = useState<{ key: string; raw: string | null; error?: string } | null>(null);
  const diffKey = file ? `${sel.hash}\0${file}` : "";
  useEffect(() => {
    if (!diffKey) return;
    const [hash, path] = diffKey.split("\0");
    let live = true;
    setDiff({ key: diffKey, raw: null });
    useStore
      .getState()
      .loadCommitDiff(root, hash, path)
      .then(
        (raw) => live && setDiff({ key: diffKey, raw }),
        (e) => live && setDiff({ key: diffKey, raw: null, error: errText(e) }),
      );
    return () => {
      live = false;
    };
  }, [root, diffKey]);
  const raw = diff?.key === diffKey ? diff : null;

  const fileItems = (f: FileStat): MenuItem[] => [
    { icon: "external-link", label: "Open in editor", onSelect: () => void api.openFile(root, f.path).catch((e) => st.notify({ tone: "error", text: "The file could not be opened", detail: errText(e) })) },
    { icon: "folder-open", label: COPY.reveal, onSelect: () => void api.reveal(root, f.path).catch((e) => st.notify({ tone: "error", text: "The folder could not be shown", detail: errText(e) })) },
    "-",
    { icon: "copy", label: "Copy path", onSelect: () => copyText(f.path) },
  ];

  return (
    <>
      <CommitInfo root={root} commit={sel} flags={flags} onPick={onPick} />
      <div className="subtabs">
        <button type="button" className="subtab" aria-pressed={hv.tab === "files"} onClick={() => st.setHistoryTab(root, "files")}>
          Files
          {detail?.d && <span className="n">{files.length}</span>}
        </button>
        <button type="button" className="subtab" aria-pressed={hv.tab === "message"} onClick={() => st.setHistoryTab(root, "message")}>
          Message
        </button>
        {hv.tab === "files" && (
          <span className="push sub-tools">
            <DiffLayoutSwitch />
            <DiffWrapSwitch />
          </span>
        )}
      </div>
      <div className="section">
        {hv.tab === "message" ? (
          <MessageView subject={sel.subject} body={detail?.d ? detail.d.body : detail?.error ? "" : null} />
        ) : detail?.error ? (
          <div className="error-box">
            <span className="msg">{detail.error}</span>
          </div>
        ) : !detail?.d ? (
          <div className="empty">
            <span className="spinner" />
          </div>
        ) : !files.length ? (
          <div className="empty">
            <strong>No files changed</strong>
          </div>
        ) : (
          <>
            <FileChips label="Files in this commit" files={files} selected={file} onSelect={(p) => st.selectCommitFile(root, p)} items={fileItems} />
            {file && <FileHead path={file} raw={raw?.raw ?? null} />}
            {raw?.error ? (
              <div className="error-box">
                <span className="msg">{raw.error}</span>
              </div>
            ) : raw?.raw != null && file ? (
              <DiffView raw={raw.raw} file={file} />
            ) : (
              <div className="editor">
                <div className="empty">
                  <span className="spinner" />
                </div>
              </div>
            )}
          </>
        )}
      </div>
      {dialog?.kind === "edit-message" && dialog.root === root && dialog.arg && <EditMessageDialog root={root} hash={dialog.arg} />}
    </>
  );
}
