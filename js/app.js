// app.js: Holy Rosary, web edition. Hash routes, one view at a time.
//   #/            home              #/pray       praying          #/done      rosary complete
//   #/choose      other mysteries   #/prayers    prayers list     #/prayer/k  one prayer
//   #/book        contents          #/read/n/p   a section        #/marks     bookmarks
//   #/settings    #/montfort        #/about
import { initI18n, t, tn } from "./i18n.js";
import * as store from "./store.js";
import { steps, stepForBead, today as getToday } from "./rosary.js";
import { forStep, withPhrase } from "./montfort.js";
import { rosarySVG, updateRosary, stripSVG } from "./beads.js";
import * as book from "./book.js";

const A = { content: null, lang: null, st: null, today: null, cleanup: null, installEvt: null };
const root = document.getElementById("app");

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const go = (hash, replace) => {
  if (replace) { history.replaceState(null, "", hash); render(); } else location.hash = hash;
};
const save = () => store.save(A.st);
const setName = (id) => t("set." + id);
const setShort = (id) => t(`set.${id}.short`);
const title = (id, n) => t(`m.${id}.${n}`);

function applyUi() {
  const u = A.st.ui, h = document.documentElement;
  h.dataset.theme = u.theme;
  h.dataset.size = u.size;
  const dark = u.theme === "dark" || (u.theme === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.querySelector('meta[name="theme-color"]').content = dark ? "#16171c" : "#f6f1e7";
}

function bar(text, back) {
  return `<header class="bar"><a class="icon-btn" href="${back}" aria-label="${esc(t("common.back"))}">`
    + `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a>`
    + `<h1>${esc(text)}</h1><span class="bar-end"></span></header>`;
}

function saveNote() {
  return store.saveError ? `<p class="save-failed" role="status">${esc(t("common.save_failed"))}</p>` : "";
}

function toast(msg, action) {
  const el = document.createElement("div");
  el.className = "toast";
  el.setAttribute("role", "status");
  el.innerHTML = `<span>${esc(msg)}</span>` + (action ? `<button>${esc(action.label)}</button>` : "");
  if (action) el.querySelector("button").onclick = action.run;
  document.body.appendChild(el);
  if (!action) setTimeout(() => el.remove(), 3500);
}

// ---------------------------------------------------------------- home

function weekDots() {
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const day = A.today.day - i;
    const wd = (A.today.weekday - i + 7) % 7;
    const name = t("day." + wd);
    const short = /^[A-Za-z]/.test(name) ? name.slice(0, 1) : name.slice(-1);
    const on = store.prayedOn(A.st, day);
    out.push(`<li class="${on ? "on" : ""}${i === 0 ? " today" : ""}" title="${esc(name)}"><span class="dot"></span>${esc(short)}</li>`);
  }
  return out.join("");
}

function viewHome() {
  const s = A.st, td = A.today;
  const cont = store.canContinue(s, td);
  const set = cont ? s.cur.set : td.set;
  const label = cont && set !== td.set ? t("home.in_progress") : t("home.today");
  let goLabel = t("home.begin");
  if (cont) {
    const st = steps(s.opt)[s.cur.step - 1];
    goLabel = st && st.decade ? t("home.continue_decade", { n: st.decade }) : t("home.continue");
  }
  const arts = A.content.art[set];
  const streak = store.streakNow(s, td);
  root.innerHTML = `<main class="page home">
    <header class="home-head">
      <p class="date">${esc(td.date)}</p>
      <h1>${esc(t("app.title"))}</h1>
    </header>
    <section class="card today-card" aria-labelledby="today-set">
      <div class="thumbs" aria-hidden="true">${arts.map((a) => `<img src="art/thumb/${a.key}.jpg" alt="" loading="lazy">`).join("")}</div>
      <div class="card-body">
        <p class="label">${esc(label)} · ${esc(t(`set.${set}.days`))}</p>
        <h2 id="today-set">${esc(setName(set))}</h2>
        <ol class="mysteries">${[1, 2, 3, 4, 5].map((n) => `<li><span class="mt">${esc(title(set, n))}</span>`
          + `<span class="fr">${esc(t(`fruit.${set}.${n}`))}</span></li>`).join("")}</ol>
        <div class="actions">
          <button class="btn primary big" data-act="go">${esc(goLabel)}</button>
          ${cont ? `<button class="btn ghost" data-act="restart">${esc(t("home.restart"))}</button>` : ""}
        </div>
      </div>
    </section>
    <section class="stats" aria-label="${esc(t("home.week"))}">
      <p>${s.total === 0 ? esc(t("home.first")) : esc(t("home.stats", { total: s.total, days: tn("streak", streak) }))}</p>
      ${s.best > 1 ? `<p class="muted">${esc(t("home.best", { days: tn("streak", s.best) }))}</p>` : ""}
      <ol class="week">${weekDots()}</ol>
    </section>
    <nav class="grid" aria-label="${esc(t("home.more"))}">
      <a class="tile" href="#/choose"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/></svg>${esc(t("home.other"))}</a>
      <a class="tile" href="#/prayers"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h11l3 3v13H5z M9 10h7 M9 14h7"/></svg>${esc(t("home.prayers"))}</a>
      <a class="tile" href="#/book"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1z M12 6v14"/></svg>${esc(t("book.title"))}</a>
      <a class="tile" href="#/settings"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>${esc(t("home.settings"))}</a>
    </nav>
    ${saveNote()}
  </main>`;
  root.querySelector('[data-act="go"]').onclick = () => {
    if (!cont) store.start(s, set, td, false);
    save();
    go("#/pray");
  };
  const r = root.querySelector('[data-act="restart"]');
  if (r) r.onclick = () => { store.start(s, set, td, true); save(); go("#/pray"); };
}

// ---------------------------------------------------------------- choose

function viewChoose() {
  const s = A.st, td = A.today;
  const cont = store.canContinue(s, td) ? s.cur.set : null;
  root.innerHTML = `<main class="page">${bar(t("choose.title"), "#/")}
    <div class="sets">${A.content.set_order.map((id) => `
      <button class="card set-card" data-set="${id}">
        <img src="art/thumb/${A.content.art[id][0].key}.jpg" alt="" loading="lazy">
        <span class="set-text">
          <span class="label">${esc(t(`set.${id}.days`))}${id === td.set ? ` · <b>${esc(t("choose.today"))}</b>` : ""}${id === cont ? ` · <b>${esc(t("home.in_progress"))}</b>` : ""}</span>
          <span class="set-name">${esc(setName(id))}</span>
          <span class="set-list">${[1, 2, 3, 4, 5].map((n) => esc(title(id, n))).join(" · ")}</span>
        </span>
      </button>`).join("")}
    </div></main>`;
  root.querySelectorAll("[data-set]").forEach((b) => {
    b.onclick = () => { store.start(s, b.dataset.set, td, false); save(); go("#/pray"); };
  });
}

// ---------------------------------------------------------------- praying

function describe(step, set) {
  const C = A.content, opt = A.st.opt;
  const d = { blocks: [] };
  const B = (cls, text, html) => d.blocks.push({ cls, text, html });
  if (step.section === "open") { d.cap = t("pray.open_cap"); d.sect = t("pray.open"); }
  else if (step.section === "close") { d.cap = t("pray.close_cap"); d.sect = t("pray.close"); }
  else { d.cap = t("pray.decade", { n: step.decade }); d.sect = title(set, step.decade); }

  if (step.kind === "announce") {
    const m = C.mysteries[set][step.decade - 1];
    d.name = t("pray.mystery", { ord: t("ord." + step.decade), n: step.decade, set: setShort(set) });
    if (opt.art) d.art = C.art[set][step.decade - 1];
    B("verse", m.verse);
    B("ref", m.ref);
    B("med", m.med);
    B("fruit", t("pray.fruit", { fruit: t(`fruit.${set}.${step.decade}`) }));
    return d;
  }
  d.name = t("prayer." + step.key);
  if (step.count) d.count = t("pray.of", { n: step.count, total: step.of });
  let words = (opt.latin && C.prayers_la[step.key]) || C.prayers[step.key];
  const sv = opt.scriptural && step.section === "decade" && step.key === "hail_mary"
    ? C.scriptural[set][step.decade - 1][step.count - 1] : null;
  const mf = forStep(C.montfort, opt, set, step);
  let addNote = null, placed = false, phraseBody = null;
  if (mf && mf.phrase) {
    [words, placed] = withPhrase(words, mf.phrase);
    phraseBody = mf.phrase.replace(/\.$/, "");
    if (!placed || !opt.words) addNote = t("montfort.add", { phrase: mf.phrase });
  }
  const put = (list) => {
    let last = null;
    for (const it of list) {
      if (it.n !== last) { B("mcap", t("montfort.cap" + it.n)); last = it.n; }
      B("mtext", it.text);
      if (it.ref) B("ref", it.ref);
    }
  };
  if (sv) { B("verse", sv[1]); B("ref", sv[0]); }
  if (mf) put(mf.before);
  if (step.note) B("note", t(step.note));
  if (addNote) B("note", addNote);
  if (mf && mf.phrase_other) B("note", t("montfort.add3", { phrase: mf.phrase_other }));
  if (opt.words) {
    let html = esc(words);
    if (placed) html = html.replace(esc(phraseBody), `<mark>${esc(phraseBody)}</mark>`);
    B("words", null, html);
  }
  if (mf) put(mf.after);
  return d;
}

function viewPray() {
  const s = A.st;
  if (!s.cur) store.start(s, A.today.set, A.today, true);
  const cur = s.cur;
  const all = steps(s.opt);
  if (cur.step > all.length) cur.step = all.length;
  const touch = matchMedia("(hover: none)").matches;

  root.innerHTML = `<div class="pray${s.ui.rosary ? " with-side" : ""}">
    <header class="pray-top">
      <button class="icon-btn" data-act="pause" aria-label="${esc(t("pray.pause"))}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg></button>
      <div class="pt-mid"><span class="pt-set"></span><span class="pt-count"></span></div>
      <span class="bar-end"></span>
      <div class="progress" aria-hidden="true"><span></span></div>
    </header>
    <aside class="pray-side" aria-label="${esc(setName(cur.set))}">
      ${rosarySVG(esc(setName(cur.set)))}
      <ol class="side-list">${[1, 2, 3, 4, 5].map((n) => `<li><button data-dec="${n}">${esc(title(cur.set, n))}</button></li>`).join("")}</ol>
    </aside>
    <main class="pray-main" tabindex="-1">
      <div class="pray-body" aria-live="polite"></div>
    </main>
    <footer class="pray-foot">
      <button class="btn ghost" data-act="prev">${esc(t("pray.back"))}</button>
      <span class="hint">${esc(t(touch ? "pray.tap_hint" : "pray.keys_hint"))}</span>
      <button class="btn primary" data-act="next"></button>
    </footer>
    <dialog class="lightbox"><figure><img alt=""><figcaption></figcaption></figure>
      <button class="btn" data-act="close-art">${esc(t("common.close"))}</button></dialog>
  </div>`;

  const el = (q) => root.querySelector(q);
  const body = el(".pray-body"), mainEl = el(".pray-main"), svg = el(".pray-side svg");

  function show() {
    const step = all[cur.step - 1];
    const d = describe(step, cur.set);
    el(".pt-set").textContent = setShort(cur.set);
    el(".pt-count").textContent = t("pray.step", { n: cur.step, total: all.length });
    el(".progress span").style.width = `${((cur.step - 1) / (all.length - 1)) * 100}%`;
    let art = "";
    if (d.art) {
      art = `<figure class="art"><button class="art-btn" data-act="art" aria-label="${esc(t("pray.view_art"))}">`
        + `<img src="art/${d.art.key}.jpg" alt="${esc(d.art.title)}"></button>`
        + `<figcaption><span>${esc(d.art.title)}</span> · ${esc(t("art.credit", { artist: d.art.artist, date: d.art.date }))}</figcaption></figure>`;
    }
    body.innerHTML = `<p class="cap">${esc(d.cap)}</p>
      <h1 class="sect">${esc(d.sect)}</h1>
      <div class="strip-wrap">${stripSVG(step)}</div>
      <h2 class="pname"><span>${esc(d.name)}</span>${d.count ? `<span class="pcount">${esc(d.count)}</span>` : ""}</h2>
      ${art}
      <div class="blocks">${d.blocks.map((b) => `<p class="b ${b.cls}">${b.html ?? esc(b.text)}</p>`).join("")}</div>
      ${saveNote()}`;
    const last = cur.step === all.length;
    el('[data-act="next"]').textContent = last ? t("pray.amen") : t("pray.next");
    el('[data-act="prev"]').disabled = cur.step === 1;
    updateRosary(svg, step);
    root.querySelectorAll(".side-list li").forEach((li, i) => li.classList.toggle("on", step.decade === i + 1));
    mainEl.scrollTop = 0;
    window.scrollTo(0, 0);
  }

  function move(dir) {
    if (dir > 0) {
      if (cur.step < all.length) {
        cur.step++;
        if (all[cur.step - 1].kind === "announce" && navigator.vibrate) navigator.vibrate(15);
      } else return finish();
    } else if (cur.step > 1) cur.step--;
    else return;
    save();
    show();
  }
  function jump(n) { if (n) { cur.step = n; save(); show(); } }
  function finish() {
    store.complete(s, A.today);
    save();
    go("#/done", true);
  }
  const pause = () => { save(); go("#/"); };

  el('[data-act="pause"]').onclick = pause;
  el('[data-act="next"]').onclick = () => move(1);
  el('[data-act="prev"]').onclick = () => move(-1);
  svg.addEventListener("click", (e) => {
    const g = e.target.closest("[data-bead]");
    if (g) jump(stepForBead(s.opt, g.dataset.bead));
  });
  root.querySelectorAll("[data-dec]").forEach((b) => {
    b.onclick = () => jump(all.findIndex((st) => st.kind === "announce" && st.decade === +b.dataset.dec) + 1);
  });

  // the painting, full screen
  const dlg = el(".lightbox");
  body.addEventListener("click", (e) => {
    if (e.target.closest('[data-act="art"]')) {
      const d = describe(all[cur.step - 1], cur.set).art;
      dlg.querySelector("img").src = `art/${d.key}.jpg`;
      dlg.querySelector("img").alt = d.title;
      dlg.querySelector("figcaption").textContent = `${d.title} · ${t("art.credit", { artist: d.artist, date: d.date })}`;
      dlg.showModal();
      return;
    }
    // a tap on the prayer goes on (not a text selection, not after a swipe)
    if (!s.ui.tap || swiped || e.target.closest("a,button")) return;
    if (String(window.getSelection())) return;
    move(1);
  });
  dlg.addEventListener("click", () => dlg.close());

  // swipes
  let sx = 0, sy = 0, swiped = false;
  mainEl.addEventListener("pointerdown", (e) => { sx = e.clientX; sy = e.clientY; swiped = false; });
  mainEl.addEventListener("pointerup", (e) => {
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
      swiped = true;
      move(dx < 0 ? 1 : -1);
      setTimeout(() => { swiped = false; }, 50);
    }
  });

  const onKey = (e) => {
    if (dlg.open || e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key;
    if (k === " " || k === "ArrowRight" || k === "ArrowDown" || k === "PageDown" || k === "Enter") {
      if (k === "Enter" && e.target.closest && e.target.closest("button,a")) return;
      e.preventDefault(); move(1);
    } else if (k === "ArrowLeft" || k === "ArrowUp" || k === "PageUp" || k === "Backspace") {
      e.preventDefault(); move(-1);
    } else if (k === "Escape") pause();
  };
  document.addEventListener("keydown", onKey);

  // keep the screen on
  let lock = null;
  const wake = async () => {
    if (!s.ui.wake || !("wakeLock" in navigator) || document.visibilityState !== "visible") return;
    try { lock = await navigator.wakeLock.request("screen"); } catch { lock = null; }
  };
  const onVis = () => { if (document.visibilityState === "visible") wake(); else save(); };
  document.addEventListener("visibilitychange", onVis);
  wake();

  show();
  mainEl.focus({ preventScroll: true });
  return () => {
    document.removeEventListener("keydown", onKey);
    document.removeEventListener("visibilitychange", onVis);
    if (lock) lock.release().catch(() => {});
  };
}

function viewDone() {
  const s = A.st;
  root.innerHTML = `<main class="page done">
    <svg class="done-cross" viewBox="0 0 60 90" aria-hidden="true"><path d="M25 0h10v24h20v10H35v56H25V34H5V24h20z"/></svg>
    <h1>${esc(t("done.title"))}</h1>
    <p class="thanks">${esc(t("done.thanks"))}</p>
    <p class="muted">${esc(t("home.stats", { total: s.total, days: tn("streak", store.streakNow(s, A.today)) }))}</p>
    <ol class="week">${weekDots()}</ol>
    <a class="btn primary big" href="#/">${esc(t("done.home"))}</a>
    ${saveNote()}
  </main>`;
}

// ---------------------------------------------------------------- prayers

function viewPrayers() {
  root.innerHTML = `<main class="page">${bar(t("prayers.title"), "#/")}
    <ul class="list">${A.content.prayer_order.map((k) => `<li><a href="${k === "secret" ? "#/book" : "#/prayer/" + k}">`
      + `${esc(t("prayer." + k))}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></a></li>`).join("")}</ul></main>`;
}

function viewPrayer(key) {
  const C = A.content;
  let content;
  if (key === "howto") {
    content = `<ol class="howto">${t("howto.body").split("\n").map((l) => `<li>${esc(l.replace(/^\d+\.\s*/, ""))}</li>`).join("")}</ol>`;
  } else if (key === "promises") {
    content = C.promises.split("\n\n").map((p, i) => `<p class="${i === 0 ? "intro" : "promise"}">${esc(p)}</p>`).join("");
  } else if (C.prayers[key]) {
    const en = `<section><h2 class="lang-h">${esc(t("prayers.english"))}</h2><p class="prayer-text">${esc(C.prayers[key])}</p></section>`;
    const la = C.prayers_la[key] ? `<section><h2 class="lang-h">${esc(t("prayers.latin"))}</h2><p class="prayer-text" lang="la">${esc(C.prayers_la[key])}</p></section>` : "";
    content = A.st.opt.latin ? la + en : en + la;
  } else return go("#/prayers", true);
  root.innerHTML = `<main class="page reading">${bar(t("prayer." + key), "#/prayers")}<article class="prose">${content}</article></main>`;
}

// ---------------------------------------------------------------- settings

function sw(id, on, label, note, extra = "") {
  return `<li><button class="switch-row" role="switch" aria-checked="${on}" data-sw="${id}" ${extra}>`
    + `<span class="sw-text"><span>${esc(label)}</span>${note ? `<small>${esc(note)}</small>` : ""}</span>`
    + `<span class="switch" aria-hidden="true"><span></span></span></button></li>`;
}
function seg(id, value, options) {
  return `<div class="seg" role="radiogroup" data-seg="${id}">${options.map(([v, label]) =>
    `<button role="radio" aria-checked="${v === value}" data-v="${v}">${esc(label)}</button>`).join("")}</div>`;
}

function viewSettings() {
  const o = A.st.opt, u = A.st.ui;
  const canInstall = !!A.installEvt;
  root.innerHTML = `<main class="page">${bar(t("settings.title"), "#/")}
    <h2 class="group-h">${esc(t("settings.praying"))}</h2>
    <ul class="group">
      ${sw("words", o.words, t("settings.words"), t("settings.words_note"))}
      ${sw("latin", o.latin, t("settings.latin"), t("settings.latin_note"))}
      ${sw("michael", o.michael, t("settings.michael"), t("settings.michael_note"))}
      ${sw("scriptural", o.scriptural, t("settings.scriptural"), t("settings.scriptural_note"))}
      ${sw("art", o.art, t("settings.art"), t("settings.art_note"))}
      <li><a class="link-row" href="#/montfort"><span class="sw-text"><span>${esc(t("settings.montfort"))}</span>`
      + `<small>${esc(t("settings.montfort_note"))}</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></a></li>
      ${sw("tap", u.tap, t("settings.tap"), t("settings.tap_note"))}
      ${"wakeLock" in navigator ? sw("wake", u.wake, t("settings.wake"), t("settings.wake_note")) : ""}
      ${sw("rosary", u.rosary, t("settings.rosary"), t("settings.rosary_note"))}
    </ul>
    <h2 class="group-h">${esc(t("settings.display"))}</h2>
    <div class="group pad">
      <p class="seg-label">${esc(t("settings.theme"))}</p>
      ${seg("theme", u.theme, [["auto", t("theme.auto")], ["light", t("theme.light")], ["dark", t("theme.dark")]])}
      <p class="seg-label">${esc(t("settings.size"))}</p>
      ${seg("size", u.size, [["s", t("size.s")], ["m", t("size.m")], ["l", t("size.l")], ["xl", t("size.xl")]])}
      <p class="seg-label">${esc(t("settings.lang"))}</p>
      ${seg("lang", u.lang, [["auto", t("lang.auto")], ["en", "English"], ["zh", "中文"]])}
    </div>
    <h2 class="group-h">${esc(t("settings.other"))}</h2>
    <ul class="group">
      ${canInstall ? `<li><button class="link-row" data-act="install"><span class="sw-text"><span>${esc(t("settings.install"))}</span><small>${esc(t("settings.install_note"))}</small></span></button></li>` : ""}
      <li><button class="link-row" data-act="reset"><span class="sw-text"><span>${esc(t("settings.reset"))}</span><small>${esc(t("settings.reset_note"))}</small></span></button></li>
      <li><a class="link-row" href="#/about"><span class="sw-text"><span>${esc(t("settings.about"))}</span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></a></li>
    </ul>
    ${saveNote()}
  </main>`;
  bindSwitches((id, on) => {
    if (id in o) o[id] = on; else u[id] = on;
  });
  root.querySelectorAll("[data-seg]").forEach((g) => {
    g.addEventListener("click", (e) => {
      const b = e.target.closest("[data-v]");
      if (!b) return;
      u[g.dataset.seg] = b.dataset.v;
      save();
      applyUi();
      if (g.dataset.seg === "lang") { initI18n(A.lang, u.lang); A.today = getToday(A.content); document.title = t("app.title"); }
      const y = window.scrollY;
      viewSettings();
      window.scrollTo(0, y);
    });
  });
  const inst = root.querySelector('[data-act="install"]');
  if (inst) inst.onclick = async () => { A.installEvt.prompt(); await A.installEvt.userChoice; A.installEvt = null; viewSettings(); };
  const reset = root.querySelector('[data-act="reset"]');
  reset.onclick = () => {
    if (reset.dataset.armed) {
      store.resetStats(A.st); save();
      reset.querySelector("small").textContent = "✓";
      delete reset.dataset.armed;
    } else {
      reset.dataset.armed = "1";
      reset.querySelector("small").textContent = t("settings.reset_confirm");
    }
  };
}

function bindSwitches(set) {
  root.querySelectorAll("[data-sw]").forEach((b) => {
    b.onclick = () => {
      const on = b.getAttribute("aria-checked") !== "true";
      b.setAttribute("aria-checked", on);
      set(b.dataset.sw, on);
      save();
    };
  });
}

function viewMontfort() {
  const o = A.st.opt;
  root.innerHTML = `<main class="page">${bar(t("montfort.title"), "#/settings")}
    <p class="note-box">${esc(t("montfort.scope"))}</p>
    <ul class="group">${[1, 2, 3, 4, 5].map((n) => sw("m" + n, o["m" + n], t("montfort.m" + n), t(`montfort.m${n}_note`))).join("")}</ul>
    <p class="muted center"><a href="#/read/${0}">${esc(t("book.title"))}</a></p>
  </main>`;
  // link to the Methods part of the book
  book.loadIndex().then(({ index }) => {
    const r = index.find((x) => x.file === "07.txt");
    const a = root.querySelector('a[href="#/read/0"]');
    if (r && a) a.href = "#/read/" + r.n;
  });
  bindSwitches((id, on) => { o[id] = on; });
}

function viewAbout() {
  const arts = [];
  for (const id of A.content.set_order)
    for (const a of A.content.art[id]) arts.push(t("about.art_item", { title: a.title, artist: a.artist, date: a.date }));
  const text = t("about.body", { v: A.content.version, art: arts.join("\n") });
  root.innerHTML = `<main class="page reading">${bar(t("about.title"), "#/settings")}
    <article class="prose about"><p class="pre">${esc(text)}</p><p>${esc(t("about.web"))}</p><p><a href="privacy.html">${esc(t("about.privacy"))}</a></p></article></main>`;
}

// ---------------------------------------------------------------- the book

async function viewBook() {
  const { parts } = await book.loadIndex();
  const s = A.st;
  let cont = "";
  if (s.book) {
    const r = book.rowFor(s.book.f, s.book.p);
    if (r) cont = `<a class="btn primary big wide" href="#/read/${r.n}/${encodeURIComponent(s.book.p)}">${esc(t("book.continue"))}`
      + `<small>${esc(r.title)} · ${esc(t("book.para", { p: s.book.p }))}</small></a>`;
  }
  root.innerHTML = `<main class="page">${bar(t("book.title"), "#/")}
    ${cont}
    <a class="link-row card" href="#/marks"><span class="sw-text"><span>${esc(s.marks.length ? t("book.marks_n", { n: s.marks.length }) : t("book.marks"))}</span></span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></a>
    <h2 class="group-h">${esc(t("book.contents"))}</h2>
    ${parts.map((p) => `<details class="part"${s.book && p.rows.some((r) => r.file === s.book.f) ? " open" : ""}>
      <summary><span>${esc(book.partName(p))}</span><small>${esc(tn("book.sections", p.rows.length))}</small></summary>
      <ul class="list">${p.rows.map((r) => `<li><a href="#/read/${r.n}"><span class="sw-text"><span>${esc(r.part === "About" ? book.partName(p) : r.title)}</span>`
        + `${r.subtitle ? `<small>${esc(r.subtitle)}</small>` : ""}</span></a></li>`).join("")}</ul></details>`).join("")}
  </main>`;
}

async function viewRead(n, para) {
  const { index, parts } = await book.loadIndex();
  const row = index[n - 1];
  if (!row) return go("#/book", true);
  const s = A.st;
  const src = await book.sectionText(row);
  if (src === null) throw new Error("section " + n);
  const heading = row.part === "About" ? book.partName(parts[row.part_n - 1]) : row.title;
  const prev = index[n - 2], next = index[n];
  root.innerHTML = `<main class="page reading">${bar(heading, "#/book")}
    <article class="prose book">${book.sectionHTML(src, (p) => store.findMark(s, row.file, p) >= 0)}</article>
    <nav class="sect-nav">
      ${prev ? `<a class="btn ghost" href="#/read/${n - 1}">← ${esc(t("book.prev_section"))}</a>` : "<span></span>"}
      ${next ? `<a class="btn primary" href="#/read/${n + 1}">${esc(t("book.next_section"))} →</a>` : `<span class="muted">${esc(t("book.end"))}</span>`}
    </nav>
  </main>`;
  const art = root.querySelector(".book");
  art.addEventListener("click", (e) => {
    const b = e.target.closest("[data-mark]");
    if (!b) return;
    const p = b.dataset.mark;
    const on = store.toggleMark(s, row.file, p);
    save();
    b.setAttribute("aria-pressed", on);
    b.setAttribute("aria-label", t(on ? "book.unbookmark" : "book.bookmark", { p }));
    b.closest(".pgroup").classList.toggle("marked", on);
  });
  // land on the paragraph, then keep the reading place as the page scrolls
  if (para) {
    const target = document.getElementById("para-" + para);
    if (target) target.scrollIntoView({ block: "start" });
  } else window.scrollTo(0, 0);
  const place = () => {
    const top = 70;
    let p = row.first || null;
    for (const g of art.querySelectorAll("[data-para]")) {
      if (!g.dataset.para) continue;
      if (g.getBoundingClientRect().bottom > top) { p = g.dataset.para; break; }
    }
    if (row.part === "About") p = "0";
    if (p) { s.book = { f: row.file, p }; save(); }
  };
  let timer = 0;
  const onScroll = () => { clearTimeout(timer); timer = setTimeout(place, 300); };
  window.addEventListener("scroll", onScroll, { passive: true });
  place();
  return () => { window.removeEventListener("scroll", onScroll); clearTimeout(timer); };
}

async function viewMarks() {
  await book.loadIndex();
  const s = A.st;
  const items = s.marks.map((m, i) => {
    const r = book.rowFor(m.f, m.p);
    return { m, i, r };
  }).filter((x) => x.r);
  root.innerHTML = `<main class="page">${bar(t("book.marks"), "#/book")}
    ${items.length ? `<ul class="list marks">${items.map(({ m, i, r }) => `<li>
      <a href="#/read/${r.n}/${encodeURIComponent(m.p)}"><span class="sw-text"><span>${esc(r.title)} · ${esc(t("book.para", { p: m.p }))}</span>
      <small data-snip="${i}"></small></span></a>
      <button class="icon-btn" data-rm="${i}" aria-label="${esc(t("book.remove"))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></li>`).join("")}</ul>`
      : `<p class="note-box">${esc(t("book.marks_none"))}</p>`}
    <p class="muted center">${esc(t("book.marks_help_web"))}</p>
  </main>`;
  root.querySelectorAll("[data-rm]").forEach((b) => {
    b.onclick = () => { s.marks.splice(+b.dataset.rm, 1); save(); viewMarks(); };
  });
  for (const { m, i } of items) {
    book.snippet(m.f, m.p).then((txt) => {
      const el = root.querySelector(`[data-snip="${i}"]`);
      if (el) el.textContent = txt;
    }).catch(() => {});
  }
}

// ---------------------------------------------------------------- routing

function viewError(err) {
  console.error(err);
  root.innerHTML = `<main class="page done">
    <h1>${esc(t("error.title"))}</h1><p>${esc(t("error.note"))}</p>
    <a class="btn primary" href="#/">${esc(t("done.home"))}</a></main>`;
}

async function render() {
  if (A.cleanup) { try { A.cleanup(); } catch { /* ignore */ } A.cleanup = null; }
  // the day may have changed since the app was opened
  const td = getToday(A.content);
  if (!A.today || td.day !== A.today.day) A.today = td;
  const parts = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  const [name, a, b] = parts;
  const VIEWS = {
    "": viewHome, choose: viewChoose, pray: viewPray, done: viewDone, prayers: viewPrayers,
    prayer: () => viewPrayer(a), settings: viewSettings, montfort: viewMontfort, about: viewAbout,
    book: viewBook, read: () => viewRead(+a || 1, b), marks: viewMarks,
  };
  const v = VIEWS[name] || viewHome;
  document.body.dataset.view = name || "home";
  try {
    const c = await v();
    if (typeof c === "function") A.cleanup = c;
    if (name !== "read" && name !== "pray") window.scrollTo(0, 0);
    const h = root.querySelector("h1");
    if (h && name !== "pray") { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  } catch (err) {
    viewError(err);
  }
}

function registerSW() {
  if (!("serviceWorker" in navigator) || location.protocol === "file:") return;
  navigator.serviceWorker.register("sw.js").then((reg) => {
    reg.addEventListener("updatefound", () => {
      const nw = reg.installing;
      nw.addEventListener("statechange", () => {
        if (nw.state !== "installed") return;
        if (navigator.serviceWorker.controller) {
          toast(t("update.ready"), { label: t("update.reload"), run: () => nw.postMessage("skip") });
        } else toast(t("offline.ready"));
      });
    });
  }).catch(() => {});
  // reload only when an update replaces a running version (not on the very first visit)
  let reloaded = !navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloaded) return;
    reloaded = true;
    location.reload();
  });
}

async function boot() {
  try {
    const [content, lang] = await Promise.all([
      fetch("data/content.json").then((r) => r.json()),
      fetch("data/lang.json").then((r) => r.json()),
    ]);
    A.content = content;
    A.lang = lang;
  } catch (err) {
    root.innerHTML = `<main class="page done"><h1>Holy Rosary</h1><p>Could not load the app's data. Check your connection and reload.</p></main>`;
    return;
  }
  A.st = store.load();
  applyUi();
  initI18n(A.lang, A.st.ui.lang);
  document.title = t("app.title");
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyUi);
  window.addEventListener("hashchange", render);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && getToday(A.content).day !== A.today.day && document.body.dataset.view === "home") render();
  });
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); A.installEvt = e; });
  render();
  registerSW();
}

boot();
