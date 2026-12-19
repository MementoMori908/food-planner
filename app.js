// Unser Food Planner – Oberfläche (Design "Charcoal & Koralle")
import * as C from './core.js';
import * as store from './store.js';
import * as sync from './sync.js';
import * as IMP from './importer.js';
import * as W from './wrapped.js';
import { CATEGORIES, CUISINES, SNACK_CATS } from './data.js';

export const APP_VERSION = '2.3.0';

// ---------------------------------------------------------------- Hilfsfunktionen
const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const doc = () => store.get();
const S = () => C.settingsOf(doc());
const pname = (p) => esc(S().persons[p].name);
const today = () => C.todayBerlin();
const curWid = () => C.weekStartOf(today());
const num = (v, d = 1) => Number(v).toLocaleString('de-DE', { maximumFractionDigits: d });
const cuisineName = (r) => CUISINES[r?.cuisine]?.name || 'International';
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const lsGet = (k, d = null) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignorieren */ } };
const berlinHour = () => Number(new Intl.DateTimeFormat('de-DE', { timeZone: C.TZ, hour: 'numeric', hourCycle: 'h23' }).format(new Date()));

const ICON = {
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  swap: '<svg viewBox="0 0 24 24"><path d="M4 9a8 8 0 0 1 14.3-3.5L20 7.5M20 3.5v4h-4M20 15a8 8 0 0 1-14.3 3.5L4 16.5M4 20.5v-4h4"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 12v6.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V12"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  minus: '<svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg>',
  home: '<svg viewBox="0 0 24 24"><path d="M4 11 12 4l8 7v8.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19.5z"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="3.5"/><path d="M3.5 10h17M12 13v5M9.5 15.5h5"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.3-4.3"/></svg>',
  pan: '<svg viewBox="0 0 24 24"><circle cx="10" cy="13" r="6.5"/><path d="M16.5 13H22M7.5 4.5c0-1 1-1 1-2M11 4.5c0-1 1-1 1-2"/></svg>',
  timer: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M9.5 3h5"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10-6.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>',
  link: '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
  spark: '<svg viewBox="0 0 24 24"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/></svg>',
};

// ---------------------------------------------------------------- Zustand der Oberfläche
const ui = {
  route: 'today', weekOffset: 0, dayIdx: null, shopWeek: null, shopTrip: null, shopGroup: 'cat',
  recipeTab: 'rezepte', recipeFilter: 'alle', recipeQuery: '', snackCat: 'alle',
  showHave: false, sheet: null, pendingRender: false, flashKey: null, cook: null,
};
const TABS = ['today', 'week', 'shop', 'recipes'];

// ---------------------------------------------------------------- Darstellung (Dunkel/Hell)
function applyTheme() {
  const t = lsGet('ufp:theme', 'dark');
  if (t === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', t);
  const dark = t === 'dark' || (t === 'auto' && !window.matchMedia('(prefers-color-scheme: light)').matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#141618' : '#F4F1EC');
}

// ---------------------------------------------------------------- Übergänge
function transition(fn) {
  if (!document.startViewTransition || reduced()) { fn(); return; }
  document.startViewTransition(fn);
}
// Gericht "morpht" vom Tippziel in die Rezeptansicht (View Transitions, Safari 18+)
function morphOpen(srcEl, open) {
  const from = srcEl?.querySelector('[data-morph]') || (srcEl?.matches?.('[data-morph]') ? srcEl : null);
  if (!document.startViewTransition || reduced() || !from) { open(false); return; }
  from.style.viewTransitionName = 'dish';
  const vt = document.startViewTransition(() => {
    from.style.viewTransitionName = '';
    open(true);
    const to = $('#sheet-root .r-hero .blob');
    if (to) to.style.viewTransitionName = 'dish';
  });
  vt.finished.finally(() => { const to = $('#sheet-root .r-hero .blob'); if (to) to.style.viewTransitionName = ''; });
}

// ---------------------------------------------------------------- Bausteine
function mealLabel(m) {
  const s = S();
  if (m.slot === 'breakfast') return `Frühstück · ${esc(s.persons.A.name)}`;
  if (m.slot === 'lunchbox') return `Lunchbox · ${esc(s.persons.B.name)}`;
  if (m.slot === 'dinner') return 'Abendessen · gemeinsam';
  return m.persons.length > 1 ? 'Mittagessen · gemeinsam' : `Mittagessen · ${esc(s.persons.A.name)}`;
}
function mealInfo(m) {
  const r = m.recipe;
  if (m.kind === 'leftover' && !m.broken) return { title: `Reste: ${esc(r.name)}`, meta: 'Am Vorabend mitgekocht', emoji: r.emoji, ok: true };
  if (m.kind === 'leftover' || m.kind === 'empty' || !r) {
    return { title: m.missing ? 'Rezept nicht mehr vorhanden' : m.broken ? 'Reste passen nicht – bitte wählen' : 'Noch nichts geplant', meta: 'Gericht wählen', emoji: '＋', ok: false };
  }
  const bits = [`${r.time} Min.`];
  if (m.slot === 'dinner' && r.effort === 'aufwendig') bits.push('Kochabend');
  if (m.portions && (m.slot === 'dinner' || m.persons.length > 1)) bits.push(`${num(m.portions)} Portionen`);
  if (m.dependents?.length) bits.push('inkl. Lunchbox');
  if (m.slot === 'lunchbox') bits.push('am Vorabend vorbereiten');
  return { title: esc(r.name), meta: bits.join(' · '), emoji: r.emoji, ok: true };
}

function mealCard(m, { swap = true } = {}) {
  const r = m.recipe; const info = mealInfo(m);
  const open = info.ok ? `data-action="open-recipe" data-id="${r.id}" data-key="${m.key}" data-wid="${m.wid}"` : `data-action="swap" data-key="${m.key}" data-wid="${m.wid}"`;
  return `<article class="meal ${ui.flashKey === m.key ? 'flash' : ''}">
    <button class="meal-main" ${open}><span class="meal-emoji" data-morph>${info.emoji}</span>
      <span class="meal-text"><span class="meal-label">${mealLabel(m)}</span><span class="meal-title">${info.title}</span><span class="meal-meta">${info.meta}</span></span></button>
    ${swap ? `<button class="swap-btn" data-action="swap" data-key="${m.key}" data-wid="${m.wid}">${ICON.swap}<span>${info.ok && !m.broken ? 'Anderes Gericht' : 'Gericht wählen'}</span></button>` : ''}
  </article>`;
}

function taskRow(t) {
  if (t.route) {
    return `<button class="task" data-action="go-shop" data-wid="${t.wid}" data-trip="${t.trip}">
      <span class="task-icon">${t.icon}</span><span class="task-text"><b>${esc(t.title)}</b><small>${esc(t.detail)}</small></span><span class="chev">${ICON.right}</span></button>`;
  }
  if (t.warn) {
    return `<button class="task warn" data-action="swap" data-key="${t.mealKey}" data-wid="${t.wid}">
      <span class="task-icon">${t.icon}</span><span class="task-text"><b>${esc(t.title)}</b><small>${esc(t.detail)}</small></span><span class="chev">${ICON.right}</span></button>`;
  }
  return `<div class="task ${t.done ? 'done' : ''}">
    <button class="check ${t.done ? 'on' : ''}" data-action="toggle-prep" data-id="${esc(t.id)}" aria-label="Erledigt">${ICON.check}</button>
    <button class="task-text" ${t.recipeId ? `data-action="open-recipe" data-id="${t.recipeId}"` : ''}><b>${t.icon} ${esc(t.title)}</b><small>${esc(t.detail)}</small></button>
  </div>`;
}

function header(title, eyebrow = '', right = '') {
  return `<header class="top"><div class="top-row"><p class="eyebrow">${eyebrow}</p><div class="top-actions">${right}</div></div><h1>${title}</h1></header>`;
}
function syncPill() {
  const i = sync.info();
  if (!i.configured) return '';
  const map = { ok: ['ok', 'Synchron'], syncing: ['busy', 'Sync …'], offline: ['warn', 'Offline'], error: ['warn', 'Sync-Fehler'], idle: ['busy', 'Verbinde …'] };
  const [cls, label] = map[i.state] || map.idle;
  return `<button class="pill ${cls}" data-action="sync-now" aria-label="Jetzt synchronisieren"><span class="dot"></span>${label}</button>`;
}
const gearBtn = () => `<button class="icon-btn" data-action="go" data-route="settings" aria-label="Einstellungen">${ICON.gear}</button>`;
const seg = (items, cur, extra = '') => `<div class="seg ${extra}" style="--n:${items.length};--i:${Math.max(0, items.findIndex((x) => x.v === cur))}">${items.map((x) => `<button class="${x.v === cur ? 'on' : ''}" ${x.attrs}>${x.html}</button>`).join('')}</div>`;

function snackRow(sn, removable = true) {
  return `<div class="task"><button class="task-text" data-action="open-recipe" data-id="${sn.recipe.id}" style="flex-direction:row;align-items:center;gap:12px">
    <span class="task-icon">${sn.recipe.emoji}</span><span style="display:flex;flex-direction:column"><b>${esc(sn.recipe.name)}</b><small>Snack · ${pname(sn.person)}</small></span></button>
    ${removable ? `<button class="icon-btn small" data-action="remove-snack" data-id="${sn.id}" aria-label="Snack entfernen">${ICON.close}</button>` : ''}</div>`;
}

function nextTrip() {
  const d = doc(); const t = today(); const cw = curWid(); const opts = [];
  for (const wid of [cw, C.addDays(cw, 7)]) {
    if (!d.weeks[wid]) continue;
    const td = C.tripDates(d, wid);
    for (const n of [1, 2]) if (td[n] >= t) opts.push({ wid, n, date: td[n] });
  }
  opts.sort((a, b) => a.date.localeCompare(b.date));
  return opts[0] || null;
}
const newRecipes = () => [...C.allRecipes(doc()).values()].filter((r) => C.isNew(r, today()));

// ---------------------------------------------------------------- Ansicht: Heute
function viewToday() {
  const d = doc(); const date = today(); const wid = C.weekStartOf(date);
  const meals = C.mealsForDate(d, date);
  const tasks = C.prepTasks(d, date);
  const h = berlinHour();
  const windowEnd = { breakfast: 10, lunch: 14, lunchbox: 14, dinner: 24 };
  const mine = meals.filter((m) => m.slot !== 'lunchbox');
  const now = mine.find((m) => h < windowEnd[m.slot]) || mine[mine.length - 1];
  const tomorrowLb = C.mealsForDate(d, C.addDays(date, 1)).find((m) => m.slot === 'lunchbox' && m.kind === 'recipe' && m.recipe);
  const kitchen = meals.filter((m) => m.kind === 'recipe' && m.recipe && m.slot !== 'lunchbox').reduce((s, m) => s + m.recipe.active, 0) + (tomorrowLb ? tomorrowLb.recipe.active : 0);
  const openTasks = tasks.filter((t) => !t.done && !t.auto && !t.route).length;
  const nt = nextTrip();
  const ntList = nt ? C.shopping(d, nt.wid).trips[nt.n - 1] : null;

  let hero = '';
  if (now) {
    const info = mealInfo(now);
    const label = { breakfast: 'Jetzt: Frühstück', lunch: 'Als Nächstes: Mittagessen', dinner: 'Heute Abend' }[now.slot] || 'Als Nächstes';
    hero = `<section class="hero-card ${ui.flashKey === now.key ? 'flash' : ''}">
      <div class="hero-top"><span class="live"></span>${label}</div>
      <button class="hero-main" ${info.ok ? `data-action="open-recipe" data-id="${now.recipe.id}" data-key="${now.key}" data-wid="${now.wid}"` : `data-action="swap" data-key="${now.key}" data-wid="${now.wid}"`}>
        <span class="blob" data-morph>${info.emoji}</span>
        <span><h2 class="hero-title">${info.title}</h2><span class="hero-meta">${info.meta}</span></span></button>
      <div class="hero-actions">
        ${info.ok ? `<button class="btn primary" data-action="cook" data-id="${now.recipe.id}" data-p="${now.portions || now.recipe.servings}">${ICON.pan} Kochmodus</button>` : '<span></span>'}
        <button class="btn" data-action="swap" data-key="${now.key}" data-wid="${now.wid}">${ICON.swap} Anderes Gericht</button>
      </div></section>`;
  }
  const order = ['breakfast', 'lunch', 'lunchbox', 'dinner'];
  const tl = meals.slice().sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot)).map((m) => {
    const info = mealInfo(m);
    const past = h >= windowEnd[m.slot] && m.slot !== 'lunchbox';
    const open = info.ok ? `data-action="open-recipe" data-id="${m.recipe.id}" data-key="${m.key}" data-wid="${m.wid}"` : `data-action="swap" data-key="${m.key}" data-wid="${m.wid}"`;
    return `<div class="tl-item ${m === now ? 'now' : ''} ${past ? 'done' : ''} ${ui.flashKey === m.key ? 'flash' : ''}">
      <button class="tl-emoji" ${open} aria-label="${esc(mealLabel(m))}"><span data-morph>${info.emoji}</span></button>
      <button class="tl-text" ${open}><span class="tl-label">${mealLabel(m)}</span><span class="tl-title">${info.title}</span><span class="tl-meta">${info.meta}</span></button>
      <button class="icon-btn small" data-action="swap" data-key="${m.key}" data-wid="${m.wid}" aria-label="Anderes Gericht">${ICON.swap}</button></div>`;
  }).join('');

  // Bewertung des gestrigen Abendessens (fließt in künftige Pläne ein)
  const y = C.addDays(date, -1);
  const yDinner = C.mealsForDate(d, y).find((m) => m.slot === 'dinner' && m.kind === 'recipe' && m.recipe);
  const rateCard = yDinner && !C.ratingOf(d, yDinner.recipe.id) && !d.prep?.[`rate|${y}`]?.v
    ? `<section class="card rate-card"><b>Wie war gestern „${esc(yDinner.recipe.name)}“?</b><small class="muted-text">Gute Bewertungen kommen öfter, schlechte seltener.</small>
      <div class="stars">${[1, 2, 3, 4, 5].map((v) => `<button data-action="rate" data-id="${yDinner.recipe.id}" data-v="${v}" data-day="${y}" aria-label="${v} Sterne">★</button>`).join('')}</div>
      <button class="link-btn" style="align-self:flex-start;padding-left:0" data-action="skip-rate" data-day="${y}">Überspringen</button></section>` : '';
  const fresh = newRecipes();
  const seen = lsGet('ufp:seen-new', '');
  const newCard = fresh.length && seen !== fresh.map((r) => r.id).join(',')
    ? `<button class="card hint" data-action="show-new" style="width:100%;text-align:left"><span class="task-icon">✨</span><div><b>${fresh.length} neue Rezepte</b><small>Werden ab sofort mit eingeplant</small></div><span class="chev">${ICON.right}</span></button>` : '';
  const wrapCard = date.slice(5, 7) === '12' && date >= `${date.slice(0, 4)}-12-10` && !lsGet(`ufp:wrap-seen-${date.slice(0, 4)}`)
    ? `<button class="card hint wrap-hint" data-action="wrapped" data-period="jahr" style="width:100%;text-align:left"><span class="task-icon">✨</span><div><b>Euer Jahr ${date.slice(0, 4)} ist da</b><small>Der Mahlzeit!-Rückblick: eure Lieblingsgerichte, Küchen und Zahlen</small></div><span class="chev">${ICON.right}</span></button>` : '';
  const installHint = !isStandalone() && isIOS() && !lsGet('ufp:hint-install')
    ? `<div class="card hint"><div><b>Als App installieren</b><small>In Safari auf Teilen tippen und „Zum Home-Bildschirm“ wählen.</small></div><button class="icon-btn small" data-action="dismiss-install" aria-label="Hinweis schließen">${ICON.close}</button></div>` : '';
  const storageWarn = store.lastStorageError() ? '<div class="card hint"><div><b>Speichern nicht möglich</b><small>Der Gerätespeicher ist voll oder im privaten Modus.</small></div></div>' : '';
  const snacks = C.weekSnacks(d, wid).filter((s) => s.date === date);
  return `${header(esc(C.fmtDayLong(date)), 'Heute', syncPill() + gearBtn())}
  <div class="reveal">${storageWarn}${installHint}${wrapCard}${newCard}${hero}
  <div class="stats">
    <div class="stat"><b>${kitchen}</b><span>Min. Küche</span></div>
    <div class="stat ${openTasks ? 'hot' : ''}"><b>${openTasks}</b><span>vorbereiten</span></div>
    <button class="stat" data-action="${nt ? 'go-shop' : 'go'}" data-route="shop" ${nt ? `data-wid="${nt.wid}" data-trip="${nt.n}"` : ''} style="text-align:left"><b>${ntList ? ntList.total - ntList.done : 0}</b><span>${nt ? `Einkauf ${nt.n} ${nt.date === date ? 'heute' : C.DAY_SHORT[C.weekdayIdx(nt.date)]}` : 'Einkauf'}</span></button>
  </div>
  ${rateCard}</div>
  <h2 class="section">Dein Tag</h2>
  <section class="timeline reveal">${tl}</section>
  ${snacks.length ? `<h2 class="section">Snacks heute</h2><section class="card list">${snacks.map((s) => snackRow(s)).join('')}</section>` : ''}
  <h2 class="section">Für morgen vorbereiten</h2>
  <section class="card list reveal">${tasks.length ? tasks.map(taskRow).join('') : '<p class="empty">Nichts vorzubereiten – genießt den Abend.</p>'}</section>`;
}

// ---------------------------------------------------------------- Ansicht: Woche
function isoWeek(iso) {
  const thu = C.addDays(iso, 3 - C.weekdayIdx(iso));
  return 1 + Math.round(C.diffDays(C.weekStartOf(`${thu.slice(0, 4)}-01-04`), C.weekStartOf(thu)) / 7);
}
function viewWeek() {
  const d = doc(); const cw = curWid();
  const wid = C.addDays(cw, 7 * ui.weekOffset);
  const past = wid < cw;
  const dates = C.weekDates(wid);
  const range = `${C.fmtDate(wid, { day: 'numeric', month: 'short' })} – ${C.fmtDate(dates[6], { day: 'numeric', month: 'short' })}`;
  const nav = `<div class="week-nav"><button class="icon-btn" data-action="week-shift" data-d="-1" aria-label="Vorherige Woche">${ICON.left}</button>
    <div class="week-nav-label"><b>KW ${isoWeek(wid)}</b><small>${ui.weekOffset === 0 ? 'Diese Woche' : ui.weekOffset === 1 ? 'Nächste Woche' : past ? 'Vergangen' : 'Später'} · ${range}</small></div>
    <button class="icon-btn" data-action="week-shift" data-d="1" aria-label="Nächste Woche">${ICON.right}</button></div>`;
  const actions = d.weeks[wid] ? `<button class="icon-btn" data-action="share-week" data-wid="${wid}" aria-label="Plan teilen">${ICON.share}</button>` : '';
  if (!d.weeks[wid]) {
    return `${header('Woche', 'Wochenplan', actions)}${nav}<div class="card empty-state"><p>${past ? 'Für diese Woche gibt es keinen gespeicherten Plan.' : 'Diese Woche ist noch nicht geplant.'}</p>
      ${past ? '' : `<button class="btn primary" data-action="plan-week" data-wid="${wid}">Woche planen</button>`}</div>`;
  }
  const meals = C.weekMeals(d, wid);
  const todayIdx = dates.indexOf(today());
  if (ui.dayIdx == null) ui.dayIdx = todayIdx >= 0 ? todayIdx : 0;
  const sel = dates[ui.dayIdx];
  const tripDays = {};
  for (const w of [wid, C.addDays(wid, 7)]) {
    if (!d.weeks[w]) continue;
    const td = C.tripDates(d, w);
    tripDays[td[1]] = { wid: w, n: 1 }; tripDays[td[2]] = { wid: w, n: 2 };
  }
  const pills = dates.map((date, i) => {
    const din = meals.find((m) => m.date === date && m.slot === 'dinner');
    const marks = `${din?.recipe?.effort === 'aufwendig' ? '<i class="mk fire"></i>' : ''}${tripDays[date] ? '<i class="mk cart"></i>' : ''}`;
    return `<button class="day-pill ${i === ui.dayIdx ? 'sel' : ''} ${date === today() ? 'today' : ''}" data-action="pick-day" data-i="${i}"><span>${C.DAY_SHORT[i]}</span><b>${Number(date.slice(8))}</b><span class="marks">${marks}</span></button>`;
  }).join('');
  const dayMeals = meals.filter((m) => m.date === sel);
  const din = dayMeals.find((m) => m.slot === 'dinner');
  const chips = [];
  if (din?.recipe) chips.push(din.recipe.effort === 'aufwendig' ? '<span class="chip hot">Kochabend</span>' : '<span class="chip">Schnelles Abendessen</span>');
  if (tripDays[sel]) chips.push(`<button class="chip" data-action="go-shop" data-wid="${tripDays[sel].wid}" data-trip="${tripDays[sel].n}">🛒 Einkauf ${tripDays[sel].n}</button>`);
  const snacks = C.weekSnacks(d, wid).filter((s) => s.date === sel);
  const tasks = past ? [] : C.prepTasks(d, sel).filter((t) => !t.auto);
  return `${header('Woche', 'Wochenplan', actions)}${nav}
  <div class="day-pills">${pills}</div>
  <div class="day-head"><h2>${esc(C.fmtDayLong(sel))}</h2><div class="chips">${chips.join('')}</div></div>
  <section class="reveal">${dayMeals.map((m) => mealCard(m, { swap: !past })).join('')}</section>
  ${snacks.length ? `<h2 class="section">Snacks</h2><section class="card list">${snacks.map((s) => snackRow(s, !past)).join('')}</section>` : ''}
  ${tasks.length ? `<h2 class="section">An diesem Tag vorbereiten</h2><section class="card list">${tasks.map(taskRow).join('')}</section>` : ''}
  ${past ? '' : `<button class="btn ghost wide" data-action="confirm-regenerate" data-wid="${wid}">${ICON.swap} Ganze Woche neu planen</button>`}`;
}

// ---------------------------------------------------------------- Ansicht: Einkauf
function autoShopWeek() {
  const d = doc(); const cw = curWid(); const next = C.addDays(cw, 7);
  if (d.weeks[next] && today() >= C.addDays(C.tripDates(d, next)[1], -1)) return next;
  return cw;
}
function ring(pct, label) {
  const r = 40; const c = 2 * Math.PI * r;
  return `<div class="ring"><svg viewBox="0 0 96 96"><circle class="track" cx="48" cy="48" r="${r}"/><circle class="val" cx="48" cy="48" r="${r}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - pct / 100)).toFixed(1)}"/></svg><b>${label}</b></div>`;
}
function itemRow(it, wid, n) {
  const buy = C.fmtBuy(it);
  const sub = [buy, it.carried ? `${C.fmtQty(it.carried, it.unit)} noch von Einkauf 1` : '', ui.shopGroup === 'cat' ? it.recipes.join(', ') : ''].filter(Boolean).join(' · ');
  return `<div class="item ${it.checked ? 'done' : ''}">
    <button class="item-main" data-action="check" data-wid="${wid}" data-n="${n}" data-id="${it.id}" data-qty="${it.shownNeed}">
      <span class="check ${it.checked ? 'on' : ''}">${ICON.check}</span>
      <span class="item-text"><b>${esc(it.name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}${it.qtyChanged ? '<em class="badge">Menge geändert</em>' : ''}</span>
      <span class="qty">${C.fmtQty(it.need, it.unit, true)}</span></button>
    <button class="icon-btn small ghost" data-action="have" data-id="${it.id}" aria-label="Schon zu Hause">${ICON.home}</button></div>`;
}
function viewShop() {
  const d = doc(); const cw = curWid();
  const wid = d.weeks[ui.shopWeek] ? ui.shopWeek : autoShopWeek();
  const list = C.shopping(d, wid);
  if (ui.shopTrip == null) ui.shopTrip = today() > list.trips[0].date ? 2 : 1;
  const trip = list.trips[ui.shopTrip - 1];
  const pct = trip.total ? Math.round((trip.done / trip.total) * 100) : 0;
  const hasNext = !!d.weeks[C.addDays(cw, 7)];
  const weekSeg = hasNext ? seg([
    { v: cw, attrs: `data-action="shop-week" data-wid="${cw}"`, html: 'Diese Woche' },
    { v: C.addDays(cw, 7), attrs: `data-action="shop-week" data-wid="${C.addDays(cw, 7)}"`, html: 'Nächste Woche' }], wid) : '';
  const tripSeg = seg(list.trips.map((t) => ({ v: t.n, attrs: `data-action="shop-trip" data-n="${t.n}"`,
    html: `<b>Einkauf ${t.n}</b><small>${C.DAY_SHORT[C.weekdayIdx(t.date)]}, ${C.fmtDate(t.date, { day: 'numeric', month: 'numeric' })}</small>` })), ui.shopTrip);
  const scope = ui.shopTrip === 1 ? 'Montag bis Mittwoch plus Vorräte und Tiefkühl für die ganze Woche' : 'Frisches für Donnerstag bis Sonntag';
  let rows = '';
  if (ui.shopGroup === 'cat') {
    let cat = null;
    for (const it of trip.items) {
      if (it.cat !== cat) { cat = it.cat; const c = CATEGORIES.find((x) => x.id === cat); rows += `<h3 class="cat">${c?.emoji || ''} ${esc(c?.name || 'Sonstiges')}</h3>`; }
      rows += itemRow(it, wid, trip.n);
    }
  } else {
    const byRecipe = new Map();
    for (const it of trip.items) for (const rn of it.recipes) { if (!byRecipe.has(rn)) byRecipe.set(rn, []); byRecipe.get(rn).push(it); }
    for (const [rn, its] of [...byRecipe.entries()].sort((a, b) => a[0].localeCompare(b[0], 'de'))) rows += `<h3 class="cat">${esc(rn)}</h3>${its.map((it) => itemRow(it, wid, trip.n)).join('')}`;
  }
  if (trip.manual.length) {
    rows += '<h3 class="cat">🛒 Eigene Artikel</h3>';
    for (const m of trip.manual) {
      rows += `<div class="item ${m.checked ? 'done' : ''}"><button class="item-main" data-action="check-manual" data-id="${m.key}"><span class="check ${m.checked ? 'on' : ''}">${ICON.check}</span>
        <span class="item-text"><b>${esc(m.name)}</b></span><span class="qty">${esc(m.qty)}</span></button>
        <button class="icon-btn small ghost" data-action="remove-manual" data-id="${m.key}" aria-label="Entfernen">${ICON.trash}</button></div>`;
    }
  }
  const covered = trip.covered.length ? `<details class="card fold"><summary>Reicht noch aus Einkauf 1 (${trip.covered.length})</summary>
    ${trip.covered.map((it) => `<div class="item muted"><span class="item-text"><b>${esc(it.name)}</b><small>${C.fmtQty(it.raw, it.unit, true)} benötigt – Rest aus der Packung vom ersten Einkauf</small></span></div>`).join('')}</details>` : '';
  const have = trip.haveItems.length ? `<details class="card fold" ${ui.showHave ? 'open' : ''} data-fold="have"><summary>Schon zu Hause (${trip.haveItems.length})</summary>
    ${trip.haveItems.map((it) => `<div class="item muted"><span class="item-text"><b>${esc(it.name)}</b><small>${C.fmtQty(it.need, it.unit, true)} benötigt</small></span><button class="btn tiny" data-action="unhave" data-id="${it.id}">Auf Liste</button></div>`).join('')}</details>` : '';
  const open = trip.total - trip.done;
  return `${header('Einkauf', `KW ${isoWeek(wid)}`, `<button class="icon-btn" data-action="share-list" data-wid="${wid}" data-n="${trip.n}" aria-label="Liste teilen">${ICON.share}</button>`)}
  ${weekSeg}${tripSeg}
  <div class="shop-head">${ring(pct, `${pct}%`)}<div><p class="big">${open ? `${open} ${open === 1 ? 'Artikel' : 'Artikel'} offen` : 'Alles erledigt ✓'}</p><p class="muted-text">${esc(scope)}</p></div></div>
  ${seg([{ v: 'cat', attrs: 'data-action="shop-group" data-g="cat"', html: 'Nach Gang' }, { v: 'recipe', attrs: 'data-action="shop-group" data-g="recipe"', html: 'Nach Rezept' }], ui.shopGroup)}
  <section class="card list">${rows || '<p class="empty">Für diesen Einkauf wird nichts benötigt.</p>'}</section>
  <form class="card add-item" data-form="add-manual" data-wid="${wid}" data-n="${trip.n}">
    <input name="name" placeholder="Artikel ergänzen …" autocomplete="off" required><input name="qty" placeholder="Menge" autocomplete="off" class="qty-in">
    <button class="icon-btn coral" aria-label="Hinzufügen">${ICON.plus}</button></form>
  ${covered}${have}`;
}

// ---------------------------------------------------------------- Ansicht: Rezepte & Snacks
const FILTERS = [['alle', 'Alle'], ['neu', 'Neu'], ['reste', 'Reste verwerten'], ['fav', 'Favoriten'], ['abend', 'Abendessen'], ['mittag', 'Mittag'], ['lunchbox', 'Lunchbox'], ['fruehstueck', 'Frühstück'], ['eigene', 'Eigene']];
function leftoverInfo() {
  const d = doc(); const cw = curWid(); const map = new Map();
  for (const w of [cw, C.addDays(cw, 7)]) if (d.weeks[w]) for (const x of C.leftoverIngredients(d, w)) if (!map.has(x.id)) map.set(x.id, x);
  return [...map.values()];
}
function recipeListHtml() {
  const d = doc(); const q = ui.recipeQuery.trim().toLowerCase(); const f = ui.recipeFilter;
  let list = [...C.allRecipes(d).values()].filter((r) => !r.types.includes('snack') || r.types.length > 1);
  let score = null; let hint = '';
  if (f === 'fav') list = list.filter((r) => C.isFavorite(d, r.id));
  else if (f === 'eigene') list = list.filter((r) => d.customRecipes[r.id]);
  else if (f === 'neu') list = list.filter((r) => C.isNew(r, today(), 30));
  else if (f === 'reste') {
    const rest = leftoverInfo(); const ids = new Set(rest.map((x) => x.id));
    score = (r) => r.ing.filter(([id]) => ids.has(id)).length;
    list = list.filter((r) => score(r) > 0 && !C.blockReason(d, r));
    hint = rest.length ? `<p class="rest-hint">Angebrochen diese Woche: ${rest.slice(0, 6).map((x) => esc(x.name)).join(', ')}</p>` : '<p class="rest-hint">Diese Woche bleibt nichts Nennenswertes übrig.</p>';
  } else if (f !== 'alle') list = list.filter((r) => r.types.includes(f) && (f !== 'lunchbox' || r.lunchbox?.ok));
  if (q) list = list.filter((r) => r.name.toLowerCase().includes(q) || cuisineName(r).toLowerCase().includes(q) || r.ing.some(([id]) => C.ingredient(d, id).name.toLowerCase().includes(q)));
  list.sort((a, b) => (score ? score(b) - score(a) : 0) || Number(C.isFavorite(d, b.id)) - Number(C.isFavorite(d, a.id)) || a.name.localeCompare(b.name, 'de'));
  if (!list.length) return `${hint}<p class="empty">Keine Rezepte gefunden.</p>`;
  return `${hint}<div class="rgrid reveal">${list.map((r) => recipeTile(r)).join('')}</div>`;
}
function recipeTile(r, extra = '') {
  const d = doc(); const blocked = C.blockReason(d, r);
  return `<div class="rtile"><button data-action="open-recipe" data-id="${r.id}" style="display:flex;flex-direction:column;gap:8px;text-align:left;flex:1">
    <span class="r-emoji" data-morph>${r.emoji}</span><b>${esc(r.name)}${C.isNew(r, today()) ? '<span class="badge-new">Neu</span>' : ''}</b>
    <small>${r.time} Min. · ${esc(cuisineName(r))}${blocked ? ` · <span class="warn-text">${esc(blocked)}</span>` : ''}</small></button>
    ${C.isFavorite(d, r.id) ? '<span class="fav-dot">♥</span>' : ''}${extra}</div>`;
}
function viewRecipes() {
  const tabSeg = seg([{ v: 'rezepte', attrs: 'data-action="recipe-tab" data-tab="rezepte"', html: 'Rezepte' }, { v: 'snacks', attrs: 'data-action="recipe-tab" data-tab="snacks"', html: 'Snacks' }], ui.recipeTab);
  const head = header(ui.recipeTab === 'snacks' ? 'Snacks' : 'Rezepte', `${C.allRecipes(doc()).size} in der Bibliothek`, `<button class="icon-btn coral" data-action="add-recipe" aria-label="Rezept hinzufügen">${ICON.plus}</button>${gearBtn()}`);
  if (ui.recipeTab === 'snacks') {
    const d = doc();
    const cats = [['alle', 'Alle'], ...SNACK_CATS.map((c) => [c.id, c.name])];
    const snacks = [...C.allRecipes(d).values()].filter((r) => r.types.includes('snack') && (ui.snackCat === 'alle' || r.snack.includes(ui.snackCat)));
    return `${head}${tabSeg}<div class="chips wrap">${cats.map(([id, n]) => `<button class="chip ${ui.snackCat === id ? 'on' : ''}" data-action="snack-cat" data-c="${id}">${n}</button>`).join('')}</div>
      <div class="rgrid reveal">${snacks.map((r) => recipeTile(r, `<button class="btn tiny act" data-action="plan-snack" data-id="${r.id}">Einplanen</button>`)).join('') || '<p class="empty">Keine Snacks in dieser Kategorie.</p>'}</div>`;
  }
  return `${head}${tabSeg}
  <label class="search">${ICON.search}<input id="recipe-q" type="search" placeholder="Rezept oder Zutat suchen" value="${esc(ui.recipeQuery)}" autocomplete="off"></label>
  <div class="chips wrap">${FILTERS.map(([id, n]) => `<button class="chip ${ui.recipeFilter === id ? 'on' : ''}" data-action="recipe-filter" data-f="${id}">${n}</button>`).join('')}</div>
  <section id="recipe-list">${recipeListHtml()}</section>`;
}

// ---------------------------------------------------------------- Ansicht: Einstellungen
function stepper(path, value, step, min, max, fmt = (v) => num(v)) {
  return `<div class="stepper"><button data-action="set-num" data-path="${path}" data-delta="${-step}" data-min="${min}" data-max="${max}" aria-label="weniger">${ICON.minus}</button>
    <b>${fmt(value)}</b><button data-action="set-num" data-path="${path}" data-delta="${step}" data-min="${min}" data-max="${max}" aria-label="mehr">${ICON.plus}</button></div>`;
}
const toggle = (path, on) => `<button class="switch ${on ? 'on' : ''}" data-action="toggle-setting" data-path="${path}" role="switch" aria-checked="${on}"><span></span></button>`;
const row = (label, control, hint = '') => `<div class="set-row"><div><b>${label}</b>${hint ? `<small>${hint}</small>` : ''}</div>${control}</div>`;
const setSeg = (path, cur, opts) => seg(opts.map(([v, l]) => ({ v, attrs: `data-action="set-setting" data-path="${path}" data-value="${v}"`, html: l })), cur, 'small-seg');

function syncSection() {
  const i = sync.info();
  if (!i.configured) {
    return `<p class="muted-text" style="padding-top:12px">Verbinde die App mit eurem privaten GitHub-Repo, damit ihr beide denselben Plan und dieselbe Einkaufsliste seht. Den Zugangsschlüssel erstellst du einmal auf GitHub (Anleitung im Chat).</p>
    <form data-form="sync-connect" class="form">
      <input name="owner" value="${esc(i.owner)}" placeholder="GitHub-Name" autocomplete="off" autocapitalize="off">
      <input name="repo" value="${esc(i.repo)}" placeholder="Daten-Repo" autocomplete="off" autocapitalize="off">
      <input name="token" type="password" placeholder="Zugangsschlüssel (github_pat_…)" required autocomplete="off">
      <button class="btn primary">Verbinden</button></form>`;
  }
  const last = i.lastSync ? new Date(i.lastSync).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : '–';
  return `${row(`${esc(i.owner)}/${esc(i.repo)}`, syncPill(), `Letzter Abgleich ${last} · automatisch alle 20 Sekunden`)}
    ${i.error ? `<p class="warn-text">${esc(i.error)}</p>` : ''}
    <div class="btn-row"><button class="btn primary" data-action="share-connect">Partnerin verbinden</button><button class="btn" data-action="sync-now">Jetzt abgleichen</button></div>
    <p class="muted-text">Der Verbindungslink enthält euren Zugangsschlüssel. Schick ihn nur direkt an deine Partnerin.</p>
    <button class="btn ghost tiny" data-action="sync-disconnect" style="margin:6px 0 12px">Verbindung auf diesem Gerät trennen</button>`;
}

function viewSettings() {
  const s = S(); const d = doc(); const cw = curWid();
  const person = (p) => `
    <div class="set-row"><div><b>Name</b></div><input class="txt" data-setting-text="persons.${p}.name" value="${esc(s.persons[p].name)}" maxlength="20"></div>
    ${row('Portionsgröße', stepper(`persons.${p}.factor`, s.persons[p].factor, 0.1, 0.5, 2, (v) => `${num(v)} ×`), 'Faktor für alle Mengen dieser Person')}
    ${p === 'A' ? row('Frühstück planen', toggle('persons.A.breakfast', s.persons.A.breakfast)) + row('Mittagessen planen', toggle('persons.A.lunch', s.persons.A.lunch)) : ''}
    ${p === 'B' ? row('Lunchbox Mo–Fr', toggle('persons.B.lunchbox', s.persons.B.lunchbox)) + row('Mittagessen am Wochenende', toggle('persons.B.weekendLunch', s.persons.B.weekendLunch)) : ''}
    <div class="set-row"><div><b>Kalorienziel (optional)</b><small>Nur als persönliche Notiz. Bitte ärztlich oder mit Ernährungsberatung abstimmen.</small></div>
      <input class="txt short" inputmode="numeric" data-setting-text="persons.${p}.kcal" value="${esc(s.persons[p].kcal)}" placeholder="kcal"></div>`;
  const cuisines = Object.entries(CUISINES).map(([id, c]) => `<button class="chip ${s.preferredCuisines.includes(id) ? 'on' : ''}" data-action="toggle-cuisine" data-c="${id}">${c.name}</button>`).join('');
  const excl = s.excluded.map((t) => `<span class="chip">${esc(t)}<button data-action="remove-excl" data-term="${esc(t)}" aria-label="${esc(t)} entfernen">${ICON.close}</button></span>`).join('');
  const history = Object.keys(d.weeks).filter((w) => w < cw).sort().reverse();
  const theme = lsGet('ufp:theme', 'dark');
  return `${header('Einstellungen', 'Mahlzeit!', `<button class="icon-btn" data-action="go" data-route="today" aria-label="Schließen">${ICON.close}</button>`)}
  <h2 class="section">Darstellung</h2><section class="card settings">
    <div class="set-block">${seg([['dark', 'Dunkel'], ['light', 'Hell'], ['auto', 'Automatisch']].map(([v, l]) => ({ v, attrs: `data-action="theme" data-t="${v}"`, html: l })), theme)}</div></section>
  <h2 class="section">${pname('A')}</h2><section class="card settings">${person('A')}</section>
  <h2 class="section">${pname('B')}</h2><section class="card settings">${person('B')}</section>
  <h2 class="section">Planung</h2><section class="card settings">
    ${row('Aufwendige Kochabende', stepper('cookEvenings', s.cookEvenings, 1, 0, 7, (v) => `${v} / Woche`))}
    ${row('Frühstück werktags', stepper('breakfastMaxActive', s.breakfastMaxActive, 1, 2, 15, (v) => `${v} Min.`), 'Maximale aktive Zeit, ohne Kochen')}
    ${row('Mittagessen', stepper('lunchMax', s.lunchMax, 5, 10, 30, (v) => `${v} Min.`))}
    ${row('Schnelles Abendessen', stepper('quickDinnerMax', s.quickDinnerMax, 5, 15, 45, (v) => `${v} Min.`))}
    ${row('Nur vegetarisch', toggle('vegetarianOnly', s.vegetarianOnly), 'Sonst auch Fisch & Meeresfrüchte')}
    <div class="set-block"><b>Bevorzugte Küchen</b><small>Werden etwas häufiger eingeplant.</small><div class="chips">${cuisines}</div></div>
    <p class="muted-text">Änderungen gelten für neu geplante Wochen. Für die aktuelle Woche: Wochenansicht → „Ganze Woche neu planen“.</p></section>
  <h2 class="section">Ausgeschlossen & Unverträglichkeiten</h2><section class="card settings">
    <div class="chips wrap">${excl || '<small class="muted-text">Keine</small>'}</div>
    <form data-form="add-excl" class="form inline"><input name="term" placeholder="z. B. Pilze, Koriander" required autocomplete="off"><button class="icon-btn coral" aria-label="Hinzufügen">${ICON.plus}</button></form>
    <p class="muted-text">Fleisch wird grundsätzlich nie vorgeschlagen.</p></section>
  <h2 class="section">Einkaufstage</h2><section class="card settings">
    <div class="set-block"><b>Einkauf 1</b><small>Für Mo–Mi und Vorräte</small><div style="margin-top:10px">${setSeg('trip1Offset', s.trip1Offset, [[-2, 'Samstag'], [-1, 'Sonntag']])}</div></div>
    <div class="set-block"><b>Einkauf 2</b><small>Frisches für den Rest der Woche</small><div style="margin-top:10px">${setSeg('trip2Day', s.trip2Day, [[1, 'Di'], [2, 'Mi'], [3, 'Do']])}</div></div>
    ${s.trip1Offset === -1 ? '<p class="muted-text">Sonntags haben die meisten Supermärkte geschlossen – dann eignet sich Samstag.</p>' : ''}</section>
  <h2 class="section" id="sync">Gemeinsamer Haushalt</h2><section class="card settings">${syncSection()}</section>
  <h2 class="section">Rückblick</h2><section class="card settings">
    <div class="set-block"><b>Euer Mahlzeit!-Rückblick</b><small>Im Stil eines Jahresrückblicks: Lieblingsgerichte, Küchen, Stunden am Herd.</small>
    <div class="btn-row"><button class="btn primary" data-action="wrapped" data-period="jahr">${ICON.spark} Dieses Jahr</button><button class="btn" data-action="wrapped" data-period="monat">Letzte 30 Tage</button></div>
    <button class="btn ghost tiny" data-action="wrapped" data-period="alles" data-demo="1" style="align-self:flex-start">Mit Beispieldaten ausprobieren</button></div></section>
  <h2 class="section">Historie</h2><section class="card list">
    ${history.length ? history.map((w) => `<button class="task" data-action="open-week" data-wid="${w}"><span class="task-icon">🗓</span><span class="task-text"><b>KW ${isoWeek(w)}</b><small>${C.fmtDate(w, { day: 'numeric', month: 'short' })} – ${C.fmtDate(C.addDays(w, 6), { day: 'numeric', month: 'short', year: 'numeric' })}</small></span><span class="chev">${ICON.right}</span></button>`).join('') : '<p class="empty">Frühere Wochen erscheinen hier automatisch.</p>'}</section>
  <h2 class="section">Daten</h2><section class="card settings">
    <div class="btn-row"><button class="btn" data-action="export">Sicherung exportieren</button><label class="btn">Sicherung laden<input type="file" accept="application/json,.json" data-action-change="import" hidden></label></div>
    <p class="muted-text">Version ${APP_VERSION} · ${C.allRecipes(d).size} Rezepte · ${sync.info().configured ? 'Daten auf diesem Gerät und in eurem GitHub-Repo' : 'Daten liegen auf diesem Gerät'}.</p></section>`;
}

// ---------------------------------------------------------------- Sheets
function recipeSheet({ id, key, wid, portions, back }) {
  const d = doc(); const r = C.getRecipe(d, id);
  if (!r) return '<p class="empty">Rezept nicht gefunden.</p>';
  const meal = key && wid ? C.weekMeals(d, wid).find((m) => m.key === key) : null;
  const p = portions ?? (meal?.portions || r.servings);
  ui.sheet.portions = p;
  const scale = p / r.servings;
  const fav = C.isFavorite(d, r.id); const rating = C.ratingOf(d, r.id); const blocked = C.blockReason(d, r);
  const tags = [`${r.time} Min.`, r.active !== r.time ? `aktiv ${r.active} Min.` : '', cuisineName(r), r.protein, r.diet, r.effort === 'aufwendig' ? 'aufwendig' : '', r.lunchbox?.ok ? 'lunchboxgeeignet' : ''].filter(Boolean);
  const editable = key && wid && wid >= curWid() && !back;
  return `${back ? `<button class="link-btn back" data-action="sheet-back">${ICON.left} Zurück zur Auswahl</button>` : ''}
  <div class="r-hero"><span class="blob">${r.emoji}</span>
    <button class="icon-btn fav ${fav ? 'on' : ''}" data-action="fav" data-id="${r.id}" aria-label="Favorit">${ICON.heart}</button></div>
  <h2 class="sheet-title">${esc(r.name)}${C.isNew(r, today()) ? '<span class="badge-new">Neu</span>' : ''}</h2>
  ${meal ? `<p class="muted-text center">${mealLabel(meal)} · ${esc(C.fmtDayLong(meal.date))}</p>` : ''}
  ${blocked ? `<p class="warn-text center">Wird nicht automatisch eingeplant: ${esc(blocked)}</p>` : ''}
  <div class="chips wrap center">${tags.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>
  <div class="stars" role="group" aria-label="Bewertung">${[1, 2, 3, 4, 5].map((v) => `<button class="${v <= rating ? 'on' : ''}" data-action="rate" data-id="${r.id}" data-v="${v}" aria-label="${v} Sterne">★</button>`).join('')}</div>
  <div class="btn-grid" style="margin-top:8px">
    <button class="btn primary" data-action="cook" data-id="${r.id}" data-p="${p}">${ICON.pan} Kochmodus</button>
    ${editable ? `<button class="btn" data-action="swap" data-key="${key}" data-wid="${wid}">${ICON.swap} Anderes Gericht</button>` : `<button class="btn" data-action="add-to-day" data-id="${r.id}">${ICON.cal} Einplanen</button>`}
  </div>
  <div class="sheet-sec"><div class="sec-head"><h3>Zutaten</h3>
    <div class="stepper small"><button data-action="portions" data-d="-0.5" aria-label="weniger">${ICON.minus}</button><b>${num(p)} ${p === 1 ? 'Portion' : 'Portionen'}</b><button data-action="portions" data-d="0.5" aria-label="mehr">${ICON.plus}</button></div></div>
    <ul class="ing">${r.ing.map(([iid, amt]) => { const ing = C.ingredient(d, iid); return `<li><span>${esc(ing.name)}</span><b>${C.fmtQty(amt * scale, ing.unit)}</b></li>`; }).join('')}</ul>
    <small class="muted-text">Salz und Pfeffer nach Geschmack.</small></div>
  <div class="sheet-sec"><h3>Zubereitung</h3><ol class="steps">${r.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>
  ${r.prep || r.ahead ? `<div class="sheet-sec note"><h3>Vorbereitung</h3><p>${esc([r.ahead, r.prep].filter(Boolean).join(' · '))}</p></div>` : ''}
  <div class="sheet-sec note"><h3>Lunchbox</h3><p>${r.lunchbox?.ok ? esc(r.lunchbox.note || 'Geeignet.') : 'Nicht als Lunchbox geeignet.'}</p></div>
  ${/^https:\/\//.test(r.source || '') ? `<p class="muted-text center" style="margin-top:14px">${ICON.link} Quelle: <a href="${esc(r.source)}" target="_blank" rel="noopener" style="color:var(--coral-text)">${esc(new URL(r.source).hostname.replace(/^www\./, ''))}</a></p>` : ''}
  <div class="btn-grid">
    <button class="btn" data-action="share-recipe" data-id="${r.id}" data-p="${p}">${ICON.share} Teilen</button>
    ${editable ? `<button class="btn" data-action="add-to-day" data-id="${r.id}">${ICON.cal} Einplanen</button>` : ''}
    <button class="btn" data-action="edit-recipe" data-id="${r.id}">${ICON.edit} Bearbeiten</button>
    ${editable ? `<button class="btn" data-action="remove-meal" data-key="${key}" data-wid="${wid}">${ICON.trash} Aus Plan</button>` : ''}
    ${d.customRecipes[r.id] && !C.isBuiltIn(r.id) ? `<button class="btn danger" data-action="delete-recipe" data-id="${r.id}">${ICON.trash} Löschen</button>` : ''}
  </div>`;
}

function swapSheet(st) {
  const d = doc();
  const meal = C.weekMeals(d, st.wid).find((m) => m.key === st.key);
  if (!st.cands) st.cands = C.swapCandidates(d, st.wid, st.key, 15, String(Date.now()));
  const lo = C.leftoverOption(d, st.wid, st.key);
  const showLeftover = lo && meal?.kind !== 'leftover';
  if (!st.cands.length) return '<h2 class="sheet-title">Keine Alternative</h2><p class="muted-text center">Für diese Mahlzeit gibt es gerade keine passende Alternative. Prüfe die ausgeschlossenen Zutaten.</p>';
  const r = C.getRecipe(d, st.cands[st.idx % st.cands.length]);
  const info = meal?.dependents?.length ? '<p class="info">🥡 Die Lunchbox am Folgetag bleibt verknüpft und bekommt das neue Gericht.</p>' : meal?.kind === 'leftover' ? '<p class="info">Statt Resten wird ein eigenes Lunchbox-Gericht am Vorabend vorbereitet.</p>' : '';
  const mainIng = r.ing.slice(0, 6).map(([id]) => C.ingredient(d, id).name).join(', ');
  return `<p class="eyebrow">${meal ? mealLabel(meal) : ''} · ${esc(C.fmtDayLong(C.keyDate(st.key)))}</p>
  <h2 class="sheet-title">Anderes Gericht</h2>
  ${meal?.recipe ? `<p class="muted-text center">Bisher: ${esc(meal.kind === 'leftover' ? `Reste: ${meal.recipe.name}` : meal.recipe.name)}</p>` : ''}
  <p class="swipe-hint">← Wischen für die nächste Idee · nach rechts zum Übernehmen →</p>
  <article class="cand ${st.anim ? 'in' : ''}" data-swipe="1" data-id="${r.id}"><span class="stamp yes">Nehmen</span><span class="stamp no">Weiter</span><span class="blob">${r.emoji}</span>
    <h3>${esc(r.name)}${C.isNew(r, today()) ? '<span class="badge-new">Neu</span>' : ''}</h3>
    <div class="chips wrap center"><span class="chip">${r.time} Min.</span><span class="chip">${esc(cuisineName(r))}</span>${r.effort === 'aufwendig' ? '<span class="chip hot">aufwendig</span>' : ''}${r.lunchbox?.ok ? '<span class="chip">Lunchbox</span>' : ''}</div>
    <p class="muted-text">${esc(mainIng)}</p>
    <button class="link-btn" data-action="peek-recipe" data-id="${r.id}">Rezept ansehen</button></article>
  ${info}
  <div class="btn-col">
    <button class="btn primary big" data-action="accept-swap" data-id="${r.id}">Übernehmen</button>
    <button class="btn big" data-action="next-cand">${ICON.swap} Weitere Alternative <small>${(st.idx % st.cands.length) + 1}/${st.cands.length}</small></button>
    ${showLeftover ? `<button class="btn ghost" data-action="use-leftover" data-link="${lo.link}">🥡 Reste vom Vorabend nutzen (${esc(lo.recipe.name)})</button>` : ''}
  </div>`;
}

function dayPicker(dates, cur, action) {
  return `<div class="day-pills compact">${dates.map((date, i) => `<button class="day-pill ${date === cur ? 'sel' : ''}" data-action="${action}" data-date="${date}" ${date < today() ? 'disabled' : ''}><span>${C.DAY_SHORT[i]}</span><b>${Number(date.slice(8))}</b></button>`).join('')}</div>`;
}
function weekSeg(wid, action) {
  const cw = curWid();
  return seg([{ v: cw, attrs: `data-action="${action}" data-wid="${cw}"`, html: 'Diese Woche' }, { v: C.addDays(cw, 7), attrs: `data-action="${action}" data-wid="${C.addDays(cw, 7)}"`, html: 'Nächste Woche' }], wid);
}
function addToDaySheet(st) {
  const d = doc(); const r = C.getRecipe(d, st.id); const cw = curWid();
  const wid = d.weeks[st.wid] ? st.wid : cw;
  const dates = C.weekDates(wid);
  if (!st.date || !dates.includes(st.date)) st.date = dates.find((x) => x >= today()) || dates[0];
  const TYPE = { breakfast: 'fruehstueck', lunch: 'mittag', lunchbox: 'lunchbox', dinner: 'abend' };
  const slots = C.slotsFor(d, st.date).filter((sl) => r.types.includes(TYPE[sl]) && (sl !== 'lunchbox' || r.lunchbox?.ok));
  if (!slots.includes(st.slot)) st.slot = slots[0];
  return `<h2 class="sheet-title">„${esc(r.name)}“ einplanen</h2>${weekSeg(wid, 'atd-week')}${dayPicker(dates, st.date, 'atd-day')}
  ${slots.length ? `<div class="chips wrap center">${slots.map((sl) => `<button class="chip ${sl === st.slot ? 'on' : ''}" data-action="atd-slot" data-slot="${sl}">${C.SLOT_LABEL[sl]}</button>`).join('')}</div>
  <button class="btn primary big wide" data-action="atd-save">Einplanen</button>` : '<p class="muted-text center">Dieses Rezept passt an diesem Tag zu keiner Mahlzeit.</p>'}`;
}
function planSnackSheet(st) {
  const d = doc(); const r = C.getRecipe(d, st.id); const cw = curWid();
  const wid = d.weeks[st.wid] ? st.wid : cw;
  const dates = C.weekDates(wid);
  if (!st.date || !dates.includes(st.date)) st.date = dates.find((x) => x >= today()) || dates[0];
  st.person ||= 'A';
  return `<div class="r-hero" style="height:120px;margin-top:20px"><span class="blob" style="width:100px;height:100px;font-size:54px">${r.emoji}</span></div>
  <h2 class="sheet-title">${esc(r.name)}</h2>
  <p class="muted-text center">${r.ing.map(([id, a]) => { const i = C.ingredient(d, id); return `${C.fmtQty(a, i.unit)} ${esc(i.name)}`; }).join(' · ')}</p>
  ${seg([{ v: 'A', attrs: 'data-action="snack-person" data-p="A"', html: pname('A') }, { v: 'B', attrs: 'data-action="snack-person" data-p="B"', html: pname('B') }], st.person)}
  ${weekSeg(wid, 'snack-week')}${dayPicker(dates, st.date, 'snack-day')}
  <button class="btn primary big wide" data-action="snack-save">Snack einplanen</button>
  <p class="muted-text center">Die Zutaten landen automatisch auf der passenden Einkaufsliste.</p>`;
}
function shareSheet({ title, text, link }) {
  return `<h2 class="sheet-title">${esc(title)}</h2><pre class="share-preview">${esc(text)}</pre>
  <div class="btn-col">${navigator.share ? `<button class="btn primary big" data-action="do-share" data-kind="native">${ICON.share} Teilen …</button>` : ''}
    <button class="btn big" data-action="do-share" data-kind="whatsapp">WhatsApp</button>
    <button class="btn big" data-action="do-share" data-kind="copy">Text kopieren</button>
    ${link ? '<button class="btn big" data-action="do-share" data-kind="link">Link kopieren</button>' : ''}</div>
  ${link ? '<p class="muted-text center">Der Link öffnet die App und bietet an, den Inhalt zu übernehmen.</p>' : ''}`;
}
function confirmSheet({ title, text, okLabel, danger }) {
  return `<h2 class="sheet-title">${esc(title)}</h2><p class="muted-text center">${esc(text)}</p>
  <div class="btn-col"><button class="btn ${danger ? 'danger' : 'primary'} big" data-action="confirm-ok">${esc(okLabel)}</button><button class="btn big" data-action="close-sheet">Abbrechen</button></div>`;
}
function sharedSheet({ payload }) {
  if (payload.type === 'connect') {
    return `<p class="eyebrow">Gemeinsamer Haushalt</p><h2 class="sheet-title">Mit eurer Mahlzeit!-App verbinden?</h2>
    <p class="muted-text center">Dieses Gerät übernimmt den gemeinsamen Wochenplan und die Einkaufslisten aus ${esc(payload.o)}/${esc(payload.r)}. Änderungen gleichen sich danach automatisch ab.</p>
    <div class="btn-col"><button class="btn primary big" data-action="accept-connect">Verbinden</button><button class="btn big" data-action="close-sheet">Abbrechen</button></div>`;
  }
  if (payload.type === 'recipe') {
    const r = C.normalizeRecipe(payload.recipe);
    return `<p class="eyebrow">Geteiltes Rezept</p><h2 class="sheet-title">${r.emoji} ${esc(r.name)}</h2><p class="muted-text center">${r.time} Min. · ${r.ing.length} Zutaten · ${r.steps.length} Schritte</p>
    <div class="btn-col"><button class="btn primary big" data-action="import-shared">In meine Rezepte übernehmen</button><button class="btn big" data-action="close-sheet">Nicht übernehmen</button></div>`;
  }
  const n = Object.keys(payload.a || {}).length;
  return `<p class="eyebrow">Geteilter Wochenplan</p><h2 class="sheet-title">KW ${isoWeek(payload.wid)}</h2>
  <p class="muted-text center">${n} Mahlzeiten ab ${esc(C.fmtDayLong(payload.wid))}. Beim Übernehmen werden diese Mahlzeiten in deinem Plan ersetzt; Einkaufslisten rechnen sich automatisch neu.</p>
  <div class="btn-col"><button class="btn primary big" data-action="import-shared">Plan übernehmen</button><button class="btn big" data-action="close-sheet">Nicht übernehmen</button></div>`;
}
const UNITS = ['g', 'ml', 'Stk', 'Scheibe', 'Bund', 'EL', 'TL'];
function ingRow(name = '', amt = '', unit = 'g') {
  return `<div class="ing-row"><input class="ing-name" name="ing_name" list="ing-list" placeholder="Zutat" value="${esc(name)}" autocomplete="off">
    <input class="ing-amt" name="ing_amt" inputmode="decimal" placeholder="Menge" value="${esc(amt)}">
    <select name="ing_unit">${UNITS.map((u) => `<option ${u === unit ? 'selected' : ''}>${u}</option>`).join('')}</select>
    <button type="button" class="icon-btn small ghost" data-action="del-ing-row" aria-label="Zutat entfernen">${ICON.close}</button></div>`;
}
function editSheet({ id, draft }) {
  const d = doc();
  const r = id ? C.getRecipe(d, id) : C.normalizeRecipe(draft ? { ...draft, ing: [] } : { name: '', emoji: '🍽️', types: ['abend'], servings: 2, time: 20, ing: [], steps: [] });
  const types = [['fruehstueck', 'Frühstück'], ['mittag', 'Mittag'], ['abend', 'Abendessen'], ['lunchbox', 'Lunchbox'], ['snack', 'Snack']];
  const rows = draft ? draft.rows.map((x) => ingRow(x.name, x.amount, x.unit)).join('') + ingRow()
    : r.ing.length ? r.ing.map(([iid, a]) => { const i = C.ingredient(d, iid); return ingRow(i.name, a, i.unit); }).join('') : ingRow() + ingRow() + ingRow();
  const newCount = draft ? draft.rows.filter((x) => !x.id).length : 0;
  return `<h2 class="sheet-title">${id ? 'Rezept bearbeiten' : draft ? 'Import prüfen' : 'Eigenes Rezept'}</h2>
  ${draft ? `<p class="info">Bitte kurz prüfen: ${draft.rows.length} Zutaten erkannt${newCount ? `, davon ${newCount} neu für den Katalog` : ''}, ${draft.steps.length} Schritte. Mahlzeit-Typ und Lunchbox-Eignung festlegen, dann speichern.</p>` : ''}
  <form data-form="save-recipe" data-id="${id || ''}" class="form edit"><input type="hidden" name="source" value="${esc(r.source || draft?.source || '')}">
    <div class="two"><input name="emoji" value="${esc(r.emoji)}" maxlength="4" class="emoji-in" aria-label="Symbol"><input name="name" value="${esc(r.name)}" placeholder="Rezeptname" required></div>
    <div class="chips wrap">${types.map(([v, l]) => `<label class="chip check-chip"><input type="checkbox" name="types" value="${v}" ${r.types.includes(v) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
    <div class="grid3"><label>Portionen<input name="servings" inputmode="decimal" value="${r.servings}"></label><label>Zeit gesamt<input name="time" inputmode="numeric" value="${r.time}"></label><label>davon aktiv<input name="active" inputmode="numeric" value="${r.active}"></label></div>
    <div class="grid2">
      <label>Küche<select name="cuisine">${Object.entries(CUISINES).map(([k, c]) => `<option value="${k}" ${k === r.cuisine ? 'selected' : ''}>${c.name}</option>`).join('')}</select></label>
      <label>Aufwand<select name="effort"><option value="schnell" ${r.effort === 'schnell' ? 'selected' : ''}>schnell</option><option value="aufwendig" ${r.effort === 'aufwendig' ? 'selected' : ''}>aufwendig</option></select></label>
      <label>Ernährung<select name="diet"><option value="vegetarisch" ${r.diet === 'vegetarisch' ? 'selected' : ''}>vegetarisch</option><option value="pescetarisch" ${r.diet === 'pescetarisch' ? 'selected' : ''}>mit Fisch/Seafood</option></select></label>
      <label>Kochen<select name="cook"><option value="1" ${r.cook ? 'selected' : ''}>wird gekocht</option><option value="0" ${!r.cook ? 'selected' : ''}>ohne Kochen</option></select></label></div>
    <h3>Zutaten</h3><div class="ing-rows">${rows}</div>
    <button type="button" class="btn tiny" data-action="add-ing-row">${ICON.plus} Zutat</button>
    <datalist id="ing-list">${C.allIngredients(d).map((i) => `<option value="${esc(i.name)}">`).join('')}</datalist>
    <h3>Zubereitung</h3><textarea name="steps" rows="6" placeholder="Ein Schritt pro Zeile">${esc(r.steps.join('\n'))}</textarea>
    <label class="row-label"><input type="checkbox" name="lb_ok" ${r.lunchbox?.ok ? 'checked' : ''}> Als Lunchbox geeignet</label>
    <input name="lb_note" value="${esc(r.lunchbox?.note || '')}" placeholder="Hinweis zur Lunchbox (optional)">
    <input name="prep" value="${esc(r.prep || '')}" placeholder="Hinweis zur Vorbereitung (optional)">
    <button class="btn primary big wide">Speichern</button></form>`;
}
function addRecipeSheet() {
  return `<h2 class="sheet-title">Rezept hinzufügen</h2>
  <div class="btn-col"><button class="btn primary big" data-action="open-import">${ICON.link} Aus dem Internet importieren</button>
  <button class="btn big" data-action="edit-recipe">${ICON.edit} Selbst eingeben</button></div>`;
}
function importSheet(st) {
  const queue = Object.entries(doc().importQueue || {}).filter(([, q]) => !q.deleted && ![...C.allRecipes(doc()).values()].some((r) => r.source === q.url));
  const help = st.error === 'blocked' ? `<div class="info"><b>Diese Seite lässt sich nicht direkt einlesen.</b> Websites dürfen anderen Seiten das Mitlesen verbieten (CORS) – Chefkoch und die meisten großen Portale tun das.<br><br>
    <b>Weg 1 – sofort:</b> Rezept in Safari öffnen → links in der Adressleiste auf das Seitensymbol → <i>Reader einblenden</i> → Text markieren, kopieren und hier einfügen.<br><br>
    <b>Weg 2 – automatisch:</b> Claude holt das Rezept beim nächsten wöchentlichen Push ab.</div>
    <button class="btn big wide" data-action="queue-import">🗓 Beim nächsten Push importieren</button>` : st.error ? `<p class="warn-text center">${esc(st.error)}</p>` : '';
  return `<h2 class="sheet-title">Rezept importieren</h2>
  <p class="muted-text center">Link einfügen – oder den Rezepttext direkt (Zutaten und Zubereitung).</p>
  <textarea id="import-input" class="import-input" rows="6" placeholder="https://… oder kopierter Rezepttext">${esc(st.input || '')}</textarea>
  <button class="btn primary big wide" data-action="import-run" ${st.busy ? 'disabled' : ''}>${st.busy ? 'Lese ein …' : 'Einlesen'}</button>
  ${help}
  ${queue.length ? `<h3 style="margin-top:22px;font:650 17px var(--display)">Wartet auf Claude (${queue.length})</h3><div class="card list">${queue.map(([qid, q]) => `<div class="task"><span class="task-icon">⏳</span><span class="task-text"><b>${esc(new URL(q.url).hostname.replace(/^www\./, ''))}</b><small>${esc(q.url.slice(0, 60))}</small></span><button class="icon-btn small" data-action="unqueue-import" data-id="${qid}" aria-label="Entfernen">${ICON.close}</button></div>`).join('')}</div>` : ''}`;
}
const SHEETS = { addRecipe: addRecipeSheet, import: importSheet, recipe: recipeSheet, swap: swapSheet, addToDay: addToDaySheet, planSnack: planSnackSheet, share: shareSheet, confirm: confirmSheet, shared: sharedSheet, edit: editSheet };

// ---------------------------------------------------------------- Kochmodus (ein Schritt pro Bildschirm, Timer, Display bleibt an)
let wakeLock = null; let audioCtx = null;
async function keepAwake() {
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { wakeLock = null; }
}
function stepIngredients(r, text, scale) {
  const t = text.toLowerCase(); const d = doc();
  return r.ing.filter(([id]) => {
    const key = C.ingredient(d, id).name.toLowerCase().split(/[\s(,]/)[0].replace(/-$/, '');
    return key.length >= 4 && t.includes(key.slice(0, Math.max(4, key.length - 2)));
  }).map(([id, amt]) => { const i = C.ingredient(d, id); return `<span class="chip">${C.fmtQty(amt * scale, i.unit)} ${esc(i.name)}</span>`; }).join('');
}
function stepMinutes(text) {
  const m = text.match(/(\d+)(?:\s*[–-]\s*(\d+))?\s*Min/);
  return m ? Number(m[2] || m[1]) : 0;
}
function fmtClock(sec) { return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`; }
function timerLeft(t) { return t ? Math.max(0, Math.round((t.running ? t.end - Date.now() : t.left) / 1000)) : null; }
function renderCook() {
  let root = $('#cook-root');
  if (!ui.cook) { root?.remove(); return; }
  const keepScroll = root?.querySelector('.cook-body')?.scrollTop ?? 0;
  if (!root) { root = document.createElement('div'); root.id = 'cook-root'; document.body.appendChild(root); }
  const st = ui.cook; const d = doc(); const r = C.getRecipe(d, st.id);
  const scale = st.portions / r.servings;
  const current = r.steps.findIndex((_, i) => !st.done[i]);
  const doneCount = Object.values(st.done).filter(Boolean).length;
  const steps = r.steps.map((text, i) => {
    const mins = stepMinutes(text); const t = st.timers[i]; const left = timerLeft(t);
    const timer = mins ? `<div class="timer ${t?.running ? 'running' : ''} ${t && left === 0 ? 'ringing' : ''}">${ICON.timer}<b id="cook-time-${i}">${fmtClock(left ?? mins * 60)}</b>
      ${t && left === 0 ? `<button class="btn tiny" data-action="timer-reset" data-i="${i}">Fertig</button>` : `<button class="icon-btn coral" data-action="timer-toggle" data-i="${i}" aria-label="${t?.running ? 'Timer pausieren' : 'Timer starten'}">${t?.running ? ICON.pause : ICON.play}</button>`}</div>` : '';
    return `<li class="cstep ${st.done[i] ? 'done' : ''} ${i === current ? 'current' : ''}" id="cstep-${i}">
      <button class="cstep-no" data-action="cook-done" data-i="${i}" aria-label="Schritt ${i + 1} erledigt">${st.done[i] ? ICON.check : i + 1}</button>
      <div class="cstep-body"><p>${esc(text)}</p><div class="cook-ings">${stepIngredients(r, text, scale)}</div>${timer}</div></li>`;
  }).join('');
  root.innerHTML = `<div class="cook" role="dialog" aria-label="Kochmodus">
    <div class="cook-top"><span class="cook-emoji">${r.emoji}</span><div class="cook-title"><b>${esc(r.name)}</b><small>${num(st.portions)} ${st.portions === 1 ? 'Portion' : 'Portionen'} · ${doneCount} von ${r.steps.length} Schritten erledigt</small></div>
      <button class="icon-btn small" data-action="cook-close" aria-label="Kochmodus beenden">${ICON.close}</button></div>
    <div class="cook-progress"><span style="width:${Math.round((doneCount / r.steps.length) * 100)}%"></span></div>
    <div class="cook-body">
      <details class="cook-zutaten"><summary>Alle Zutaten (${r.ing.length})</summary><ul class="ing">${r.ing.map(([iid, amt]) => { const ing = C.ingredient(d, iid); return `<li><span>${esc(ing.name)}</span><b>${C.fmtQty(amt * scale, ing.unit)}</b></li>`; }).join('')}</ul></details>
      <ol class="csteps">${steps}</ol>
      ${current === -1 ? '<div class="cook-end">Guten Appetit! 🎉</div>' : ''}
      <p class="cook-wake">${wakeLock ? 'Display bleibt an, solange der Kochmodus offen ist. ' : ''}Tippe auf die Nummer, wenn ein Schritt erledigt ist.</p>
    </div></div>`;
  root.querySelector('.cook-body').scrollTop = keepScroll;
}
function beep() {
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    for (let i = 0; i < 3; i++) {
      const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination);
      const t0 = audioCtx.currentTime + i * 0.4; g.gain.setValueAtTime(0.25, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.3);
      o.start(t0); o.stop(t0 + 0.32);
    }
  } catch { /* kein Ton möglich */ }
}
function tickTimer() {
  if (!ui.cook) return;
  let rerender = false;
  for (const [i, t] of Object.entries(ui.cook.timers)) {
    if (!t.running) continue;
    const left = timerLeft(t);
    const el = $(`#cook-time-${i}`); if (el) el.textContent = fmtClock(left);
    if (left === 0) { t.running = false; t.left = 0; rerender = true; beep(); navigator.vibrate?.([300, 150, 300]); }
  }
  if (rerender) renderCook();
}

// ---------------------------------------------------------------- Rückblick (Story-Slides wie bei „Wrapped“)
const SLIDE_MS = 7000;
function fmtKg(g) { return g >= 1000 ? `${num(g / 1000, 1)} kg` : `${Math.round(g)} g`; }
function buildSlides(s, label, demo) {
  const sl = [];
  const kicker = demo ? 'Mit Beispieldaten' : esc(label);
  sl.push({ bg: 'coral', html: `<p class="w-kicker">${kicker}</p><h1 class="w-huge">Euer<br>Rückblick</h1><p class="w-sub">Was bei euch auf den Tisch kam – in Zahlen, Lieblingen und ein bisschen Übertreibung.</p><div class="w-logo"><img src="logo-tile.png" alt=""></div>` });
  if (!s.meals) {
    sl.push({ bg: 'charcoal', html: '<h2 class="w-big">Noch zu wenig gegessen 😉</h2><p class="w-sub">Nach ein paar Wochen mit Mahlzeit! steht hier euer Rückblick. In den Einstellungen könnt ihr ihn mit Beispieldaten ausprobieren.</p>' });
    return sl;
  }
  const share = Math.round((s.distinctRecipes / s.totalRecipes) * 100);
  sl.push({ bg: 'teal', html: `<p class="w-kicker">Zusammen habt ihr</p><div class="w-num" data-count="${s.meals}">0</div><h2 class="w-big">Mahlzeiten gegessen</h2><p class="w-sub">Aus ${s.distinctRecipes} verschiedenen Rezepten – das sind ${share} % eurer Bibliothek.</p>` });
  sl.push({ bg: 'charcoal', html: `<p class="w-kicker">Am Herd</p><div class="w-num coral" data-count="${Math.round(s.minutes / 60)}">0</div><h2 class="w-big">Stunden gekocht</h2><p class="w-sub">${s.elaborate} große Kochabende.${s.busiestDay ? ` Euer Küchentag ist der <b>${s.busiestDay}</b>.` : ''}</p>` });
  if (s.topDinners.length) {
    const [top, ...rest] = s.topDinners;
    sl.push({ bg: 'mustard', html: `<p class="w-kicker">Euer Lieblingsgericht</p><div class="w-dish">${top.recipe.emoji}</div><h2 class="w-big">${esc(top.recipe.name)}</h2><p class="w-sub">${top.n}× gegessen.</p>
      ${rest.length ? `<ol class="w-rank" start="2">${rest.map((x) => `<li><span>${x.recipe.emoji}</span><b>${esc(x.recipe.name)}</b><em>${x.n}×</em></li>`).join('')}</ol>` : ''}` });
  }
  if (s.cuisines.length) {
    sl.push({ bg: 'lilac', html: `<p class="w-kicker">Eure Küchen</p><h2 class="w-big">${esc(s.cuisines[0].name)} vorn</h2>
      <div class="w-bars">${s.cuisines.slice(0, 6).map((c, i) => `<div class="w-bar" style="--w:${Math.max(8, Math.round((c.n / s.cuisines[0].n) * 100))}%;--d:${i * 0.12}s"><span>${esc(c.name)}</span><b>${c.pct} %</b></div>`).join('')}</div>` });
  }
  sl.push({ bg: 'lime', html: `<p class="w-kicker">Reste-Retter</p><div class="w-num" data-count="${s.leftovers}">0</div><h2 class="w-big">Lunchboxen aus Resten</h2><p class="w-sub">Jede davon ist eine Portion, die nicht im Müll gelandet ist – und ein Mittagessen ohne Extra-Kochen.</p>` });
  if (s.topIng[0]) {
    const t = s.topIng[0];
    sl.push({ bg: 'coral', html: `<p class="w-kicker">Zutat des Zeitraums</p><h2 class="w-huge small">${esc(t.ing.name.replace(/\s*\(.*\)/, ''))}</h2><p class="w-sub">Ganze <b>${fmtKg(t.amount)}</b> davon habt ihr verkocht.</p>
      <p class="w-sub dim">Dahinter: ${s.topIng.slice(1).map((x) => `${esc(x.ing.name.replace(/\s*\(.*\)/, ''))} (${fmtKg(x.amount)})`).join(' und ')}</p>` });
  }
  if (s.bestRated) sl.push({ bg: 'teal', html: `<p class="w-kicker">Bestbewertet</p><div class="w-dish">${s.bestRated.recipe.emoji}</div><h2 class="w-big">${esc(s.bestRated.recipe.name)}</h2><p class="w-stars">${'★'.repeat(s.bestRated.rating)}${'☆'.repeat(5 - s.bestRated.rating)}</p>` });
  sl.push({ bg: 'charcoal', glow: true, html: `<p class="w-kicker">Euer Küchen-Typ</p><p class="w-sub">Ihr seid die</p><h1 class="w-huge coral">${esc(s.persona)}</h1><p class="w-sub">${esc(s.personaLine)}</p>` });
  sl.push({ bg: 'coral', final: true, html: `<h2 class="w-big">Danke fürs Mitkochen.</h2><p class="w-sub">${s.meals} Mahlzeiten · ${s.distinctRecipes} Rezepte · ${s.leftovers} Lunchboxen aus Resten</p>
    <div class="btn-col"><button class="btn dark big" data-action="wrap-share">Rückblick teilen</button><button class="btn big w-ghost" data-action="wrap-again">Nochmal ansehen</button></div>` });
  return sl;
}
function openWrapped(period, demo) {
  const t = today(); const p = W.periodFor(period, t);
  const source = demo ? W.demoDoc(doc(), t) : doc();
  const stats = W.wrappedStats(source, demo ? W.periodFor('alles', t) : p);
  if (!demo && period === 'jahr') lsSet(`ufp:wrap-seen-${t.slice(0, 4)}`, '1');
  ui.wrap = { i: 0, demo, label: p.label, stats, slides: buildSlides(stats, p.label, demo) };
  closeSheet(); renderWrap();
}
function closeWrapped() { ui.wrap = null; renderWrap(); render(); }
let wrapTimer = null; let wrapStart = 0; let wrapPaused = 0;
function renderWrap() {
  let root = $('#wrap-root');
  clearTimeout(wrapTimer);
  if (!ui.wrap) { root?.remove(); return; }
  if (!root) { root = document.createElement('div'); root.id = 'wrap-root'; document.body.appendChild(root); }
  const w = ui.wrap; const sl = w.slides[w.i];
  root.innerHTML = `<div class="wrapped w-${sl.bg} ${sl.glow ? 'glow' : ''}" data-wrap-tap="1">
    <div class="w-progress">${w.slides.map((_, i) => `<i class="${i < w.i ? 'full' : i === w.i ? 'on' : ''}"><span style="animation-duration:${SLIDE_MS}ms"></span></i>`).join('')}</div>
    <button class="w-close" data-action="wrap-close" aria-label="Rückblick schließen">${ICON.close}</button>
    <div class="w-shape a"></div><div class="w-shape b"></div>
    <div class="w-content">${sl.html}</div></div>`;
  // Zahlen hochzählen
  root.querySelectorAll('[data-count]').forEach((el) => {
    const target = Number(el.dataset.count); const t0 = performance.now(); const dur = reduced() ? 1 : 1300;
    const step = (now) => { const k = Math.min(1, (now - t0) / dur); el.textContent = Math.round(target * (1 - (1 - k) ** 3)).toLocaleString('de-DE'); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
  if (!sl.final) { wrapStart = Date.now(); wrapTimer = setTimeout(() => wrapNext(1), SLIDE_MS); }
}
function wrapNext(dir) {
  const w = ui.wrap; if (!w) return;
  const n = w.i + dir;
  if (n < 0) return;
  if (n >= w.slides.length) return;
  w.i = n; renderWrap();
}
// Tippen: links zurück, rechts weiter · gedrückt halten: pausieren
document.addEventListener('pointerdown', (e) => {
  const wrap = e.target.closest?.('[data-wrap-tap]');
  if (!wrap || e.target.closest('button')) return;
  wrapPaused = Date.now(); clearTimeout(wrapTimer); wrap.classList.add('paused');
});
document.addEventListener('pointerup', (e) => {
  const wrap = e.target.closest?.('[data-wrap-tap]');
  if (!wrap || !wrapPaused || e.target.closest('button')) { wrapPaused = 0; return; }
  const held = Date.now() - wrapPaused; const elapsed = wrapPaused - wrapStart; wrapPaused = 0; wrap.classList.remove('paused');
  if (held > 350) { wrapStart = Date.now() - elapsed; wrapTimer = setTimeout(() => wrapNext(1), Math.max(800, SLIDE_MS - elapsed)); return; }
  wrapNext(e.clientX < window.innerWidth / 3 ? -1 : 1);
});

// ---------------------------------------------------------------- Swipe beim Austausch (Karte ziehen wie bei Dating-Apps)
let drag = null;
document.addEventListener('pointerdown', (e) => {
  const card = e.target.closest?.('[data-swipe]');
  if (!card || e.target.closest('button')) return;
  drag = { el: card, x: e.clientX, y: e.clientY, dx: 0, active: false };
});
document.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x; const dy = e.clientY - drag.y;
  if (!drag.active) {
    if (Math.abs(dx) < 8 || Math.abs(dy) > Math.abs(dx)) { if (Math.abs(dy) > 12) drag = null; return; }
    drag.active = true; drag.el.style.transition = 'none';
  }
  drag.dx = dx;
  drag.el.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
  drag.el.style.setProperty('--yes', Math.max(0, Math.min(1, dx / 100)));
  drag.el.style.setProperty('--no', Math.max(0, Math.min(1, -dx / 100)));
});
function endDrag() {
  if (!drag) return;
  const { el, dx, active } = drag; drag = null;
  if (!active) return;
  el.style.transition = 'transform .35s cubic-bezier(.2,.8,.2,1)';
  if (Math.abs(dx) > 100) {
    el.style.transform = `translateX(${dx > 0 ? 140 : -140}%) rotate(${dx > 0 ? 18 : -18}deg)`;
    setTimeout(() => (dx > 0 ? ACTIONS['accept-swap']({ id: el.dataset.id }) : ACTIONS['next-cand']()), 220);
  } else { el.style.transform = ''; el.style.setProperty('--yes', 0); el.style.setProperty('--no', 0); }
}
document.addEventListener('pointerup', endDrag);
document.addEventListener('pointercancel', endDrag);

// ---------------------------------------------------------------- Rendern
const VIEWS = { today: viewToday, week: viewWeek, shop: viewShop, recipes: viewRecipes, settings: viewSettings };
function isEditing() {
  const a = document.activeElement;
  return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT') && a.type !== 'file';
}
function render({ force = false } = {}) {
  if (!force && isEditing()) { ui.pendingRender = true; return; }
  ui.pendingRender = false;
  const view = $('#view'); const y = window.scrollY;
  view.innerHTML = VIEWS[ui.route]();
  window.scrollTo(0, y);
  const tb = $('#tabbar'); const idx = TABS.indexOf(ui.route);
  tb.style.setProperty('--tab', Math.max(0, idx)); tb.classList.toggle('none', idx < 0);
  document.querySelectorAll('#tabbar [data-route]').forEach((b) => b.classList.toggle('on', b.dataset.route === ui.route));
  renderSheet();
  if (ui.flashKey) setTimeout(() => { ui.flashKey = null; }, 1300);
}
function renderSheet({ animate = false, instant = false } = {}) {
  const root = $('#sheet-root');
  if (!ui.sheet) {
    if (root.firstChild) { root.classList.remove('open'); setTimeout(() => { if (!ui.sheet) root.innerHTML = ''; }, 350); }
    document.body.classList.remove('sheet-open');
    return;
  }
  if (ui.sheet.type === 'edit' && root.querySelector('form[data-form="save-recipe"]') && !animate) return; // Formular nicht überschreiben
  const html = SHEETS[ui.sheet.type](ui.sheet);
  ui.sheet.anim = false;
  if (animate || !root.querySelector('.sheet')) {
    root.innerHTML = `<div class="sheet-backdrop" data-action="close-sheet"></div><div class="sheet" role="dialog" aria-modal="true"><div class="grabber"></div><button class="icon-btn sheet-close" data-action="close-sheet" aria-label="Schließen">${ICON.close}</button><div class="sheet-body">${html}</div></div>`;
    if (instant) {
      const sh = root.querySelector('.sheet'); const bd = root.querySelector('.sheet-backdrop');
      sh.style.transition = 'none'; bd.style.transition = 'none'; root.classList.add('open');
      requestAnimationFrame(() => requestAnimationFrame(() => { sh.style.transition = ''; bd.style.transition = ''; }));
    } else requestAnimationFrame(() => root.classList.add('open'));
  } else root.querySelector('.sheet-body').innerHTML = html;
  document.body.classList.add('sheet-open');
}
function openSheet(type, params = {}, { instant = false } = {}) {
  ui.sheet = { type, ...params };
  renderSheet({ animate: true, instant });
  const b = $('#sheet-root .sheet'); if (b) b.scrollTop = 0;
}
function closeSheet() { ui.sheet = null; renderSheet(); }

let toastTimer;
function toast(msg, action) {
  const el = $('#toast');
  el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button data-action="toast-action">${esc(action.label)}</button>` : ''}`;
  toast.action = action?.fn;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), action ? 6000 : 2600);
}
function go(route) {
  transition(() => {
    ui.route = route;
    if (route === 'week' && ui.weekOffset === 0) ui.dayIdx = null;
    ui.sheet = null; renderSheet();
    render({ force: true });
    window.scrollTo(0, 0);
  });
}

// ---------------------------------------------------------------- Teilen
async function doShare(kind) {
  const { text, link, title } = ui.sheet;
  const full = link ? `${text}\n\n${link}` : text;
  try {
    if (kind === 'native') { await navigator.share({ title, text: full }); return; }
    if (kind === 'whatsapp') { window.open(`https://wa.me/?text=${encodeURIComponent(full)}`, '_blank'); return; }
    await navigator.clipboard.writeText(kind === 'link' ? link : full);
    toast(kind === 'link' ? 'Link kopiert' : 'Text kopiert');
  } catch (e) { if (e?.name !== 'AbortError') toast('Teilen nicht möglich – bitte Text kopieren'); }
}
const appUrl = () => `${location.origin}${location.pathname}`;
const shareLink = (payload) => `${appUrl()}#share=${C.encodeShare(payload)}`;

function getPath(obj, path) { return path.split('.').reduce((o, k) => o?.[k], obj); }
const patchFor = (path, value) => path.split('.').reduceRight((acc, k) => ({ [k]: acc }), value);
function setSetting(path, value) { store.update((d, now) => C.setSettings(d, patchFor(path, value), now)); }

// ---------------------------------------------------------------- Aktionen
const ACTIONS = {
  go: (ds) => { go(ds.route); if (ds.anchor) setTimeout(() => document.getElementById(ds.anchor)?.scrollIntoView({ behavior: 'smooth' }), 60); },
  'close-sheet': () => closeSheet(),
  'toast-action': () => { toast.action?.(); $('#toast').classList.remove('show'); },
  'dismiss-install': () => { lsSet('ufp:hint-install', '1'); render(); },
  theme: (ds) => { lsSet('ufp:theme', ds.t); transition(() => { applyTheme(); render({ force: true }); }); },

  'open-recipe': (ds, el) => morphOpen(el, (instant) => openSheet('recipe', { id: ds.id, key: ds.key, wid: ds.wid }, { instant })),
  'peek-recipe': (ds) => { ui.sheetBack = ui.sheet; ui.sheet = { type: 'recipe', id: ds.id, back: true }; renderSheet(); $('#sheet-root .sheet').scrollTop = 0; },
  'sheet-back': () => { ui.sheet = ui.sheetBack; ui.sheetBack = null; renderSheet(); },
  portions: (ds) => { ui.sheet.portions = Math.max(0.5, Math.round((ui.sheet.portions + Number(ds.d)) * 2) / 2); renderSheet(); },
  fav: (ds) => store.update((d, now) => C.setFavorite(d, ds.id, !C.isFavorite(d, ds.id), now)),
  rate: (ds) => {
    const v = Number(ds.v);
    store.update((d, now) => { C.setRating(d, ds.id, C.ratingOf(d, ds.id) === v && !ds.day ? 0 : v, now); if (ds.day) d.prep[`rate|${ds.day}`] = { v: true, t: now }; });
    if (ds.day) toast(v >= 4 ? 'Danke! Kommt öfter auf den Plan.' : v <= 2 ? 'Notiert – kommt seltener.' : 'Danke für die Bewertung');
  },
  'skip-rate': (ds) => store.update((d, now) => { d.prep[`rate|${ds.day}`] = { v: true, t: now }; }),
  'show-new': () => { lsSet('ufp:seen-new', newRecipes().map((r) => r.id).join(',')); ui.recipeFilter = 'neu'; ui.recipeTab = 'rezepte'; go('recipes'); },

  cook: (ds) => {
    ui.cook = { id: ds.id, portions: Number(ds.p) || C.getRecipe(doc(), ds.id).servings, done: {}, timers: {} };
    $('#toast').classList.remove('show');
    keepAwake().then(renderCook); renderCook();
  },
  'cook-done': (ds) => {
    const i = Number(ds.i); ui.cook.done[i] = !ui.cook.done[i]; renderCook();
    const next = $('#cook-root .cstep.current');
    if (ui.cook.done[i] && next) next.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'center' });
  },
  'cook-close': () => { ui.cook = null; wakeLock?.release?.().catch(() => {}); wakeLock = null; renderCook(); },
  'timer-toggle': (ds) => {
    const i = Number(ds.i); const r = C.getRecipe(doc(), ui.cook.id); const t = ui.cook.timers[i];
    try { audioCtx ||= new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume?.(); } catch { /* egal */ }
    if (t?.running) { t.left = t.end - Date.now(); t.running = false; }
    else if (t && t.left > 0) { t.end = Date.now() + t.left; t.running = true; }
    else ui.cook.timers[i] = { end: Date.now() + stepMinutes(r.steps[i]) * 60000, running: true, left: 0 };
    renderCook();
  },
  'timer-reset': (ds) => { delete ui.cook.timers[Number(ds.i)]; renderCook(); },

  swap: (ds) => openSheet('swap', { key: ds.key, wid: ds.wid, idx: 0 }),
  'next-cand': () => { ui.sheet.idx += 1; ui.sheet.anim = true; const st = ui.sheet; $('#sheet-root .sheet-body').innerHTML = SHEETS.swap(st); st.anim = false; },
  'accept-swap': (ds) => {
    const { key, wid } = ui.sheet; const name = C.getRecipe(doc(), ds.id).name;
    ui.flashKey = key;
    store.update((d, now) => C.setSlot(d, wid, key, { kind: 'recipe', recipeId: ds.id }, now));
    closeSheet(); toast(`„${name}“ eingeplant · Einkaufsliste aktualisiert`);
  },
  'use-leftover': (ds) => {
    const { key, wid } = ui.sheet; ui.flashKey = key;
    store.update((d, now) => C.setSlot(d, wid, key, { kind: 'leftover', link: ds.link }, now));
    closeSheet(); toast('Lunchbox nutzt wieder die Reste vom Vorabend');
  },
  'remove-meal': (ds) => {
    const prev = C.effectiveAssignments(doc(), ds.wid)[ds.key];
    store.update((d, now) => C.setSlot(d, ds.wid, ds.key, { kind: 'empty' }, now));
    closeSheet();
    toast('Aus dem Plan entfernt', { label: 'Rückgängig', fn: () => store.update((d, now) => C.setSlot(d, ds.wid, ds.key, prev || { kind: 'empty' }, now)) });
  },

  'week-shift': (ds) => transition(() => { ui.weekOffset += Number(ds.d); ui.dayIdx = ui.weekOffset === 0 ? null : 0; render({ force: true }); }),
  'pick-day': (ds) => transition(() => { ui.dayIdx = Number(ds.i); render({ force: true }); }),
  'plan-week': (ds) => { store.update((d) => C.ensureWeek(d, ds.wid)); toast('Woche geplant'); },
  'confirm-regenerate': (ds) => openSheet('confirm', {
    title: 'Ganze Woche neu planen?', text: 'Alle Mahlzeiten dieser Woche werden neu vorgeschlagen. Abgehakte Einkäufe bleiben erhalten.', okLabel: 'Neu planen',
    onOk: () => { store.update((d, now) => C.regenerateWeek(d, ds.wid, now)); toast('Neuer Plan erstellt'); },
  }),
  'confirm-ok': () => { const fn = ui.sheet.onOk; closeSheet(); fn?.(); },
  'open-week': (ds) => { ui.weekOffset = Math.round(C.diffDays(curWid(), ds.wid) / 7); ui.dayIdx = 0; go('week'); },
  'share-week': (ds) => openSheet('share', { title: 'Wochenplan teilen', text: C.weekText(doc(), ds.wid), link: shareLink(C.weekPayload(doc(), ds.wid)) }),

  'go-shop': (ds) => { ui.shopWeek = ds.wid; ui.shopTrip = Number(ds.trip); go('shop'); },
  'shop-week': (ds) => { ui.shopWeek = ds.wid; ui.shopTrip = ds.wid === curWid() ? null : 1; render({ force: true }); },
  'shop-trip': (ds) => { ui.shopTrip = Number(ds.n); render({ force: true }); },
  'shop-group': (ds) => { ui.shopGroup = ds.g; render({ force: true }); },
  check: (ds) => store.update((d, now) => C.toggleCheck(d, ds.wid, Number(ds.n), ds.id, Number(ds.qty), now)),
  'check-manual': (ds) => store.update((d, now) => C.toggleManual(d, ds.id, now)),
  'remove-manual': (ds) => store.update((d, now) => C.removeManual(d, ds.id, now)),
  have: (ds) => {
    const name = C.ingredient(doc(), ds.id).name;
    store.update((d, now) => C.setPantry(d, ds.id, true, now));
    toast(`${name}: schon zu Hause`, { label: 'Rückgängig', fn: () => store.update((d, now) => C.setPantry(d, ds.id, false, now)) });
  },
  unhave: (ds) => store.update((d, now) => C.setPantry(d, ds.id, false, now)),
  'share-list': (ds) => openSheet('share', { title: `Einkauf ${ds.n} teilen`, text: C.shoppingText(doc(), ds.wid, Number(ds.n)), link: '' }),
  'toggle-prep': (ds) => store.update((d, now) => C.togglePrep(d, ds.id, now)),

  'recipe-tab': (ds) => transition(() => { ui.recipeTab = ds.tab; render({ force: true }); }),
  'recipe-filter': (ds) => { ui.recipeFilter = ds.f; render({ force: true }); },
  'snack-cat': (ds) => { ui.snackCat = ds.c; render({ force: true }); },
  'share-recipe': (ds) => { const r = C.getRecipe(doc(), ds.id); openSheet('share', { title: 'Rezept teilen', text: C.recipeText(doc(), r, Number(ds.p) || r.servings), link: shareLink(C.recipePayload(doc(), r)) }); },
  'add-to-day': (ds) => openSheet('addToDay', { id: ds.id }),
  'atd-week': (ds) => { ui.sheet.wid = ds.wid; ui.sheet.date = null; renderSheet(); },
  'atd-day': (ds) => { ui.sheet.date = ds.date; renderSheet(); },
  'atd-slot': (ds) => { ui.sheet.slot = ds.slot; renderSheet(); },
  'atd-save': () => {
    const st = ui.sheet; const wid = C.weekStartOf(st.date); const key = C.slotKey(st.date, st.slot);
    ui.flashKey = key;
    store.update((d, now) => {
      const meal = C.weekMeals(d, wid).find((m) => m.key === key);
      const r = C.getRecipe(d, st.id);
      C.setSlot(d, wid, key, { kind: 'recipe', recipeId: st.id }, now);
      if (meal?.dependents?.length && !r.lunchbox?.ok) {
        for (const dep of meal.dependents) { const alt = C.swapCandidates(d, wid, dep, 1)[0]; if (alt) C.setSlot(d, wid, dep, { kind: 'recipe', recipeId: alt }, now + 1); }
      }
    });
    closeSheet(); toast('Eingeplant · Einkaufsliste aktualisiert');
  },
  'plan-snack': (ds) => openSheet('planSnack', { id: ds.id }),
  'snack-person': (ds) => { ui.sheet.person = ds.p; renderSheet(); },
  'snack-week': (ds) => { ui.sheet.wid = ds.wid; ui.sheet.date = null; renderSheet(); },
  'snack-day': (ds) => { ui.sheet.date = ds.date; renderSheet(); },
  'snack-save': () => { const st = ui.sheet; store.update((d, now) => C.addSnack(d, { date: st.date, person: st.person, recipeId: st.id }, now)); closeSheet(); toast('Snack eingeplant'); },
  'remove-snack': (ds) => store.update((d, now) => C.removeSnack(d, ds.id, now)),
  'edit-recipe': (ds) => openSheet('edit', { id: ds.id || null }),
  'add-ing-row': () => { $('#sheet-root .ing-rows').insertAdjacentHTML('beforeend', ingRow()); },
  'del-ing-row': (ds, el) => el.closest('.ing-row').remove(),
  'delete-recipe': (ds) => openSheet('confirm', {
    title: 'Rezept löschen?', text: 'Das Rezept wird aus eurer Bibliothek entfernt. Bereits geplante Mahlzeiten musst du neu wählen.', okLabel: 'Löschen', danger: true,
    onOk: () => { store.update((d, now) => C.deleteRecipe(d, ds.id, now)); toast('Rezept gelöscht'); },
  }),

  'set-num': (ds) => {
    const cur = Number(getPath(S(), ds.path)) || 0;
    setSetting(ds.path, Math.min(Number(ds.max), Math.max(Number(ds.min), Math.round((cur + Number(ds.delta)) * 10) / 10)));
  },
  'toggle-setting': (ds) => setSetting(ds.path, !getPath(S(), ds.path)),
  'set-setting': (ds) => setSetting(ds.path, JSON.parse(ds.value)),
  'toggle-cuisine': (ds) => { const list = S().preferredCuisines; setSetting('preferredCuisines', list.includes(ds.c) ? list.filter((c) => c !== ds.c) : [...list, ds.c]); },
  'remove-excl': (ds) => setSetting('excluded', S().excluded.filter((t) => t !== ds.term)),
  export: async () => {
    const blob = new Blob([JSON.stringify(doc(), null, 1)], { type: 'application/json' });
    const name = `food-planner-sicherung-${today()}.json`;
    const file = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  'do-share': (ds) => doShare(ds.kind),
  'add-recipe': () => openSheet('addRecipe'),
  'open-import': () => openSheet('import', { input: '' }),
  'import-run': async () => {
    const st = ui.sheet; const input = ($('#import-input')?.value || '').trim();
    st.input = input; st.error = null;
    if (!input) { st.error = 'Bitte einen Link oder Text einfügen.'; renderSheet(); return; }
    const url = input.match(/^https?:\/\/\S+$/i)?.[0];
    let draft = null;
    if (url) {
      st.busy = true; renderSheet();
      try {
        const res = await Promise.race([fetch(url), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 7000))]);
        if (res.ok) draft = IMP.recipeFromHtml(doc(), await res.text(), url);
        if (!draft) st.error = 'blocked';
      } catch { st.error = 'blocked'; }
      st.busy = false;
    } else {
      const link = input.match(/https?:\/\/\S+/)?.[0] || '';
      draft = IMP.draftFromText(doc(), input, link);
      if (!draft || draft.rows.length < 2 || !draft.steps.length) { st.error = 'Darin habe ich kein vollständiges Rezept gefunden. Kopiere bitte Zutaten und Zubereitung zusammen.'; draft = null; }
    }
    if (draft) { ui.sheet = null; openSheet('edit', { draft }); } else renderSheet();
  },
  'queue-import': () => {
    const url = ui.sheet.input.match(/^https?:\/\/\S+$/i)?.[0]; if (!url) return;
    store.update((d, now) => { d.importQueue = d.importQueue || {}; d.importQueue[C.newId('q')] = { url, deleted: false, t: now }; });
    ui.sheet.input = ''; ui.sheet.error = null; renderSheet();
    toast('Vorgemerkt – Claude importiert es beim nächsten Push');
  },
  'unqueue-import': (ds) => { store.update((d, now) => { d.importQueue[ds.id] = { ...d.importQueue[ds.id], deleted: true, t: now }; }); renderSheet(); },
  wrapped: (ds) => openWrapped(ds.period || 'jahr', !!ds.demo),
  'wrap-close': () => closeWrapped(),
  'wrap-share': () => { const w = ui.wrap; closeWrapped(); openSheet('share', { title: 'Rückblick teilen', text: W.shareText(w.stats, w.label), link: '' }); },
  'wrap-again': () => { ui.wrap.i = 0; renderWrap(); },
  'sync-now': () => { sync.syncNow(); },
  'share-connect': () => openSheet('share', { title: 'Partnerin verbinden', text: 'Öffne diesen Link auf deinem iPhone in der Mahlzeit!-App bzw. in Safari, dann sehen wir beide denselben Plan:', link: shareLink(sync.connectPayload()) }),
  'accept-connect': async () => {
    const p = ui.sheet.payload; closeSheet(); toast('Verbinde …');
    await sync.connect({ owner: p.o, repo: p.r, token: p.t });
    const i = sync.info(); toast(i.error ? i.error : 'Verbunden – gemeinsamer Plan geladen');
  },
  'sync-disconnect': () => openSheet('confirm', {
    title: 'Verbindung trennen?', text: 'Dieses Gerät gleicht danach nicht mehr ab. Die Daten bleiben lokal erhalten.', okLabel: 'Trennen', danger: true,
    onOk: () => { sync.disconnect(); render({ force: true }); toast('Verbindung getrennt'); },
  }),
  'import-shared': () => {
    const p = ui.sheet.payload;
    try { store.update((d, now) => C.importPayload(d, p, now)); closeSheet(); toast(p.type === 'recipe' ? 'Rezept übernommen' : 'Wochenplan übernommen'); } catch (e) { toast(e.message); }
  },
};

const FORMS = {
  'sync-connect': async (fd) => {
    const owner = fd.get('owner').trim(); const repo = fd.get('repo').trim(); const token = fd.get('token').trim();
    toast('Prüfe Verbindung …');
    try { await sync.testConnection(owner, repo, token); } catch (e) { toast(e.message); return; }
    await sync.connect({ owner, repo, token });
    const i = sync.info(); toast(i.error ? i.error : 'Verbunden – ab jetzt wird abgeglichen'); render({ force: true });
  },
  'add-manual': (fd, f) => { store.update((d, now) => C.addManual(d, f.dataset.wid, Number(f.dataset.n), fd.get('name').trim(), fd.get('qty').trim(), now)); f.reset(); },
  'add-excl': (fd, f) => { const t = fd.get('term').trim(); if (t && !S().excluded.includes(t)) setSetting('excluded', [...S().excluded, t]); f.reset(); },
  'save-recipe': (fd, f) => {
    const d = doc();
    const names = fd.getAll('ing_name'); const amts = fd.getAll('ing_amt'); const units = fd.getAll('ing_unit');
    const all = C.allIngredients(d); const newIngs = []; const ing = []; let unitFixed = false;
    names.forEach((raw, i) => {
      const name = raw.trim(); const amt = Number(String(amts[i]).replace(',', '.'));
      if (!name || !(amt > 0)) return;
      let found = all.find((x) => x.name.toLowerCase() === name.toLowerCase()) || newIngs.find((x) => x.name.toLowerCase() === name.toLowerCase());
      if (!found) { found = { id: `ci_${name.toLowerCase().replace(/[^a-z0-9äöüß]+/g, '_')}_${units[i]}`, name, unit: units[i], cat: 'sonstiges', pack: null, keep: 5, shelf: false, have: false }; newIngs.push(found); }
      else if (found.unit !== units[i]) unitFixed = true;
      ing.push([found.id, amt]);
    });
    const types = fd.getAll('types');
    const recipe = C.normalizeRecipe({
      id: f.dataset.id || undefined, name: fd.get('name').trim(), emoji: fd.get('emoji').trim() || '🍽️',
      types: types.length ? types : ['abend'], servings: Math.max(0.5, Number(String(fd.get('servings')).replace(',', '.')) || 1),
      time: Number(fd.get('time')) || 15, active: Number(fd.get('active')) || Number(fd.get('time')) || 15,
      cuisine: fd.get('cuisine'), effort: fd.get('effort'), diet: fd.get('diet'), cook: fd.get('cook') === '1',
      steps: fd.get('steps').split('\n').map((s) => s.trim()).filter(Boolean),
      lunchbox: { ok: fd.get('lb_ok') === 'on', note: fd.get('lb_note').trim() }, prep: fd.get('prep').trim(),
      snack: types.includes('snack') ? ['schnell'] : [], ing, source: (fd.get('source') || '').trim(),
    });
    if (!recipe.ing.length) { toast('Bitte mindestens eine Zutat mit Menge angeben'); return; }
    const check = C.blockReason({ ...d, customIngredients: { ...d.customIngredients, ...Object.fromEntries(newIngs.map((x) => [x.id, { item: x }])) } }, recipe);
    if (check === 'enthält Fleisch') { toast('Fleischgerichte passen nicht zu euren Regeln'); return; }
    const id = store.update((dd, now) => C.saveCustomRecipe(dd, recipe, now, newIngs));
    ui.sheet = null; openSheet('recipe', { id });
    toast(unitFixed ? 'Gespeichert · Einheiten an bekannte Zutaten angepasst' : check ? `Gespeichert · ${check}, wird nicht automatisch geplant` : 'Rezept gespeichert');
  },
};

// ---------------------------------------------------------------- Ereignisse
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const fn = ACTIONS[el.dataset.action];
  if (!fn) return;
  if (el.tagName !== 'INPUT' && el.tagName !== 'LABEL') e.preventDefault();
  fn(el.dataset, el, e);
});
document.addEventListener('submit', (e) => {
  const f = e.target; const fn = FORMS[f.dataset.form];
  if (!fn) return;
  e.preventDefault(); fn(new FormData(f), f, e.submitter); document.activeElement?.blur?.();
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'recipe-q') { ui.recipeQuery = e.target.value; $('#recipe-list').innerHTML = recipeListHtml(); }
  if (e.target.classList.contains('ing-name')) {
    const ing = C.allIngredients(doc()).find((x) => x.name.toLowerCase() === e.target.value.trim().toLowerCase());
    if (ing) e.target.closest('.ing-row').querySelector('select').value = ing.unit;
  }
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.settingText) { const v = t.value.trim(); if (t.dataset.settingText.endsWith('.name') && !v) return; setSetting(t.dataset.settingText, v); }
  if (t.dataset.actionChange === 'import' && t.files?.[0]) {
    t.files[0].text().then((txt) => {
      const data = JSON.parse(txt);
      if (!data || typeof data !== 'object' || !data.weeks) throw new Error('Keine gültige Sicherung');
      store.mergeIn(data); toast('Sicherung eingelesen');
    }).catch((err) => toast(err.message || 'Datei konnte nicht gelesen werden'));
    t.value = '';
  }
});
document.addEventListener('toggle', (e) => { if (e.target.dataset?.fold === 'have') ui.showHave = e.target.open; }, true);
document.addEventListener('focusout', () => setTimeout(() => { if (ui.pendingRender && !isEditing()) render(); }, 0));
document.querySelectorAll('#tabbar [data-route]').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.route === 'week') { ui.weekOffset = 0; ui.dayIdx = null; }
  if (b.dataset.route === 'shop') { ui.shopWeek = null; ui.shopTrip = null; }
  go(b.dataset.route);
}));

// Tageswechsel, während die App offen ist
let lastDay = today();
function checkDayChange() {
  if (today() !== lastDay) {
    lastDay = today();
    if (store.ensureWeeks()) store.update(() => {});
    ui.dayIdx = null; ui.shopTrip = null;
    render({ force: true });
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  checkDayChange();
  if (ui.cook) keepAwake().then(renderCook);
});
setInterval(checkDayChange, 60000);
setInterval(tickTimer, 500);

// Geteilte Links (#share=…)
function handleShareLink() {
  const m = location.hash.match(/^#(?:share|connect)=(.+)$/);
  if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  try { openSheet('shared', { payload: C.decodeShare(m[1]) }); } catch { toast('Der Link ist ungültig oder unvollständig'); }
}
window.addEventListener('hashchange', handleShareLink);

// ---------------------------------------------------------------- Start
async function loadExtras() {
  try { const cached = JSON.parse(lsGet('ufp:extra', 'null')); if (cached) C.registerExtras(cached); } catch { /* ignorieren */ }
  try {
    const res = await Promise.race([fetch('./recipes-extra.json', { cache: 'no-cache' }), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 3500))]);
    if (res.ok) { const j = await res.json(); C.registerExtras(j); lsSet('ufp:extra', JSON.stringify(j)); }
  } catch { /* offline: zwischengespeicherte Rezepte reichen */ }
}
async function boot() {
  applyTheme();
  await loadExtras();
  store.init();
  store.subscribe(() => render());
  sync.subscribe(() => { if (ui.route === 'today' || ui.route === 'settings') render(); });
  sync.init();
  render({ force: true });
  handleShareLink();
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw?.addEventListener('statechange', () => { if (nw.state === 'activated' && navigator.serviceWorker.controller) toast('Neue Version installiert', { label: 'Neu laden', fn: () => location.reload() }); });
      });
      setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
    }).catch(() => {});
  }
}
boot();
