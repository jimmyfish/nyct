// The preview's diff helpers, taken from the app itself: src/lib/diff.ts parses, src/lib/highlight.ts tokenises.
// Node loads the .ts files directly (type stripping); highlight's React spans become HTML strings here.
import { parseDiff, diffStats } from "../../src/lib/diff.ts";
import { highlight as tokens, extOf } from "../../src/lib/highlight.ts";

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const html = (n) => (typeof n === "string" ? esc(n) : `<span class="${n.props.className}">${esc(n.props.children)}</span>`);
export const highlight = (text, ext) => tokens(text, ext).map(html).join("");
export const stats = (d) => diffStats(d);
export { parseDiff, extOf };
