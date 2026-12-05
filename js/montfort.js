// montfort.js: St. Louis de Montfort's five methods (port of lib/montfort.lua).
// His Rosary has 15 decades: Joyful 1-5, Sorrowful 6-10, Glorious 11-15. The Luminous Mysteries
// came after Montfort and get nothing.
const BASE = { joyful: 0, sorrowful: 5, glorious: 10 };

export const covers = (set) => BASE[set] !== undefined;
export const anyOn = (opt) => [1, 2, 3, 4, 5].some((n) => opt["m" + n]);

// Lua tables came through JSON as arrays (1..n) or objects with string keys ("10").
function at(t, i) {
  if (!t) return null;
  const v = Array.isArray(t) ? t[i - 1] : t[String(i)];
  return v === false || v === undefined ? null : v;
}

// { before: [{n, text, ref}], after: [...], phrase, phrase_other } or null.
export function forStep(M, opt, set, step) {
  const base = BASE[set];
  if (base === undefined || !anyOn(opt) || step.kind !== "prayer") return null;
  const out = { before: [], after: [] };
  const add = (list, n, text, ref) => { if (text) list.push({ n, text, ref }); };
  const m = (n) => (opt["m" + n] ? M["m" + n] : null);
  const m1 = m(1), m2 = m(2), m3 = m(3), m4 = m(4), m5 = m(5);
  const key = step.key, c = step.count;

  if (step.section === "open") {
    if (key === "creed") {
      if (m1) { for (const x of m1.open) add(out.before, 1, x); add(out.before, 1, m1.creed); }
      if (m3) { add(out.before, 3, at(m3.open, 1)); add(out.before, 3, at(m3.open, 2)); }
      if (m4) add(out.before, 4, m4.creed);
      if (m5) add(out.before, 5, m5.creed);
    } else if (key === "our_father") {
      if (m1) add(out.before, 1, m1.our_father);
      if (m4) add(out.before, 4, m4.our_father);
      if (m5) add(out.before, 5, m5.our_father);
    } else if (key === "hail_mary") {
      if (m1 && c === 1) add(out.before, 1, m1.hail_marys);
      if (m4) add(out.before, 4, at(m4.hail_marys, c));
      if (m5) add(out.before, 5, at(m5.hail_marys, c));
    }
  } else if (step.section === "decade") {
    const md = base + step.decade;
    if (key === "our_father") {
      if (m1) add(out.before, 1, at(m1.offer, md));
      if (m3) add(out.before, 3, at(m3.offer, md));
      if (m4) add(out.before, 4, at(m4.of, md));
      if (m5) add(out.before, 5, at(m5.of, md));
    } else if (key === "hail_mary") {
      if (m3) {
        if (c === 1) add(out.before, 3, at(m3.invoc_intro, md));
        add(out.before, 3, at(at(m3.invoc, md), c));
      }
      if (m4) add(out.before, 4, at(at(m4.hm, md), c));
      if (m5) add(out.before, 5, at(at(m5.hm, md), c));
      const p2 = m2 && at(m2.phrase, md), p3 = m3 && at(m3.phrase, md);
      out.phrase = p2 || p3 || null;
      if (p2 && p3 && p2 !== p3) out.phrase_other = p3;
    } else if (key === "glory") {
      if (m1) add(out.after, 1, at(m1.grace, md));
      if (m3) add(out.after, 3, at(m3.grace, md));
      if (step.decade === 5) {
        if (m2) add(out.after, 2, at(m2.after, Math.floor(base / 5) + 1));
        if (m3) {
          for (const x of at(m3.after, md) || []) add(out.after, 3, x);
          if (md === 5) add(out.after, 3, m3.magnificat.text, m3.magnificat.ref);
        }
      }
    }
  } else if (step.section === "close" && key === "closing") {
    if (m1) add(out.before, 1, m1.close);
  }
  if (!out.before.length && !out.after.length && !out.phrase) return null;
  return out;
}

// The Hail Mary with a phrase after "Jesus": "... fruit of thy womb, Jesus incarnate. Holy Mary ..."
export function withPhrase(words, phrase) {
  const body = phrase.replace(/\.$/, "");
  let placed = false;
  const out = words.replace("womb, Jesus.", () => { placed = true; return "womb, " + body + "."; });
  return [out, placed];
}
