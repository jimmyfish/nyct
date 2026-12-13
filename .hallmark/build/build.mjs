// Builds the nyct preview into .hallmark/preview/. Run: node .hallmark/build/build.mjs
// Never edit .hallmark/preview/ by hand. The Wayfind proposal this replaced is kept in .hallmark/build-wayfind/.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pages } from "./pages.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "../preview");
fs.mkdirSync(out, { recursive: true });
for (const f of ["nyct.css", "kit.css", "tokens.css", "base.css", "preview.css", "page.js", "themes.js", "icons.css"]) fs.copyFileSync(path.join(here, f), path.join(out, f));
const list = pages();
for (const p of list) fs.writeFileSync(path.join(out, p.file), p.html);
console.log(`preview: ${list.length} pages in ${path.relative(process.cwd(), out) || out}`);
