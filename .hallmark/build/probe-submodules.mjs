import { execFileSync } from "node:child_process";
import fs from "node:fs";
// Reads every submodule of a superproject without changing anything (no fetch). Usage: node probe-submodules.mjs <superproject>
const root = process.argv[2];
const g = (cwd, ...a) => { try { return execFileSync("git", a, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return null; } };
const mapped = new Set((g(root, "config", "-f", ".gitmodules", "--get-regexp", "^submodule\\..*\\.path$") || "").split("\n").map((l) => l.split(" ")[1]));
const staged = g(root, "diff", "--cached", "--name-status") || "";
const out = [];
for (const line of g(root, "ls-files", "-s").split("\n").filter((l) => l.startsWith("160000"))) {
  const [, rec, , p] = line.split(/\s+/);
  const dir = `${root}/${p}`;
  const s = { path: p, recorded: rec.slice(0, 7), mapped: mapped.has(p), staged: (staged.match(new RegExp(`^(\\w)\\t${p}$`, "m")) || [])[1] || "" };
  if (!fs.existsSync(`${dir}/.git`)) { s.state = "not-initialised"; out.push(s); continue; }
  const cur = g(dir, "rev-parse", "HEAD");
  Object.assign(s, { current: cur?.slice(0, 7), branch: g(dir, "symbolic-ref", "--short", "-q", "HEAD") || "detached",
    dirty: (g(dir, "status", "--porcelain", "-uall") || "").split("\n").filter(Boolean).length,
    ahead: Number(g(dir, "rev-list", "--count", `${rec}..${cur}`) ?? -1), behind: Number(g(dir, "rev-list", "--count", `${cur}..${rec}`) ?? -1),
    upstream: g(dir, "rev-parse", "--abbrev-ref", "@{u}"), upAB: g(dir, "rev-list", "--left-right", "--count", "HEAD...@{u}"),
    last: g(dir, "log", "-1", "--format=%ct|%s"),
    log: (g(dir, "log", "--format=%h|%an|%ct|%s", `${rec}..${cur}`) || "").split("\n").filter(Boolean).map((l) => { const [h, a, ct, ...m] = l.split("|"); return { h, a, t: Number(ct), s: m.join("|") }; }),
    files: (execFileSync("git", ["status", "--porcelain", "-uall"], { cwd: dir, encoding: "utf8" })).split("\n").filter(Boolean).map((l) => {
      const st = l.slice(0, 2), f = l.slice(3);
      const diff = st === "??" ? (() => { try { execFileSync("git", ["diff", "--no-index", "--", "/dev/null", f], { cwd: dir }); return ""; } catch (e) { return e.stdout.toString(); } })() : g(dir, "diff", "HEAD", "--", f);
      return { st, path: f, diff: (diff || "").replace(/^diff --git a\/dev\/null/m, `diff --git a/${f}`) };
    }) });
  out.push(s);
}
console.log(JSON.stringify({ branch: g(root, "rev-parse", "--abbrev-ref", "HEAD"), status: (g(root, "status", "--porcelain=v1", "--ignore-submodules=none") || "").split("\n").filter(Boolean), subs: out }, null, 1));
