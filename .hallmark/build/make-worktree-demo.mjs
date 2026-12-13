// Builds the demo repository (scripts/make-demo-repo.sh), adds linked worktrees in the states a developer leaves
// them in, then reads them back the way the Worktrees pane would. Nothing in worktrees-data.json is typed by hand:
// paths, branches, change lists, git's own error lines and the command timings all come from these runs.
// Usage: node make-worktree-demo.mjs <empty folder> > worktrees-data.json
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const base = path.resolve(process.argv[2] ?? "");
if (!process.argv[2] || (fs.existsSync(base) && fs.readdirSync(base).length)) { console.error("usage: node make-worktree-demo.mjs <empty folder>"); process.exit(1); }
fs.mkdirSync(base, { recursive: true });
const here = path.dirname(fileURLToPath(import.meta.url));
const main = path.join(base, "ledger-api");
execFileSync("bash", [path.join(here, "../../scripts/make-demo-repo.sh"), main], { stdio: ["ignore", "ignore", "inherit"] });

const env = (when, who = "Rin") => ({ ...process.env, GIT_AUTHOR_NAME: who, GIT_AUTHOR_EMAIL: `${who.toLowerCase()}@example.com`, GIT_COMMITTER_NAME: who,
  GIT_COMMITTER_EMAIL: `${who.toLowerCase()}@example.com`, GIT_AUTHOR_DATE: when, GIT_COMMITTER_DATE: when, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null" });
const git = (cwd, args, when = "2026-12-11T09:00:00") => execFileSync("git", args, { cwd, env: env(when), encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const g = (cwd, ...a) => { try { return git(cwd, a); } catch { return null; } };
// a command as nyct runs it: its time in ms, its exit code, and git's last line on failure
const timed = (cwd, args) => { const t = process.hrtime.bigint(); const r = spawnSync("git", args, { cwd, env: env("2026-12-11T09:00:00"), encoding: "utf8" });
  return { args: `git ${args.map((a) => (/[\s"]/.test(a) ? JSON.stringify(a) : a)).join(" ")}`, ms: Math.round(Number(process.hrtime.bigint() - t) / 1e6), code: r.status, err: (r.stderr || "").trim().split("\n").filter((l) => l && !l.startsWith("Preparing")).join(" ") }; };
const write = (dir, f, body) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), body); };
const rel = (p) => path.relative(main, p);

const runs = [];
// 1. an existing branch, to review it without touching the work in progress on feat/csv-export
runs.push(timed(main, ["worktree", "add", "../ledger-api-gzip", "feat/gzip-export"]));
// 2. a new branch from main for an urgent fix: one commit made, more edits not committed yet
runs.push(timed(main, ["worktree", "add", "-b", "fix/vat-rounding", "../ledger-api-vat", "main"]));
const vat = path.join(base, "ledger-api-vat");
write(vat, "src/tax/vat.rs", "pub fn vat(net: Decimal, rate: Decimal) -> Decimal {\n    (net * rate).round_dp_with_strategy(2, RoundingStrategy::MidpointNearestEven)\n}\n");
git(vat, ["add", "-A"]); git(vat, ["commit", "-q", "-m", "Round VAT half to even"], "2026-12-11T16:12:00");
write(vat, "src/tax/vat.rs", "pub fn vat(net: Decimal, rate: Decimal) -> Decimal {\n    debug_assert!(rate >= Decimal::ZERO);\n    (net * rate).round_dp_with_strategy(2, RoundingStrategy::MidpointNearestEven)\n}\n");
write(vat, "tests/vat_rounding.rs", "#[test]\nfn half_cent_rounds_to_even() {\n    assert_eq!(vat(dec!(10.25), dec!(0.11)), dec!(1.13));\n}\n");
// 3. a release tag, detached, kept to compare old behaviour; locked because it lives on the external drive
runs.push(timed(main, ["worktree", "add", "--detach", "../ledger-api-v1.4", "v1.4.0"]));
runs.push(timed(main, ["worktree", "lock", "--reason", "on the external drive", "../ledger-api-v1.4"]));
// 4. a spike whose folder was deleted in Finder: git still lists it until it is pruned
runs.push(timed(main, ["worktree", "add", "-b", "spike/parquet-export", "../ledger-api-parquet", "main"]));
fs.rmSync(path.join(base, "ledger-api-parquet"), { recursive: true });

// what git says when the dialog's choices can't work, word for word
const refusals = {
  branchInUse: timed(main, ["worktree", "add", "../ledger-api-gzip-2", "feat/gzip-export"]),
  folderExists: timed(main, ["worktree", "add", "../ledger-api-gzip", "main"]),
  removeDirty: timed(main, ["worktree", "remove", "../ledger-api-vat"]),
  removeLocked: timed(main, ["worktree", "remove", "../ledger-api-v1.4"]),
};

// read back: `git worktree list --porcelain`, then each one's own status and last commit
const blocks = g(main, "worktree", "list", "--porcelain").split("\n\n").filter(Boolean);
const trees = blocks.map((b) => {
  const kv = Object.fromEntries(b.split("\n").map((l) => { const i = l.indexOf(" "); return i < 0 ? [l, true] : [l.slice(0, i), l.slice(i + 1)]; }));
  const p = kv.worktree, w = { folder: rel(p) || ".", head: kv.HEAD, branch: kv.branch ? kv.branch.replace("refs/heads/", "") : null, detached: !!kv.detached,
    locked: kv.locked === undefined ? null : kv.locked === true ? "" : kv.locked, prunable: kv.prunable === undefined ? null : kv.prunable === true ? "" : kv.prunable };
  if (w.prunable !== null) return w;
  // untrimmed: a status line can start with a space (" M" is changed, not staged)
  const status = execFileSync("git", ["status", "--porcelain=v1", "-uall"], { cwd: p, encoding: "utf8" });
  w.files = status.split("\n").filter(Boolean).map((l) => ({ st: l.slice(0, 2), path: l.slice(3) }));
  const [ct, ...s] = (g(p, "log", "-1", "--format=%ct|%an|%s") || "").split("|");
  w.last = { time: Number(ct), author: s[0], subject: s.slice(1).join("|") };
  w.upstream = g(p, "rev-parse", "--abbrev-ref", "@{u}");
  // on origin, tracked or not: a branch pushed without -u is still there
  w.onOrigin = !!w.branch && g(p, "rev-parse", "--verify", "-q", `refs/remotes/origin/${w.branch}`) !== null;
  const ab = w.upstream && g(p, "rev-list", "--left-right", "--count", "HEAD...@{u}");
  if (ab) [w.ahead, w.behind] = ab.split(/\s+/).map(Number);
  // commits on it that main does not have yet
  w.log = (g(p, "log", "--format=%h|%an|%ct|%s", "main..HEAD") || "").split("\n").filter(Boolean).map((l) => { const [h, a, ct, ...m] = l.split("|"); return { h, a, t: Number(ct), s: m.join("|") }; });
  w.describe = w.detached ? g(p, "describe", "--tags", "--exact-match") : null;
  return w;
});
runs.push(timed(main, ["worktree", "prune", "--dry-run", "--verbose"]));
console.log(JSON.stringify({ main: "ledger-api", parent: "~/work", trees, runs, refusals }, (k, v) => typeof v === "string" ? v.replaceAll(base, "~/work") : v, 1));
