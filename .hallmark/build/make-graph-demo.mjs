// Builds a repository whose branches keep splitting and merging, for the commit graph proposal's busy state, and
// reads it back the way nyct does (history.rs log(), commit_detail(), the snapshot's refs). Nothing in
// graph-data.json is typed by hand. The shape, as the owner asked for it:
//   A -> B -> C -> D -> E, E merges into B; D splits again to F; F (and C) merge into B; B branches to G; G merges into A.
// Usage: node make-graph-demo.mjs <empty folder> > graph-data.json
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const base = path.resolve(process.argv[2] ?? "");
if (!process.argv[2] || (fs.existsSync(base) && fs.readdirSync(base).length)) { console.error("usage: node make-graph-demo.mjs <empty folder>"); process.exit(1); }
const repo = path.join(base, "graph-demo"), origin = path.join(base, "origin.git");
fs.mkdirSync(repo, { recursive: true });

let clock = Date.UTC(2026, 11, 1, 9, 0) / 1000;
const env = (who) => { clock += 3 * 3600; const when = `@${clock} +0000`;
  return { ...process.env, GIT_AUTHOR_NAME: who, GIT_AUTHOR_EMAIL: `${who.toLowerCase()}@example.com`, GIT_COMMITTER_NAME: who,
    GIT_COMMITTER_EMAIL: `${who.toLowerCase()}@example.com`, GIT_AUTHOR_DATE: when, GIT_COMMITTER_DATE: when, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null" }; };
const git = (args, who = "Rin", cwd = repo) => execFileSync("git", args, { cwd, env: env(who), encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

// one commit on a branch: a line added to that branch's own notes file, so no merge ever conflicts
const on = (b) => { if (git(["symbolic-ref", "--short", "HEAD"]) !== b) git(["switch", "-q", b]); };
const commit = (branch, msg, who) => {
  on(branch);
  const f = path.join(repo, "notes", `${branch}.md`);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.appendFileSync(f, `- ${msg}\n`);
  git(["add", "-A"]);
  git(["commit", "-q", "-m", msg], who);
};
const branch = (name, from) => git(["branch", name, from]);
const merge = (into, from, who) => { on(into); git(["merge", "-q", "--no-ff", "-m", `Merge branch '${from}' into ${into}`, from], who); };

git(["init", "-q", "-b", "A"]);
commit("A", "A1: start", "Adaeze");
branch("B", "A");
commit("B", "B1: first step on B", "Rin");
commit("A", "A2: keep A moving", "Adaeze");
branch("C", "B");
commit("C", "C1: first step on C", "Tomás");
commit("B", "B2: more on B", "Rin");
branch("D", "C");
commit("D", "D1: first step on D", "Wilmer");
commit("C", "C2: more on C", "Tomás");
branch("E", "D");
commit("E", "E1: first step on E", "Rin");
commit("D", "D2: more on D", "Wilmer");
commit("E", "E2: E is done", "Rin");
merge("B", "E", "Rin");
branch("F", "D");
commit("F", "F1: D splits again, to F", "Wilmer");
commit("F", "F2: F is done", "Wilmer");
merge("B", "F", "Rin");
merge("B", "C", "Rin");
branch("G", "B");
commit("G", "G1: first step on G", "Adaeze");
commit("A", "A3: a fix on A", "Adaeze");
commit("G", "G2: G is done", "Adaeze");
// everything so far is on origin; the last merge is not pushed yet
git(["init", "-q", "--bare", origin], "Rin", base);
git(["remote", "add", "origin", origin]);
git(["push", "-q", "origin", "--all"]);
git(["fetch", "-q", "origin"]);
git(["branch", "-q", "--set-upstream-to=origin/A", "A"]);
merge("A", "G", "Adaeze");
git(["tag", "v2.0.0", "HEAD^1"]);

// read back as nyct reads it
const out = git(["log", "--branches", "--remotes", "--tags", "HEAD", "--topo-order", "-n500", "--format=%H%x1f%P%x1f%an%x1f%ae%x1f%at%x1f%s%x1e"]);
const log = out.split("\x1e").map((r) => r.replace(/^\n/, "")).filter(Boolean).map((r) => { const f = r.split("\x1f");
  return { hash: f[0], parents: f[1].split(" ").filter(Boolean), author: f[2], email: f[3], time: Number(f[4]), subject: f[5] }; });
const refs = git(["for-each-ref", "--format=%(refname)%09%(objectname)%09%(*objectname)", "refs/heads", "refs/remotes", "refs/tags"]).split("\n").map((l) => {
  const [ref, obj, peeled] = l.split("\t");
  const kind = ref.startsWith("refs/heads/") ? "local" : ref.startsWith("refs/remotes/") ? "remote" : "tag";
  return { kind, name: ref.replace(/^refs\/(heads|remotes|tags)\//, ""), hash: peeled || obj };
}).filter((r) => !r.name.endsWith("/HEAD"));
const headHash = git(["rev-parse", "HEAD"]);
const show = (args) => git(["show", "--format=", "-M", "--diff-merges=first-parent", headHash, ...args]);
const files = show(["--numstat"]).split("\n").filter(Boolean).map((l) => { const [a, d, p] = l.split("\t"); return { path: p, add: Number(a), del: Number(d) }; });
const data = {
  name: "graph-demo",
  head: { branch: "A", hash: headHash, upstream: "origin/A", ahead: Number(git(["rev-list", "--count", "origin/A..A"])), behind: 0, unborn: false },
  refs, log,
  details: { [headHash]: { body: "", committer: "Adaeze", files } },
  commitDiffs: { [headHash]: Object.fromEntries(files.map((f) => [f.path, show(["--", f.path])])) },
};
process.stdout.write(JSON.stringify(data, null, 1) + "\n");
