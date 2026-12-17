// Usage: HALLMARK_PUPPETEER=<folder with node_modules/puppeteer-core> CHROME_PATH=<browser> node phosphor-vendor.mjs <@phosphor-icons/core/assets> phosphor-data.json kit.mjs
// Builds nyct's phosphor-data.json: ypacapy's finished Phosphor drawings first, then voidHTTP's map, then
// @phosphor-icons/core duotone for the git names neither app draws, centred on the 256 grid like ypacapy's NUDGE.
import fs from "node:fs";
import { createRequire } from "node:module";
const H = process.env.HOME, [assets, out, kitPath] = process.argv.slice(2);
const yp = fs.readFileSync(`${H}/Playgrounds/rea/ypacapy/src/components/phosphor.ts`, "utf8");
const Y = Object.fromEntries([...yp.matchAll(/^  "([\w-]+)": (".*"),?$/gm)].map(([, k, v]) => [k, JSON.parse(v)]));
const YD = JSON.parse(fs.readFileSync(`${H}/Playgrounds/rea/ypacapy/.hallmark/build/icon-packs-data.json`, "utf8")).ph.icons;
const w = {}; new Function("window", fs.readFileSync(`${H}/Playgrounds/rea/voidHTTP/.hallmark/preview/phosphor-map.js`, "utf8"))(w);
const V = w.PHOSPHOR.body;
const PICK = { "file-diff": "git-diff", "git-commit-horizontal": "git-commit", "git-merge": "git-merge", "git-compare": "arrows-left-right",
  archive: "archive", "archive-restore": "box-arrow-up", "cloud-download": "cloud-arrow-down", "folder-git-2": "folder-simple",
  text: "text-align-left", "git-branch-plus": "git-fork", "tree-structure": "tree-structure", "plugs-connected": "plugs-connected", broom: "broom" };
// drawn here, as ypacapy draws its own x: a stroke on the 256 grid
const OWN = { "wrap-text": '<path fill="none" stroke="currentColor" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" d="M40 64h176M40 128h144a32 32 0 0 1 0 64h-48M160 168l-24 24l24 24M40 192h48"/>' };
const names = eval(fs.readFileSync(kitPath, "utf8").match(/const ICONS = (\[[\s\S]*?\]);/)[1]);
const icons = {}, from = {}, raw = [];
for (const n of names) {
  if (OWN[n]) { icons[n] = OWN[n]; from[n] = "nyct, stroked like ypacapy x"; continue; }
  if (Y[n]) { icons[n] = Y[n]; from[n] = "ypacapy"; continue; }
  if (V[n]) { icons[n] = V[n]; from[n] = "voidHTTP"; raw.push(n); continue; }
  if (YD[n]) { icons[n] = YD[n]; from[n] = "ypacapy pack"; raw.push(n); continue; }
  const p = PICK[n]; if (!p) throw new Error(`no Phosphor pick for ${n}`);
  icons[n] = fs.readFileSync(`${assets}/duotone/${p}-duotone.svg`, "utf8").replace(/^<svg[^>]*>|<\/svg>\s*$/g, "")
    .replace(/^/, '<g fill="currentColor">').replace(/$/, "</g>");
  from[n] = `phosphor ${p}`; raw.push(n);
}
// centre: measure each raw drawing, move it in steps of 4 when 4 or more off the middle
const puppeteer = createRequire(`${process.env.HALLMARK_PUPPETEER}/`)("puppeteer-core");
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: true });
const pg = await b.newPage();
await pg.setContent(`<svg xmlns="http://www.w3.org/2000/svg">${raw.map((n) => `<g id="${n}">${icons[n]}</g>`).join("")}</svg>`);
const boxes = await pg.evaluate((ns) => Object.fromEntries(ns.map((n) => { const r = document.getElementById(n).getBBox(); return [n, [r.x, r.y, r.width, r.height]]; })), raw);
await b.close();
const step = (d) => (Math.abs(d) >= 4 ? Math.round(d / 4) * 4 : 0);
for (const n of raw) {
  const [x, y, wd, ht] = boxes[n], dx = step(128 - (x + wd / 2)), dy = step(128 - (y + ht / 2));
  if (dx || dy) { icons[n] = `<g transform="translate(${dx} ${dy})">${icons[n]}</g>`; from[n] += `, moved ${dx} ${dy}`; }
}
fs.writeFileSync(out, JSON.stringify({ note: "Phosphor Icons 2.1.1 duotone (MIT), as ypacapy draws them: its own x, plus and check, its recentring. Generated; see from.", from, icons }, null, 1) + "\n");
console.log(from);
