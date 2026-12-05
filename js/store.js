// store.js: saved state in localStorage (port of store.lua and lib/marks.lua).
//   v, total, streak, best, last_day, recent (up to 31 day numbers)
//   cur   the rosary in progress: { set, step, day }
//   opt   prayer settings: words, latin, michael, scriptural, art, m1..m5
//   ui    web settings: theme, size, lang, wake, tap, rosary
//   book  reading place { f: "04.txt", p: "65" };  marks: bookmarks, newest first, at most 30
const KEY = "holy-rosary.v1";
const FORMAT = 1;
const MAX_RECENT = 31;
export const MAX_MARKS = 30;
const SETS = ["joyful", "sorrowful", "glorious", "luminous"];

const int = (v, d) => (Number.isInteger(v) ? v : d);

function defaults(s) {
  s.v = FORMAT;
  s.total = int(s.total, 0);
  s.streak = int(s.streak, 0);
  s.best = int(s.best, 0);
  if (!Array.isArray(s.recent)) s.recent = [];
  s.recent = s.recent.filter(Number.isInteger).slice(-MAX_RECENT);
  if (typeof s.opt !== "object" || !s.opt) s.opt = {};
  const o = s.opt;
  if (typeof o.words !== "boolean") o.words = true;
  for (const k of ["latin", "michael", "scriptural", "art", "m1", "m2", "m3", "m4", "m5"])
    if (typeof o[k] !== "boolean") o[k] = false;
  if (typeof s.ui !== "object" || !s.ui) s.ui = {};
  const u = s.ui;
  if (!["auto", "light", "dark"].includes(u.theme)) u.theme = "auto";
  if (!["s", "m", "l", "xl"].includes(u.size)) u.size = "m";
  if (!["auto", "en", "zh"].includes(u.lang)) u.lang = "auto";
  for (const k of ["wake", "tap", "rosary"]) if (typeof u[k] !== "boolean") u[k] = true;
  const okRef = (m) => m && typeof m.f === "string" && /^\d\d\.txt$/.test(m.f) && typeof m.p === "string" && m.p.length <= 8;
  if (s.book !== undefined && !okRef(s.book)) delete s.book;
  s.marks = Array.isArray(s.marks) ? s.marks.filter(okRef).slice(0, MAX_MARKS).map((m) => ({ f: m.f, p: m.p })) : [];
  const c = s.cur;
  if (c !== undefined && c !== null) {
    if (typeof c !== "object" || !SETS.includes(c.set)) delete s.cur;
    else {
      c.step = int(c.step, 1);
      if (c.step < 1 || c.step > 81) c.step = 1;
    }
  } else delete s.cur;
  return s;
}

export function load() {
  let s;
  try { s = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { s = {}; }
  if (typeof s !== "object" || !s) s = {};
  return defaults(s);
}

export let saveError = false;
export function save(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
    saveError = false;
  } catch {
    saveError = true;
  }
}

// Local day number (days since 1970-01-01 in local time).
export function dayNumber(d = new Date()) {
  return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
}

export function streakNow(s, today) {
  if (s.last_day === undefined) return s.streak;
  const gap = today.day - s.last_day;
  if (gap > 1 || gap < 0) return 0;
  return s.streak;
}

export const prayedOn = (s, day) => s.recent.includes(day);

// Start a rosary, or keep the one in progress when it is the same set today.
export function start(s, set, today, fresh) {
  const c = s.cur;
  if (!fresh && c && c.set === set && c.day === today.day) return;
  s.cur = { set, step: 1, day: today.day };
}

export function canContinue(s, today) {
  const c = s.cur;
  if (!c) return false;
  if (c.day === undefined) return true;
  return c.day === today.day;
}

export function complete(s, today) {
  s.total += 1;
  delete s.cur;
  const day = today.day;
  if (s.last_day === day) { /* a second rosary today */ }
  else if (s.last_day === day - 1) s.streak += 1;
  else s.streak = 1;
  s.last_day = day;
  if (s.streak > s.best) s.best = s.streak;
  if (!prayedOn(s, day)) {
    s.recent.push(day);
    s.recent = s.recent.slice(-MAX_RECENT);
  }
}

export function resetStats(s) {
  s.total = 0; s.streak = 0; s.best = 0; s.recent = [];
  delete s.last_day;
}

// Bookmarks
export const findMark = (s, f, p) => s.marks.findIndex((m) => m.f === f && m.p === p);
export function toggleMark(s, f, p) {
  const i = findMark(s, f, p);
  if (i >= 0) { s.marks.splice(i, 1); return false; }
  s.marks.unshift({ f, p });
  s.marks.length = Math.min(s.marks.length, MAX_MARKS);
  return true;
}
