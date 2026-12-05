// book.js: The Secret of the Rosary (port of lib/book.lua). The text files are the e-ink app's
// data/secret_*.txt, read whole and shown as one scrolling section at a time.
//   "# " part title, "## " section title (or a part's theme right after "# "), "### " subtitle,
//   "[n] " / "[Mn] " start of paragraph n, "> " prayer line, *italics*, blank line = paragraph break.
import { t } from "./i18n.js";

let index = null, parts = null;
const files = {};

const url = (name) => "data/book/secret_" + name;

export async function readFile(name) {
  if (!files[name]) {
    files[name] = fetch(url(name)).then((r) => {
      if (!r.ok) throw new Error("book file " + name);
      return r.text();
    }).then((s) => s.replace(/\r\n/g, "\n"));
    files[name].catch(() => { delete files[name]; });
  }
  return files[name];
}

export async function loadIndex() {
  if (index) return { index, parts };
  const src = await readFile("index.tsv");
  index = []; parts = [];
  const byPart = {};
  src.split("\n").slice(1).forEach((line) => {
    if (!line.trim()) return;
    const [file, part, title, subtitle = "", first = ""] = line.split("\t");
    const row = { file, part, title, subtitle, first, n: index.length + 1 };
    index.push(row);
    let p = byPart[part];
    if (!p) { p = byPart[part] = { name: part, rows: [], n: parts.length + 1 }; parts.push(p); }
    p.rows.push(row);
    row.part_n = p.n;
  });
  return { index, parts };
}

export function partName(p) {
  const key = "book.part." + p.n;
  const s = t(key);
  return s === key ? p.name : s;
}

// The text of one section, from its "## " title to the next; the first section of a file also
// gets the part title and theme above it. The About row is its whole file.
export async function sectionText(row) {
  const src = await readFile(row.file);
  if (row.part === "About") return src;
  const lines = src.split("\n");
  const starts = [];
  let mine = -1;
  lines.forEach((line, i) => {
    if (line.startsWith("## ") && !(i > 0 && lines[i - 1].startsWith("# "))) {
      starts.push(i);
      if (line.slice(3) === row.title) mine = starts.length - 1;
    }
  });
  if (mine < 0) return null;
  const from = mine === 0 ? 0 : starts[mine];
  const to = mine + 1 < starts.length ? starts[mine + 1] : lines.length;
  return lines.slice(from, to).join("\n");
}

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const inline = (s) => esc(s).replace(/\*([^*]+)\*/g, "<em>$1</em>");

// Section text -> HTML. Each paragraph group carries data-para; its number has a bookmark ribbon.
export function sectionHTML(src, isMarked) {
  const out = [];
  let para = null, cur = null, open = false;
  const flush = () => {
    if (!cur) return;
    const body = cur.lines.map(inline).join("<br>");
    out.push(cur.prayer ? `<blockquote data-para="${para ?? ""}">${body}</blockquote>` : `<p data-para="${para ?? ""}">${body}</p>`);
    cur = null;
  };
  const closeGroup = () => { flush(); if (open) { out.push("</div>"); open = false; } };
  for (const raw of src.split("\n")) {
    let line = raw;
    if (line === "") { flush(); continue; }
    if (line.startsWith("# ")) { closeGroup(); out.push(`<h2 class="b-part">${inline(line.slice(2))}</h2>`); continue; }
    if (line.startsWith("## ")) { closeGroup(); out.push(`<h3 class="b-sect">${inline(line.slice(3))}</h3>`); continue; }
    if (line.startsWith("### ")) { closeGroup(); out.push(`<p class="b-sub">${inline(line.slice(4))}</p>`); continue; }
    if (line.startsWith("> ")) {
      if (!(cur && cur.prayer)) { flush(); cur = { prayer: true, lines: [] }; }
      cur.lines.push(line.slice(2));
      continue;
    }
    const m = line.match(/^\[(M?\d+)\] (.*)$/);
    if (m) {
      closeGroup();
      para = m[1];
      const on = isMarked(para);
      out.push(`<div class="pgroup${on ? " marked" : ""}" data-para="${para}" id="para-${para}">`
        + `<div class="pnum"><span>${para}</span><button class="ribbon" data-mark="${para}" aria-pressed="${on}" `
        + `aria-label="${esc(t(on ? "book.unbookmark" : "book.bookmark", { p: para }))}">`
        + `<svg viewBox="0 0 16 22" aria-hidden="true"><path d="M2 1h12v20l-6-5-6 5z"/></svg></button></div>`);
      open = true;
      line = m[2];
    }
    if (cur && !cur.prayer) cur.lines.push(line);
    else { flush(); cur = { prayer: false, lines: [line] }; }
  }
  closeGroup();
  return out.join("\n");
}

// The row of a file that holds paragraph `para`.
export function rowFor(file, para) {
  const num = (p) => {
    const m = /^(M?)(\d+)$/.exec(p || "");
    return m ? (m[1] ? 100000 : 0) + Number(m[2]) : null;
  };
  const want = num(para);
  let best = null;
  for (const r of index) {
    if (r.file !== file) continue;
    const f = num(r.first);
    if (!best || (want !== null && f !== null && f <= want)) best = r;
  }
  return best;
}

// The first words of paragraph `para` in a file (for the bookmarks list).
export async function snippet(file, para) {
  const src = await readFile(file);
  const at = src.indexOf("[" + para + "] ");
  if (at < 0) return "";
  const line = src.slice(at + para.length + 3).split("\n")[0].replace(/\*/g, "");
  return line.length > 160 ? line.slice(0, 157).replace(/\s+\S*$/, "") + "…" : line;
}
