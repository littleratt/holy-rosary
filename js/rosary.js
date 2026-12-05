// rosary.js: the order of prayers (port of rosary.lua), today's mysteries, and where each step
// falls on a real rosary (for the drawing).
import { t, getLocale } from "./i18n.js";
import { dayNumber } from "./store.js";

const OPEN = ["cross", "large", "small", "small", "small"];
const DECADE = ["large", "small", "small", "small", "small", "small", "small", "small", "small", "small", "small"];
const CLOSE = ["medal", "cross"];
const INTENT = ["pray.faith", "pray.hope", "pray.charity"];

// The beads of a whole rosary in the order they are prayed:
// crucifix, pendant (large, 3 small), the large bead by the medal (decade 1), then the loop.
export const ORDER = ["cross", "p1", "p2", "p3", "p4", "L1"];
for (let d = 1; d <= 5; d++) {
  if (d > 1) ORDER.push("L" + d);
  for (let i = 1; i <= 10; i++) ORDER.push(`d${d}h${i}`);
}
ORDER.push("medal");
const IDX = Object.fromEntries(ORDER.map((b, i) => [b, i]));

const cache = {};

// 80 steps, or 81 with the St. Michael Prayer. Each step: kind, key, section, decade, count/of,
// note, beads/pos/done (the section strip, as in the e-ink app) and bead/filled (the whole rosary).
export function steps(opt) {
  const michael = !!(opt && opt.michael);
  if (cache[michael]) return cache[michael];
  const s = [];
  const add = (o) => s.push(o);
  add({ kind: "prayer", key: "sign", section: "open", beads: OPEN, pos: 1, done: 0, bead: "cross", filled: 0 });
  add({ kind: "prayer", key: "creed", section: "open", beads: OPEN, pos: 1, done: 0, bead: "cross", filled: 0 });
  add({ kind: "prayer", key: "our_father", section: "open", beads: OPEN, pos: 2, done: 1, bead: "p1", filled: 1 });
  for (let i = 1; i <= 3; i++)
    add({ kind: "prayer", key: "hail_mary", section: "open", beads: OPEN, pos: 2 + i, done: 1 + i,
      count: i, of: 3, note: INTENT[i - 1], bead: "p" + (1 + i), filled: 1 + i });
  add({ kind: "prayer", key: "glory", section: "open", beads: OPEN, done: 5, bead: null, filled: 5 });
  for (let d = 1; d <= 5; d++) {
    const L = "L" + d;
    add({ kind: "announce", section: "decade", decade: d, beads: DECADE, done: 0, bead: L, filled: IDX[L] });
    add({ kind: "prayer", key: "our_father", section: "decade", decade: d, beads: DECADE, pos: 1, done: 0, bead: L, filled: IDX[L] });
    for (let i = 1; i <= 10; i++) {
      const b = `d${d}h${i}`;
      add({ kind: "prayer", key: "hail_mary", section: "decade", decade: d, beads: DECADE, pos: 1 + i, done: i,
        count: i, of: 10, bead: b, filled: IDX[b] });
    }
    const after = IDX[`d${d}h10`] + 1;
    add({ kind: "prayer", key: "glory", section: "decade", decade: d, beads: DECADE, done: 11, bead: null, filled: after });
    add({ kind: "prayer", key: "fatima", section: "decade", decade: d, beads: DECADE, done: 11, bead: null, filled: after });
  }
  const M = IDX.medal;
  add({ kind: "prayer", key: "holy_queen", section: "close", beads: CLOSE, pos: 1, done: 0, bead: "medal", filled: M });
  add({ kind: "prayer", key: "closing", section: "close", beads: CLOSE, pos: 1, done: 0, bead: "medal", filled: M });
  if (michael) add({ kind: "prayer", key: "michael", section: "close", beads: CLOSE, pos: 1, done: 0, bead: "medal", filled: M });
  add({ kind: "prayer", key: "sign", section: "close", beads: CLOSE, pos: 2, done: 1, bead: "cross", filled: ORDER.length });
  s.forEach((st, i) => { st.n = i + 1; });
  cache[michael] = s;
  return s;
}

// The first step (1-based) prayed on a bead, for tapping a bead to jump there.
export function stepForBead(opt, bead) {
  const s = steps(opt);
  const i = s.findIndex((st) => st.bead === bead);
  return i >= 0 ? i + 1 : null;
}

// The date order of the e-ink app's date.* strings: ymd in Chinese, mdy in US English, else dmy.
function dateKey() {
  if (getLocale() === "zh") return "date.ymd";
  const l = (navigator.language || "en-US").toLowerCase();
  return l === "en" || l.startsWith("en-us") ? "date.mdy" : "date.dmy";
}

export function today(content) {
  const d = new Date();
  const wd = d.getDay();
  return {
    weekday: wd,
    set: content.schedule[wd],
    day: dayNumber(d),
    date: t(dateKey(), { wd: t("day." + wd), mon: t("month." + (d.getMonth() + 1)), y: d.getFullYear(),
      m: d.getMonth() + 1, d: d.getDate() }),
  };
}
