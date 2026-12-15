// The preview reads the recorded demo repository (build/mock-data.js: scripts/make-demo-repo.sh, then `nyct --dump-mock <repo>`).
// Nothing here is invented: the conflict comes from a real `git merge feat/gzip-export` in a copy of
// the demo repo, and the command log timings come from running those commands against it.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(here, "mock-data.js"), "utf8");
const m = JSON.parse(src.slice(src.indexOf("{"), src.lastIndexOf("}") + 1));

// the preview's clock: Friday 11 December 2026, 18:40 local
export const NOW = new Date(2026, 11, 11, 18, 40).getTime() / 1000;

export const repo = { name: "ledger-api", root: "~/work/ledger-api" };
export const snap = m.snapshot;
export const log = m.log;
export const byHash = new Map(log.map((c) => [c.hash, c]));
export const details = m.details;
export const commitDiffs = m.commitDiffs;
export const worktreeDiffs = m.worktreeDiffs;
export const forecast = m.forecast;
export const lineage = m.lineage;

const reach = (from) => {
  const seen = new Set(), stack = [from];
  while (stack.length) { const h = stack.pop(); if (!h || seen.has(h) || !byHash.has(h)) continue; seen.add(h); stack.push(...byHash.get(h).parents); }
  return seen;
};
export const headSet = reach(snap.head.hash);
export const pushedSet = reach(snap.refs.find((r) => r.name === snap.head.upstream)?.hash);
export const history = log.filter((c) => headSet.has(c.hash));

export const recent = [
  { name: "ledger-api", root: "~/work/ledger-api" },
];

// a real conflict: `git merge feat/gzip-export` on feat/csv-export, src/export/csv.rs
export const conflict = {
  path: "src/export/csv.rs",
  oursBranch: "feat/csv-export",
  theirsBranch: "feat/gzip-export",
  theirsCommit: "Compress exports with gzip",
  before: [
    "pub async fn write_ledger_csv(",
    "    pool: &PgPool,",
    "    period: &Period,",
  ],
  mine: [
    "    out: impl AsyncWrite + Unpin,",
    ") -> Result<(), ExportError> {",
    "    let mut rows = stream_entries(pool, period);",
    "    let mut w = AsyncSerializer::from_writer(out);",
    "    w.write_record(header(&schema)).await?;",
    "    while let Some(row) = rows.try_next().await? {",
    "        w.serialize(row).await?;",
    "    }",
    "    Ok(())",
    "}",
    "",
    "fn header(schema: &AccountSchema) -> Vec<&str> {",
    "    schema.columns().map(|c| c.name).collect()",
    "}",
  ],
  theirs: [
    "    out: GzipEncoder<Vec<u8>>,",
    ") -> Result<(), ExportError> {",
    "    let rows = fetch_entries(pool, period).await?;",
    "    let mut w = csv::Writer::from_writer(out);",
    "    for row in rows {",
    "        w.serialize(row)?;",
    "    }",
    "    Ok(())",
    "}",
  ],
};

// stash@{0} as `git stash show -p --include-untracked stash@{0}` prints it in the demo repo (scripts/make-demo-repo.sh),
// stashed on top of 85052e3. Keyed by the recording's stash@{0}: git stamps a stash with the time it was made, so
// its hash changes each time the demo repository is rebuilt
export const stashDiffs = {
  [m.snapshot.stashes[0].hash]: {
    base: "85052e362545bee3b2c70f8ff8e762142cbbc63b",
    files: [{ path: "src/period_serde.rs", letter: "A", diff: "diff --git a/src/period_serde.rs b/src/period_serde.rs\nnew file mode 100644\nindex 0000000..7057571\n--- /dev/null\n+++ b/src/period_serde.rs\n@@ -0,0 +1 @@\n+use serde_with::serde_as;\n" }],
  },
};

// the second repository: a superproject with 11 submodules, read by probe-submodules.mjs from the demo that
// make-submodule-demo.mjs builds (the states copy the shape of a real superproject; names and messages are neutral)
export const platform = { name: "platform", root: "~/work/platform", ...JSON.parse(fs.readFileSync(path.join(here, "submodules-data.json"), "utf8")) };

// the Worktrees proposal: make-worktree-demo.mjs builds the demo repository, adds four worktrees and records them
export const worktrees = JSON.parse(fs.readFileSync(path.join(here, "worktrees-data.json"), "utf8"));

// the File with changes proposal: make-fullfile-demo.mjs records each changed file's diff with the whole file as context
export const fullFileDiffs = JSON.parse(fs.readFileSync(path.join(here, "fullfile-data.json"), "utf8"));

// measured against a copy of the demo repo (ms, exit code); clock times are the preview's
export const commandLog = [
  { at: "18:37:02", args: "git stash apply --index stash@{0}", ms: 26, code: 0, write: true },
  { at: "18:36:55", args: "git stash push --include-untracked -m \"nyct: discarded fixtures/period-2026-11.csv\" -- fixtures/period-2026-11.csv", ms: 37, code: 0, write: true },
  { at: "18:36:20", args: "git restore --staged -- src/export/csv.rs", ms: 9, code: 0, write: true },
  { at: "18:36:18", args: "git add -- src/export/csv.rs", ms: 10, code: 0, write: true },
  { at: "18:35:01", args: "git fetch --all --prune", ms: 33, code: 0, write: false },
  { at: "18:35:01", args: "git status --porcelain=v2 -z", ms: 12, code: 0, write: false },
];
