// A small syntax highlighter for diff lines: one line at a time, no state across lines,
// enough to tell keywords, strings, numbers, calls, types and comments apart in most languages.
import { createElement, type ReactNode } from "react";

const KW = new Set(
  (
    "as async await break case catch class const continue crate def default defer del do else elif enum export extends " +
    "false fn for from func function go if impl import in interface is lambda let loop match mod move mut new nil none None null " +
    "package pass pub raise ref return self Self static struct super switch this throw trait true True False try type typeof undefined " +
    "unsafe use var where while with yield SELECT FROM WHERE JOIN USING GROUP BY ORDER INSERT INTO VALUES UPDATE SET DELETE CREATE " +
    "TABLE INDEX ALTER ADD COLUMN NOT NULL DEFAULT ON AND OR AS sum"
  ).split(" "),
);

// comment | string | number | a name before ( or ! | any other name
const TOKEN =
  /(\/\/.*$|#(?![[!]).*$|--\s.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(\b\d[\d_.]*\b)|([A-Za-z_][A-Za-z0-9_]*)(?=\s*[(!])|([A-Za-z_][A-Za-z0-9_]*)/g;

/** the file's extension, lower case: what highlight() keys on */
export const extOf = (path: string) => {
  const name = path.slice(path.lastIndexOf("/") + 1);
  return name.includes(".") ? (name.split(".").pop() ?? "").toLowerCase() : "";
};

const PLAIN = new Set(["md", "txt", "csv", "markdown", "rst", ""]);

/** a line as text and token spans (tk-kw, tk-str, tk-num, tk-fn, tk-ty, tk-com) */
export function highlight(text: string, ext: string): ReactNode[] {
  if (PLAIN.has(ext)) return text ? [text] : [];
  const out: ReactNode[] = [];
  let plain = "";
  const span = (cls: string, s: string) => {
    if (plain) out.push(plain);
    plain = "";
    out.push(createElement("span", { className: cls, key: out.length }, s));
  };
  const re = new RegExp(TOKEN.source, "g");
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    plain += text.slice(last, m.index);
    const [tok, com, str, num, call, word] = m;
    // a "#" in Rust is an attribute, not a comment
    if (com && !(ext === "rs" && com.startsWith("#"))) span("tk-com", com);
    else if (com) plain += com;
    else if (str) span("tk-str", str);
    else if (num) span("tk-num", num);
    else if (call) span(KW.has(call) ? "tk-kw" : "tk-fn", call);
    else if (word && KW.has(word)) span("tk-kw", word);
    else if (word && /^[A-Z][a-z]/.test(word)) span("tk-ty", word);
    else plain += tok;
    last = m.index + tok.length;
    if (tok.length === 0) re.lastIndex++;
  }
  plain += text.slice(last);
  if (plain) out.push(plain);
  return out;
}
