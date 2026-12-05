// i18n.js: interface strings. lang.json comes from the e-ink app's lang/en.tsv and lang/zh.tsv
// (same keys); strings.js adds the few that only the web edition needs.
import { EXTRA } from "./strings.js";

let L = {};
let locale = "en";

export function initI18n(lang, pref) {
  if (pref === "en" || pref === "zh") locale = pref;
  else locale = (navigator.language || "en").toLowerCase().startsWith("zh") ? "zh" : "en";
  L = { ...lang.en, ...EXTRA.en };
  if (locale !== "en") L = { ...L, ...(lang[locale] || {}), ...(EXTRA[locale] || {}) };
  document.documentElement.lang = locale === "zh" ? "zh-Hans" : "en";
}

export function getLocale() { return locale; }

export function t(key, params) {
  let s = L[key];
  if (s === undefined) return key;
  if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (params[k] !== undefined ? String(params[k]) : m));
  return s;
}

// key.one when n is 1, otherwise key.other
export function tn(key, n, params = {}) {
  return t(key + (n === 1 ? ".one" : ".other"), { ...params, n });
}
