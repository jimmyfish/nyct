// Builds the nyct preview into .hallmark/preview/. Run: node .hallmark/build/build.mjs
// Never edit .hallmark/preview/ by hand. The Wayfind proposal this replaced is kept in .hallmark/build-wayfind/.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pages } from "./pages.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "../preview");
fs.mkdirSync(out, { recursive: true });
const ASSETS = ["nyct.css", "kit.css", "tokens.css", "base.css", "preview.css", "page.js", "themes.js", "icons.css"];
for (const f of ASSETS) fs.copyFileSync(path.join(here, f), path.join(out, f));
// the app icon is the bitmap the app ships, copied from its source, never redrawn here
const APP_ICON = path.join(here, "../../src-tauri/icons/icon-source.png");
fs.copyFileSync(APP_ICON, path.join(out, "app-icon.png"));
// each script and stylesheet a page names carries a hash of its content, so a browser never runs a stale copy
const tag = Object.fromEntries(ASSETS.map((f) => [f, crypto.createHash("sha1").update(fs.readFileSync(path.join(here, f))).digest("hex").slice(0, 8)]));
tag["app-icon.png"] = crypto.createHash("sha1").update(fs.readFileSync(APP_ICON)).digest("hex").slice(0, 8);
// and so does each stylesheet that nyct.css imports
for (const f of ASSETS.filter((x) => x.endsWith(".css"))) {
  const file = path.join(out, f);
  fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace(/@import url\("\.\/([\w-]+\.css)"\)/g, (m, g) => (tag[g] ? `@import url("./${g}?v=${tag[g]}")` : m)));
}
const list = pages();
for (const p of list) {
  let html = p.html.replace(/(href|src)="\.\/([\w-]+\.(?:css|js|png))"/g, (m, a, f) => (tag[f] ? `${a}="./${f}?v=${tag[f]}"` : m));
  // a state that is a dialog ships with the dialog open, so it shows before (and without) the script
  const open = html.match(/<body data-open-on-load="([\w-]+)"/)?.[1];
  if (open) html = html.replace(`<div class="backdrop" id="${open}" hidden>`, `<div class="backdrop" id="${open}">`);
  fs.writeFileSync(path.join(out, p.file), html);
}
console.log(`preview: ${list.length} pages in ${path.relative(process.cwd(), out) || out}`);
