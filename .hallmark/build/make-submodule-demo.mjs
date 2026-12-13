// Builds a demo superproject for the Submodules preview: an invented web shop with 11 submodules, each left in one
// of the states a big superproject gets into: checked out away from the recorded commit, on unpushed branches, behind
// their origin, with local edits, one newly added, one committed without a .gitmodules entry and never set up.
// Usage: node make-submodule-demo.mjs <empty folder>; then node probe-submodules.mjs <folder>/platform > submodules-data.json
import { execFileSync } from "node:child_process";
import fs from "node:fs";
const base = process.argv[2];
if (!base || fs.readdirSync(base).length) { console.error("usage: node make-submodule-demo.mjs <empty folder>"); process.exit(1); }
let t = Date.parse("2026-11-02T09:00:00+07:00") / 1000;
const env = (who = "Rin") => { t += 3917; const d = `${t} +0700`; return { ...process.env, GIT_AUTHOR_NAME: who, GIT_AUTHOR_EMAIL: `${who.toLowerCase()}@example.com`, GIT_COMMITTER_NAME: who, GIT_COMMITTER_EMAIL: `${who.toLowerCase()}@example.com`, GIT_AUTHOR_DATE: d, GIT_COMMITTER_DATE: d, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null" }; };
const git = (cwd, args, who) => execFileSync("git", ["-c", "protocol.file.allow=always", "-c", "init.defaultBranch=master", ...args], { cwd, env: env(who), stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const people = ["Rin", "Wilmer", "Sekar", "Tomasz", "Ayu"];
const commit = (dir, msg, who) => { fs.appendFileSync(`${dir}/CHANGELOG.md`, `- ${msg}\n`); git(dir, ["add", "-A"]); git(dir, ["commit", "-q", "-m", msg], who); };
const commits = (dir, msgs) => msgs.forEach((m, i) => commit(dir, m, people[i % people.length]));
// local edits inside a submodule: the first changes a tracked file, the rest are new files a developer would leave
const WIP = [
  ["CHANGELOG.md", null],
  ["digest/schedule.go", "package digest\n\nimport \"time\"\n\n// Next returns when a customer's weekly digest goes out: their picked day, at 08:00 their time.\nfunc Next(day time.Weekday, loc *time.Location, now time.Time) time.Time {\n\tt := time.Date(now.Year(), now.Month(), now.Day(), 8, 0, 0, 0, loc)\n\tfor t.Weekday() != day || !t.After(now) {\n\t\tt = t.AddDate(0, 0, 1)\n\t}\n\treturn t\n}\n"],
  ["digest/schedule_test.go", "package digest\n\nimport (\n\t\"testing\"\n\t\"time\"\n)\n\nfunc TestNextSkipsToday(t *testing.T) {\n\tmonday9am := time.Date(2026, 12, 7, 9, 0, 0, 0, time.UTC)\n\tif got := Next(time.Monday, time.UTC, monday9am); !got.After(monday9am) {\n\t\tt.Fatalf(\"got %v\", got)\n\t}\n}\n"],
  ["config/digest.yaml", "send_at: \"08:00\"\ndefault_day: monday\nskip_when_empty: true\n"],
  ["docs/digest.md", "# Weekly digest\n\nOne email a week with new arrivals and price drops on saved products. Customers pick the day.\n"],
];
const edit = (dir, n) => WIP.slice(0, n).forEach(([f, body]) => {
  if (body === null) { fs.appendFileSync(`${dir}/${f}`, "- Work in progress: weekly digest\n"); return; }
  fs.mkdirSync(`${dir}/${f.split("/").slice(0, -1).join("/") || "."}`, { recursive: true }); fs.writeFileSync(`${dir}/${f}`, body);
});
const M = (s, n) => Array.from({ length: n }, (_, i) => `${s} (${i + 1})`);

// name, then what happens: before (commits that exist when the superproject records it), after (commits made later,
// checked out but not recorded), branch, pushed (how many of "after" reach its origin), originAhead (commits on origin
// this clone has not pulled), dirty (files edited inside), diverge (record a commit on a side line)
const SUBS = [
  { name: "payments", before: ["Card payments behind one interface", "Refuse expired cards early"], after: [...M("Move provider keys to the secret store", 1), "Drop the test merchant id", "Log the decline reason", "Split refunds into their own module", "Update the HTTP client", "Merged in fix/refund-rounding"], pushed: 6, originAhead: 2, dirty: 3, diverge: 2 },
  { name: "search", before: ["Full-text search over products"], after: ["Retry when the index is busy", "Typo tolerance", "Boost products in stock", "Merged in main"], pushed: 4, originAhead: 1, dirty: 2 },
  { name: "storefront", before: ["Product pages"], after: ["Lazy-load product photos", "Sticky add-to-cart button", "Show delivery dates", "Fix price rounding on small screens", "Compress the hero image", "Remove the old carousel", "Read the currency from the cookie"], branch: "perf/product-page", pushed: 0, dirty: 2 },
  { name: "reviews", before: ["Product reviews with stars"], after: ["Photos in reviews", "Report a review", "Sort by most helpful", "Merged in main", "Hide reviews older than two years"], pushed: 5, originAhead: 7, dirty: 1 },
  { name: "legacy-import", before: ["Importer for the old shop's CSV"], notMapped: true },
  { name: "ui-kit", before: ["Buttons and fields", "Colour tokens", "Dark mode tokens"], after: ["Date picker", "Toast messages"], branch: "next", pushed: 2, dirty: 0, added: true, diverge: 3 },
  { name: "mailer", before: ["Order confirmation email", "Handle bounces"], after: ["Weekly digest email", "Let each customer pick the digest day", "Store the digest preference", "Skip the digest when nothing changed", "Send at 08:00 local time", "Log every digest sent", "Test the digest with an empty week", "Merged in main"], branch: "feat/weekly-digest", pushed: 2, dirty: 5 },
  { name: "inventory", before: ["Stock levels per warehouse"], after: [...M("Reserve stock at checkout", 1), "Release reservations after 15 minutes", "Low-stock alerts", "Count returns back in", "Merged in main", "Nightly stock report", "Transfers between warehouses", "Batch updates from the scanner", "Merged in release/2.3", "Stock per size", "Keep stock history", "Fix negative stock after refunds"], branch: "release/2.4", pushed: 12, originAhead: 3, dirty: 1 },
  { name: "shipping", before: ["Carrier rates", "Print shipping labels"], after: [], pushed: 0, originAhead: 6, dirty: 2 },
  { name: "cart", before: ["Keep the cart for 30 days"], after: ["Merge the guest cart on sign-in", "Save for later", "Merged in fix/cart-badge"], pushed: 3, originAhead: 4, dirty: 2 },
  { name: "catalog", before: ["Product catalog API"], after: ["Validate the SKU format"], branch: "fix/sku-validation", pushed: 0, dirty: 3, diverge: 1 },
];

const sp = `${base}/platform`;
fs.mkdirSync(sp); git(sp, ["init", "-q"]); git(sp, ["checkout", "-q", "-b", "master"]);
fs.writeFileSync(`${sp}/README.md`, "# platform\n\nEvery service of the shop, as submodules.\n"); git(sp, ["add", "-A"]); git(sp, ["commit", "-q", "-m", "Start the platform repository"]);
for (const s of SUBS) {
  const origin = `${base}/origins/${s.name}.git`, work = `${base}/work/${s.name}`;
  fs.mkdirSync(work, { recursive: true }); git(work, ["init", "-q"]);
  commits(work, s.before);
  if (s.diverge) { git(work, ["checkout", "-q", "-b", "side", `HEAD~${Math.min(s.diverge, s.before.length - 1) || 0}`]); commits(work, M("Side fix", s.diverge)); }
  fs.mkdirSync(origin, { recursive: true }); git(origin, ["init", "-q", "--bare"]); git(work, ["push", "-q", origin, "--all"]);
  if (s.notMapped) {
    // committed as a gitlink with no .gitmodules entry, and never set up
    const rec = git(work, ["rev-parse", "HEAD"]);
    git(sp, ["update-index", "--add", "--cacheinfo", `160000,${rec},${s.name}`]);
    continue;
  }
  if (s.added) continue; // added later, after the record commit
  git(sp, ["submodule", "add", "-q", origin, s.name]);
}
git(sp, ["commit", "-q", "-m", "Record every service at its release"]);
// the added one comes in now, staged, not committed
const kc = SUBS.find((s) => s.added);
git(sp, ["submodule", "add", "-q", `${base}/origins/${kc.name}.git`, kc.name]);
git(sp, ["checkout", "-q", "-b", "spring-sale"]);
// the unmapped gitlink stays in the index with no .gitmodules entry and no folder
for (const s of SUBS.filter((x) => !x.notMapped)) {
  const dir = `${sp}/${s.name}`, origin = `${base}/origins/${s.name}.git`;
  git(dir, ["checkout", "-q", "-B", s.branch || "master"]);
  commits(dir, s.after || []);
  const branch = s.branch || "master";
  if (s.pushed) git(dir, ["push", "-q", origin, `HEAD~${(s.after || []).length - s.pushed}:refs/heads/${branch}`, "-f"]);
  if (s.pushed || !s.branch) git(dir, ["branch", "-q", "-u", `origin/${branch}`].concat([]), undefined), 0;
  if (s.originAhead) { // someone else pushes to origin; this clone fetches but does not pull
    const other = `${base}/other/${s.name}`; git(base, ["clone", "-q", "-b", branch, origin, other]);
    commits(other, M("Teammate change", s.originAhead)); git(other, ["push", "-q", "origin", branch]); git(dir, ["fetch", "-q", "origin"]);
  }
  edit(dir, s.dirty || 0);
}
// the superproject's own edits on spring-sale
fs.appendFileSync(`${sp}/README.md`, "\nRun `make up` to start every service.\n");
console.log(sp);
