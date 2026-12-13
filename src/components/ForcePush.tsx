import { useStore } from "../store";
import { Ask } from "./Ask";
import { remoteOf } from "./RepoBar";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The ask before a push replaces what the remote has (dialog "force-push"): asked when Push is turned away because
 *  the remote has commits this branch lacks, and from Push ▾ while Settings > Pull and push says to ask first. */
export function ForcePush() {
  const dialog = useStore((s) => s.dialog);
  const snap = useStore((s) => (dialog?.kind === "force-push" ? (s.repos[dialog.root]?.snap ?? null) : null));
  if (dialog?.kind !== "force-push" || !snap) return null;
  const st = useStore.getState();
  const root = dialog.root;
  const remote = remoteOf(snap.head.upstream, snap.remotes);
  const branch = snap.head.branch ?? "this branch";
  const ahead = snap.head.ahead;
  return (
    <Ask
      tone="danger"
      icon="arrow-up"
      title={`Replace ${branch} on ${remote}?`}
      sub={`${remote} has commits that ${branch} here doesn't. Pushing anyway puts your branch there in their place.`}
      rows={[
        ...(ahead > 0 ? [{ icon: "arrow-up" as const, text: `Your ${plural(ahead, "commit")} go to ${remote}`, tone: "ok" }] : []),
        { icon: "triangle-alert", text: `Commits only ${remote} has are no longer on ${branch} there` },
        { icon: "cloud-download", text: "Fetch first to see them in History" },
      ]}
      go="Push and replace"
      goIcon="arrow-up"
      danger
      onClose={() => st.closeDialog()}
      onGo={() => {
        st.closeDialog();
        void st.push(root, true);
      }}
    />
  );
}
