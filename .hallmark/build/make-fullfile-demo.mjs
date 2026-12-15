// Builds the demo repository (scripts/make-demo-repo.sh) and records each changed file's diff with the whole file as
// context (git diff -U<lines>), the way the Changes pane's "File with changes" tab reads it. Nothing in
// fullfile-data.json is typed by hand.
// Usage: node make-fullfile-demo.mjs <empty folder> > fullfile-data.json
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const base = path.resolve(process.argv[2] ?? "");
if (!process.argv[2] || (fs.existsSync(base) && fs.readdirSync(base).length)) { console.error("usage: node make-fullfile-demo.mjs <empty folder>"); process.exit(1); }
const here = path.dirname(fileURLToPath(import.meta.url));
execFileSync("bash", [path.join(here, "../../scripts/make-demo-repo.sh"), base], { stdio: ["ignore", "ignore", "inherit"] });
const git = (...a) => execFileSync("git", a, { cwd: base, encoding: "utf8" });
const out = {};
for (const staged of [false, true]) {
  const names = git("diff", ...(staged ? ["--cached"] : []), "--name-only").split("\n").filter(Boolean);
  for (const p of names) out[`${p}|${staged}`] = git("diff", ...(staged ? ["--cached"] : []), "-U100000", "--", p);
}
process.stdout.write(`${JSON.stringify(out, null, 2)}\n`);
