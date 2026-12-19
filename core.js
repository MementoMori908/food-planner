// Unser Food Planner – Planungs- und Berechnungslogik (ohne DOM, testbar)
// Zentrale Regel: Der Wochenplan ist die einzige Datenquelle. Portionen,
// Lunchboxen, Einkaufslisten und Vorbereitungen werden daraus abgeleitet.

import { INGREDIENTS, RECIPES, CATEGORIES } from './data.js';

export const SLOT_LABEL = { breakfast: 'Frühstück', lunch: 'Mittagessen', lunchbox: 'Lunchbox', dinner: 'Abendessen' };
export const DAY_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
export const DAY_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];

const ING_MAP = Object.fromEntries(INGREDIENTS.map((i) => [i.id, i]));
const CAT_ORDER = Object.fromEntries(CATEGORIES.map((c, i) => [c.id, i]));

export const DEFAULT_SETTINGS = {
  t: 0,
  persons: {
    A: { name: 'Ich', factor: 1, breakfast: true, lunch: true, kcal: '' },
    B: { name: 'Partnerin', factor: 0.8, lunchbox: true, weekendLunch: true, kcal: '' },
  },
  cookEvenings: 3,
  breakfastMaxActive: 5,
  lunchMax: 15,
  quickDinnerMax: 30,
  trip1Offset: -1, // -1 = Sonntag vor der Woche, -2 = Samstag
  trip2Day: 2, // 0 = Montag … 2 = Mittwoch
  excluded: ['Muscheln', 'Miesmuscheln', 'Venusmuscheln', 'Jakobsmuscheln', 'Austern'],
  preferredCuisines: [],
  vegetarianOnly: false,
};

// ---------------------------------------------------------------- Datum (Europe/Berlin)
export const TZ = 'Europe/Berlin';

export function todayBerlin(now = new Date()) {
  // en-CA liefert das Format YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
const toUTC = (iso) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const addDays = (iso, n) => new Date(toUTC(iso) + n * 86400000).toISOString().slice(0, 10);
export const weekdayIdx = (iso) => (new Date(toUTC(iso)).getUTCDay() + 6) % 7;
export const weekStartOf = (iso) => addDays(iso, -weekdayIdx(iso));
export const weekDates = (wid) => Array.from({ length: 7 }, (_, i) => addDays(wid, i));
export const diffDays = (a, b) => Math.round((toUTC(b) - toUTC(a)) / 86400000);
export const isWorkday = (iso) => weekdayIdx(iso) < 5;

export function fmtDate(iso, opts = { day: 'numeric', month: 'long' }) {
  return new Intl.DateTimeFormat('de-DE', { timeZone: 'UTC', ...opts }).format(new Date(toUTC(iso)));
}
export function fmtDayLong(iso) {
  return `${DAY_LONG[weekdayIdx(iso)]}, ${fmtDate(iso)}`;
}

// ---------------------------------------------------------------- Zufall (deterministisch)
function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function rngFrom(seed) {
  let a = hashStr(String(seed));
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const newId = (prefix) => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

// ---------------------------------------------------------------- Dokument
export function emptyDoc(salt = Math.random().toString(36).slice(2, 10)) {
  return {
    schema: 1, seedSalt: salt,
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
    weeks: {}, snacks: {}, checks: {}, prep: {}, pantry: {}, manual: {},
    favorites: {}, ratings: {}, customRecipes: {}, customIngredients: {}, importQueue: {},
  };
}

export function normalizeDoc(doc) {
  const base = emptyDoc(doc?.seedSalt);
  const out = { ...base, ...(doc || {}) };
  for (const k of Object.keys(base)) if (out[k] == null) out[k] = base[k];
  return out;
}

export function settingsOf(doc) {
  const s = doc?.settings || {};
  const d = DEFAULT_SETTINGS;
  return {
    ...d, ...s,
    persons: { A: { ...d.persons.A, ...(s.persons?.A || {}) }, B: { ...d.persons.B, ...(s.persons?.B || {}) } },
    excluded: Array.isArray(s.excluded) ? s.excluded : d.excluded,
    preferredCuisines: Array.isArray(s.preferredCuisines) ? s.preferredCuisines : d.preferredCuisines,
  };
}

// ---------------------------------------------------------------- Zutaten & Rezepte
export function ingredient(doc, id) {
  return ING_MAP[id] || doc?.customIngredients?.[id]?.item ||
    { id, name: id, unit: 'Stk', cat: 'sonstiges', pack: null, keep: 3, shelf: false, have: false };
}
// Zusätzliche Rezepte (recipes-extra.json, wird vom wöchentlichen Push erweitert)
export function registerExtras(extra) {
  if (!extra) return 0;
  for (const i of extra.ingredients || []) {
    if (ING_MAP[i.id]) continue;
    const item = { pack: null, keep: 7, ...i, shelf: !!i.shelf, have: !!i.have };
    INGREDIENTS.push(item); ING_MAP[i.id] = item;
  }
  let n = 0;
  for (const r of extra.recipes || []) {
    if (!r?.id || RECIPES.some((x) => x.id === r.id)) continue;
    RECIPES.push(normalizeRecipe(r)); n++;
  }
  cacheObj = null;
  return n;
}
export const isNew = (r, today, days = 14) => !!r.added && diffDays(r.added, today) <= days && diffDays(r.added, today) >= 0;

// Angebrochene Packungen dieser Woche, die verderben könnten -> "Reste verwerten"
export function leftoverIngredients(doc, wid) {
  const out = [];
  for (const t of shopping(doc, wid).trips) {
    for (const it of t.items) {
      if (!it.pack || it.packs == null) continue;
      const ing = ingredient(doc, it.id);
      if (ing.shelf || ing.keep > 21) continue;
      const rest = it.packs * it.pack.size - it.need;
      if (rest >= it.pack.size * 0.25) out.push({ id: it.id, name: it.name, rest, unit: it.unit });
    }
  }
  return out;
}

export function allIngredients(doc) {
  const custom = Object.values(doc?.customIngredients || {}).map((e) => e.item);
  return [...INGREDIENTS, ...custom];
}

export function normalizeRecipe(r) {
  return {
    servings: 1, cook: true, effort: 'schnell', snack: [], prep: '', ahead: '', diet: 'vegetarisch',
    lunchbox: { ok: false, note: '' }, emoji: '🍽️', cuisine: 'international', protein: '', types: ['abend'],
    ing: [], steps: [], ...r, active: r.active ?? r.time ?? 15, time: r.time ?? 15,
  };
}

let cacheObj = null; let cacheSig = ''; let cacheVal = null;
export function allRecipes(doc) {
  const custom = doc?.customRecipes || {};
  const sig = Object.entries(custom).map(([k, e]) => `${k}:${e.t}`).join(',');
  if (custom === cacheObj && sig === cacheSig) return cacheVal;
  const out = new Map(RECIPES.map((r) => [r.id, r]));
  for (const [id, e] of Object.entries(custom)) {
    if (e.deleted) out.delete(id);
    else if (e.recipe) out.set(id, normalizeRecipe({ ...e.recipe, id }));
  }
  cacheObj = custom; cacheSig = sig; cacheVal = out;
  return out;
}
export const getRecipe = (doc, id) => allRecipes(doc).get(id) || null;
export const isBuiltIn = (id) => RECIPES.some((r) => r.id === id);

const MEAT_TERMS = ['fleisch', 'hähnchen', 'haehnchen', 'huhn', 'hühner', 'pute', 'puten', 'rind', 'schwein', 'hack',
  'speck', 'schinken', 'salami', 'wurst', 'würstchen', 'lamm', 'ente', 'chorizo', 'kalb', 'gans', 'bacon', 'gyros', 'döner', 'leberkäse'];
const MEAT_RE = new RegExp(`(^|[^a-zäöüß])(${MEAT_TERMS.join('|')})`, 'i');

export function blockReason(doc, r) {
  const s = settingsOf(doc);
  const texts = [r.name, ...r.ing.map(([id]) => ingredient(doc, id).name)];
  for (const term of s.excluded) {
    const t = String(term).trim().toLowerCase();
    if (t && texts.some((x) => x.toLowerCase().includes(t))) return `enthält „${term}“`;
  }
  if (texts.some((x) => MEAT_RE.test(x))) return 'enthält Fleisch';
  if (s.vegetarianOnly && r.diet !== 'vegetarisch') return 'nicht vegetarisch';
  return null;
}

export const isFavorite = (doc, id) => !!doc?.favorites?.[id]?.v;
export const ratingOf = (doc, id) => doc?.ratings?.[id]?.v || 0;

// ---------------------------------------------------------------- Mahlzeiten-Slots
export function slotsFor(doc, iso) {
  const s = settingsOf(doc);
  const wd = isWorkday(iso);
  const out = [];
  if (s.persons.A.breakfast) out.push('breakfast');
  if (s.persons.A.lunch || (!wd && s.persons.B.weekendLunch)) out.push('lunch');
  if (wd && s.persons.B.lunchbox) out.push('lunchbox');
  out.push('dinner');
  return out;
}
export function personsFor(doc, iso, slot) {
  const s = settingsOf(doc);
  if (slot === 'breakfast') return ['A'];
  if (slot === 'lunchbox') return ['B'];
  if (slot === 'dinner') return ['A', 'B'];
  if (isWorkday(iso)) return ['A'];
  return [...(s.persons.A.lunch ? ['A'] : []), ...(s.persons.B.weekendLunch ? ['B'] : [])];
}

export function fits(doc, r, slot, iso) {
  if (blockReason(doc, r)) return false;
  const s = settingsOf(doc);
  switch (slot) {
    case 'breakfast': return r.types.includes('fruehstueck') && (!isWorkday(iso) || (!r.cook && r.active <= s.breakfastMaxActive));
    case 'lunch': return r.types.includes('mittag') && r.time <= s.lunchMax;
    case 'lunchbox': return r.types.includes('lunchbox') && !!r.lunchbox?.ok;
    case 'dinner': return r.types.includes('abend');
    default: return false;
  }
}

export function elaborateDays(n) {
  const P = [[], [6], [2, 6], [1, 3, 6], [1, 3, 5, 6], [0, 1, 3, 5, 6], [0, 1, 2, 3, 5, 6], [0, 1, 2, 3, 4, 5, 6]];
  return P[Math.max(0, Math.min(7, Number(n) || 0))];
}

// ---------------------------------------------------------------- Wochenplan
export const slotKey = (date, slot) => `${date}|${slot}`;
export const keyDate = (key) => key.split('|')[0];
export const keySlot = (key) => key.split('|')[1];

export function effectiveAssignments(doc, wid) {
  const w = doc?.weeks?.[wid];
  if (!w) return {};
  const baseT = w.base?.t ?? 0;
  const out = { ...(w.base?.a || {}) };
  for (const [k, o] of Object.entries(w.o || {})) {
    if (o.t > baseT) out[k] = { kind: o.kind, recipeId: o.recipeId, link: o.link };
  }
  return out;
}

export function lastUsedMap(doc, beforeWid) {
  const out = {};
  for (const wid of Object.keys(doc?.weeks || {})) {
    if (wid >= beforeWid) continue;
    for (const [key, a] of Object.entries(effectiveAssignments(doc, wid))) {
      if (a.kind !== 'recipe') continue;
      const d = diffDays(keyDate(key), beforeWid);
      if (out[a.recipeId] == null || d < out[a.recipeId]) out[a.recipeId] = d;
    }
  }
  return out;
}

const perishables = (doc, r) => r.ing.map(([id]) => ingredient(doc, id)).filter((i) => !i.shelf && !i.have).map((i) => i.id);

function makeCtx(doc, wid, rng) {
  return { doc, s: settingsOf(doc), rng, hist: lastUsedMap(doc, wid), chosen: new Set(), perish: new Set(), dinnerCuisines: [] };
}
function useRecipe(ctx, r) {
  ctx.chosen.add(r.id);
  for (const id of perishables(ctx.doc, r)) ctx.perish.add(id);
}
function scoreBase(ctx, r, slot) {
  let sc = ctx.rng() * 1.5;
  if (ctx.chosen.has(r.id)) sc -= 25;
  const fav = isFavorite(ctx.doc, r.id);
  const main = slot === 'dinner';
  const d = ctx.hist[r.id];
  if (d != null) {
    // Hauptgerichte: 3 Wochen Pause, Favoriten: 1 Woche
    const windowDays = fav ? 7 : main ? 21 : 7;
    if (d < windowDays) sc -= (main ? 8 : 3) * (1 - d / windowDays) + (main ? 3 : 1);
  } else sc += 0.4;
  if (fav) sc += 1.2;
  const rating = ratingOf(ctx.doc, r.id);
  if (rating) sc += (rating - 3) * 0.5;
  if (ctx.s.preferredCuisines.length && ctx.s.preferredCuisines.includes(r.cuisine)) sc += 1;
  const overlap = perishables(ctx.doc, r).filter((id) => ctx.perish.has(id)).length;
  sc += Math.min(2.5, overlap * 0.5);
  return sc;
}
function effortScore(r, want, s) {
  if (want === 'aufwendig') return r.effort === 'aufwendig' ? 3 : -2;
  return r.effort !== 'aufwendig' && r.time <= s.quickDinnerMax ? 3 : -3;
}
function pickBest(cands, scoreFn) {
  let best = null; let bestScore = -Infinity;
  for (const r of cands) { const sc = scoreFn(r); if (sc > bestScore) { best = r; bestScore = sc; } }
  return best;
}

export function generateBase(doc, wid, { seed, t }) {
  const rng = rngFrom(seed);
  const ctx = makeCtx(doc, wid, rng);
  const { s } = ctx;
  const dates = weekDates(wid);
  const recipes = [...allRecipes(doc).values()].filter((r) => !blockReason(doc, r));
  const elab = elaborateDays(s.cookEvenings);
  const a = {};
  const dinners = [];

  // 1. Abendessen
  for (let i = 0; i < 7; i++) {
    const date = dates[i];
    const want = elab.includes(i) ? 'aufwendig' : 'schnell';
    const feedsLunchbox = s.persons.B.lunchbox && i <= 3; // Mo–Do-Abend -> Lunchbox Di–Fr
    const prev = dinners[i - 1];
    const r = pickBest(recipes.filter((x) => fits(doc, x, 'dinner', date)), (x) =>
      scoreBase(ctx, x, 'dinner') + effortScore(x, want, s) +
      (feedsLunchbox && x.lunchbox?.ok ? 1.5 : 0) +
      (prev && prev.cuisine === x.cuisine ? -3 : 0) +
      (prev && prev.protein === x.protein ? -1 : 0) -
      1.2 * ctx.dinnerCuisines.filter((c) => c === x.cuisine).length);
    if (!r) continue;
    a[slotKey(date, 'dinner')] = { kind: 'recipe', recipeId: r.id };
    dinners[i] = r;
    useRecipe(ctx, r);
    ctx.dinnerCuisines.push(r.cuisine);
  }

  // 2. Lunchbox (Mo–Fr): Reste vom Vorabend, sonst eigenes Vorbereitungsgericht
  if (s.persons.B.lunchbox) {
    for (let i = 0; i < 5; i++) {
      const date = dates[i];
      const prev = i > 0 ? dinners[i - 1] : null;
      if (prev && prev.lunchbox?.ok) {
        a[slotKey(date, 'lunchbox')] = { kind: 'leftover', link: slotKey(dates[i - 1], 'dinner') };
      } else {
        const r = pickBest(recipes.filter((x) => fits(doc, x, 'lunchbox', date)), (x) => scoreBase(ctx, x, 'lunchbox'));
        if (r) { a[slotKey(date, 'lunchbox')] = { kind: 'recipe', recipeId: r.id }; useRecipe(ctx, r); }
      }
    }
  }

  // 3. Mittagessen
  for (const date of dates) {
    if (!slotsFor(doc, date).includes('lunch')) continue;
    const r = pickBest(recipes.filter((x) => fits(doc, x, 'lunch', date)), (x) => scoreBase(ctx, x, 'lunch'));
    if (r) { a[slotKey(date, 'lunch')] = { kind: 'recipe', recipeId: r.id }; useRecipe(ctx, r); }
  }

  // 4. Frühstück (nur Person A)
  for (const date of dates) {
    if (!slotsFor(doc, date).includes('breakfast')) continue;
    const weekend = !isWorkday(date);
    const r = pickBest(recipes.filter((x) => fits(doc, x, 'breakfast', date)), (x) =>
      scoreBase(ctx, x, 'breakfast') + (weekend && x.cook ? 2.5 : 0));
    if (r) { a[slotKey(date, 'breakfast')] = { kind: 'recipe', recipeId: r.id }; useRecipe(ctx, r); }
  }

  return { t, seed, a };
}

// Erstellt die Woche, falls sie fehlt. Automatisch erzeugte Pläne erhalten t = 1,
// damit jede manuelle Änderung (t = jetzt) bei der Synchronisierung gewinnt.
export function ensureWeek(doc, wid) {
  if (doc.weeks[wid]?.base) return false;
  doc.weeks[wid] = { o: doc.weeks[wid]?.o || {}, base: generateBase(doc, wid, { seed: `${doc.seedSalt}|${wid}`, t: 1 }) };
  return true;
}
export function regenerateWeek(doc, wid, now) {
  doc.weeks[wid] = { o: doc.weeks[wid]?.o || {}, base: generateBase(doc, wid, { seed: `${doc.seedSalt}|${wid}|${now}`, t: now }) };
}
export function setSlot(doc, wid, key, value, now) {
  const w = doc.weeks[wid] || (doc.weeks[wid] = { o: {} });
  w.o = w.o || {};
  w.o[key] = { kind: value.kind, recipeId: value.recipeId || null, link: value.link || null, t: now };
}

// ---------------------------------------------------------------- Abgeleitete Mahlzeiten
export function weekMeals(doc, wid) {
  const eff = effectiveAssignments(doc, wid);
  const s = settingsOf(doc);
  const recipes = allRecipes(doc);
  const meals = [];
  for (const date of weekDates(wid)) {
    for (const slot of slotsFor(doc, date)) {
      const key = slotKey(date, slot);
      const a = eff[key] || { kind: 'empty' };
      const persons = personsFor(doc, date, slot);
      const factor = persons.reduce((sum, p) => sum + (Number(s.persons[p].factor) || 0), 0);
      const recipe = a.kind === 'recipe' ? recipes.get(a.recipeId) || null : null;
      meals.push({
        key, date, slot, wid, kind: a.kind, recipeId: a.recipeId || null, recipe, link: a.link || null,
        persons, factor, portions: 0, dependents: [], cookDate: date, broken: false,
        missing: a.kind === 'recipe' && !recipe,
      });
    }
  }
  const byKey = Object.fromEntries(meals.map((m) => [m.key, m]));
  for (const m of meals) {
    if (m.kind !== 'recipe' || !m.recipe) continue;
    m.portions = m.factor;
    if (m.slot === 'lunchbox') m.cookDate = addDays(m.date, -1);
    if (m.slot === 'breakfast' && m.recipe.ahead) m.cookDate = addDays(m.date, -1);
  }
  for (const m of meals) {
    if (m.kind !== 'leftover') continue;
    const src = byKey[m.link];
    if (src && src.kind === 'recipe' && src.recipe && src.recipe.lunchbox?.ok) {
      src.portions += m.factor; // Restportion wird nur einmal – beim Abendessen – gezählt
      src.dependents.push(m.key);
      m.source = src.key;
      m.recipe = src.recipe;
      m.cookDate = src.date;
    } else m.broken = true;
  }
  return meals;
}
export function mealsForDate(doc, date) {
  const wid = weekStartOf(date);
  if (!doc.weeks?.[wid]) return [];
  return weekMeals(doc, wid).filter((m) => m.date === date);
}

export function weekSnacks(doc, wid) {
  return Object.entries(doc.snacks || {})
    .filter(([, sn]) => !sn.deleted && sn.weekId === wid)
    .map(([id, sn]) => ({ id, ...sn, recipe: getRecipe(doc, sn.recipeId) }))
    .filter((sn) => sn.recipe)
    .sort((a, b) => a.date.localeCompare(b.date));
}

// ---------------------------------------------------------------- Bedarf & Einkauf
export function weekNeeds(doc, wid) {
  const out = [];
  for (const m of weekMeals(doc, wid)) {
    if (m.kind !== 'recipe' || !m.recipe || m.portions <= 0) continue;
    const scale = m.portions / m.recipe.servings;
    for (const [id, amt] of m.recipe.ing) out.push({ id, amount: amt * scale, cookDate: m.cookDate, recipeId: m.recipe.id, key: m.key });
  }
  for (const sn of weekSnacks(doc, wid)) {
    const scale = 1 / sn.recipe.servings;
    for (const [id, amt] of sn.recipe.ing) out.push({ id, amount: amt * scale, cookDate: sn.date, recipeId: sn.recipe.id, key: `snack|${sn.id}` });
  }
  return out;
}

export function tripDates(doc, wid) {
  const s = settingsOf(doc);
  return { 1: addDays(wid, s.trip1Offset), 2: addDays(wid, s.trip2Day) };
}
export function tripFor(doc, wid, ing, cookDate) {
  if (ing.shelf) return 1;
  return diffDays(wid, cookDate) <= settingsOf(doc).trip2Day ? 1 : 2;
}
export const pantryHave = (doc, id) => (doc.pantry?.[id] ? !!doc.pantry[id].v : !!ingredient(doc, id).have);
export const checkKey = (wid, n, id) => `${wid}|${n}|${id}`;

const EPS = 1e-6;
export function shopping(doc, wid) {
  const needs = weekNeeds(doc, wid);
  const agg = { 1: {}, 2: {} };
  const used = { 1: {}, 2: {} };
  const recipes = allRecipes(doc);
  for (const n of needs) {
    const ing = ingredient(doc, n.id);
    const trip = tripFor(doc, wid, ing, n.cookDate);
    agg[trip][n.id] = (agg[trip][n.id] || 0) + n.amount;
    (used[trip][n.id] ||= new Set()).add(recipes.get(n.recipeId)?.name || n.recipeId);
  }
  const dates = tripDates(doc, wid);
  const surplus = {};
  const trips = [1, 2].map((n) => {
    const items = []; const haveItems = []; const covered = [];
    for (const [id, raw] of Object.entries(agg[n])) {
      const ing = ingredient(doc, id);
      const have = pantryHave(doc, id);
      let need = raw;
      let carried = 0;
      if (n === 2 && !have && surplus[id] > EPS) { carried = Math.min(surplus[id], need); need = Math.max(0, need - surplus[id]); }
      const packs = ing.pack ? Math.ceil(need / ing.pack.size - EPS) : null;
      if (n === 1 && ing.pack && ing.keep >= 4) surplus[id] = packs * ing.pack.size - need;
      const c = doc.checks?.[checkKey(wid, n, id)];
      const shownNeed = roundShop(need, ing.unit);
      const item = {
        key: checkKey(wid, n, id), id, name: ing.name, cat: ing.cat, unit: ing.unit, need, shownNeed, raw, carried,
        pack: ing.pack, packs, have, recipes: [...used[n][id]],
        checked: !!c?.v && (c.qty ?? 0) + EPS >= shownNeed,
        qtyChanged: !!c?.v && (c.qty ?? 0) + EPS < shownNeed,
      };
      if (have) haveItems.push(item);
      else if (need <= EPS) covered.push(item);
      else items.push(item);
    }
    const manual = Object.entries(doc.manual || {})
      .filter(([, m]) => !m.deleted && m.weekId === wid && m.trip === n)
      .map(([mid, m]) => ({ key: mid, manual: true, name: m.name, qty: m.qty || '', cat: 'sonstiges', checked: !!m.checked }));
    const sorter = (a, b) => (CAT_ORDER[a.cat] ?? 99) - (CAT_ORDER[b.cat] ?? 99) || a.name.localeCompare(b.name, 'de');
    items.sort(sorter); haveItems.sort(sorter); covered.sort(sorter);
    const all = [...items, ...manual];
    return { n, date: dates[n], items, manual, haveItems, covered, done: all.filter((i) => i.checked).length, total: all.length };
  });
  return { wid, trips };
}

// ---------------------------------------------------------------- Vorbereitung
export function prepTasks(doc, date) {
  const tasks = [];
  const tomorrow = addDays(date, 1);
  const tm = mealsForDate(doc, tomorrow);
  const lb = tm.find((m) => m.slot === 'lunchbox');
  const s = settingsOf(doc);
  const nameB = s.persons.B.name;
  if (lb) {
    if (lb.kind === 'leftover' && !lb.broken) {
      tasks.push({ id: `${date}|lb`, icon: '🥡', title: `Lunchbox für ${nameB}: Reste abfüllen`, detail: `1 Portion „${lb.recipe.name}“ nach dem Abendessen abfüllen und kühlen.`, recipeId: lb.recipe.id });
    } else if (lb.kind === 'recipe' && lb.recipe) {
      tasks.push({ id: `${date}|lb`, icon: '🥡', title: `Lunchbox für ${nameB} vorbereiten`, detail: `${lb.recipe.name} · ca. ${lb.recipe.time} Min.`, recipeId: lb.recipe.id });
    } else {
      tasks.push({ id: `${date}|lb`, icon: '⚠️', title: `Lunchbox für morgen fehlt`, detail: 'Tippe hier, um ein Gericht auszuwählen.', warn: true, mealKey: lb.key, wid: lb.wid });
    }
  }
  for (const m of tm) {
    if ((m.slot === 'breakfast' || m.slot === 'dinner' || m.slot === 'lunch') && m.kind === 'recipe' && m.recipe?.ahead) {
      tasks.push({ id: `${date}|${m.slot}`, icon: m.slot === 'breakfast' ? '🌙' : '🧊', title: m.recipe.ahead, detail: `Für morgen: ${m.recipe.name}`, recipeId: m.recipe.id });
    }
  }
  for (const wid of new Set([weekStartOf(date), weekStartOf(tomorrow), weekStartOf(addDays(date, 2))])) {
    if (!doc.weeks?.[wid]) continue;
    const td = tripDates(doc, wid);
    for (const n of [1, 2]) {
      if (td[n] !== date) continue;
      const list = shopping(doc, wid).trips[n - 1];
      tasks.push({ id: `${date}|shop${n}|${wid}`, icon: '🛒', title: `Einkauf ${n} heute`, detail: `${list.total - list.done} von ${list.total} Artikeln offen`, route: 'shop', wid, trip: n, auto: true });
    }
  }
  for (const t of tasks) t.done = t.auto ? false : !!doc.prep?.[t.id]?.v;
  return tasks;
}

// ---------------------------------------------------------------- Austausch
export function swapCandidates(doc, wid, key, limit = 15, salt = '') {
  const date = keyDate(key); const slot = keySlot(key);
  const meals = weekMeals(doc, wid);
  const cur = meals.find((m) => m.key === key);
  const ctx = makeCtx(doc, wid, rngFrom(`${key}|${salt}`));
  for (const m of meals) if (m.key !== key && m.kind === 'recipe' && m.recipe) useRecipe(ctx, m.recipe);
  const needsLb = slot === 'dinner' && cur?.dependents?.length > 0;
  const dates = weekDates(wid);
  const i = dates.indexOf(date);
  const dinnerAt = (d) => meals.find((m) => m.date === d && m.slot === 'dinner')?.recipe;
  const neighbors = slot === 'dinner' ? [dinnerAt(dates[i - 1]), dinnerAt(dates[i + 1])].filter(Boolean) : [];
  const otherDinnerCuisines = meals.filter((m) => m.slot === 'dinner' && m.key !== key && m.recipe).map((m) => m.recipe.cuisine);
  const curRecipe = cur?.kind === 'recipe' ? cur.recipe : null;
  const cands = [...allRecipes(doc).values()].filter((r) =>
    fits(doc, r, slot, date) && r.id !== curRecipe?.id && (!needsLb || r.lunchbox?.ok));
  const scored = cands.map((r) => {
    let sc = scoreBase(ctx, r, slot);
    if (slot === 'dinner') {
      if (curRecipe) sc += r.effort === curRecipe.effort ? 2 : -1;
      sc -= 3 * neighbors.filter((n) => n.cuisine === r.cuisine).length;
      sc -= 1 * otherDinnerCuisines.filter((c) => c === r.cuisine).length;
    }
    if (slot === 'breakfast' && !isWorkday(date) && r.cook) sc += 1.5;
    return { r, sc };
  });
  scored.sort((a, b) => b.sc - a.sc);
  return scored.slice(0, limit).map((x) => x.r.id);
}
export function leftoverOption(doc, wid, key) {
  if (keySlot(key) !== 'lunchbox') return null;
  const prevKey = slotKey(addDays(keyDate(key), -1), 'dinner');
  if (weekStartOf(keyDate(prevKey)) !== wid) return null;
  const prev = weekMeals(doc, wid).find((m) => m.key === prevKey);
  return prev?.kind === 'recipe' && prev.recipe?.lunchbox?.ok ? { link: prevKey, recipe: prev.recipe } : null;
}

// ---------------------------------------------------------------- Mutationen
export function toggleCheck(doc, wid, n, id, qty, now) {
  const k = checkKey(wid, n, id);
  const cur = doc.checks[k];
  const isChecked = !!cur?.v && (cur.qty ?? 0) + EPS >= qty;
  doc.checks[k] = { v: !isChecked, qty, t: now };
}
export function setPantry(doc, id, v, now) { doc.pantry[id] = { v: !!v, t: now }; }
export function togglePrep(doc, id, now) { doc.prep[id] = { v: !doc.prep[id]?.v, t: now }; }
export function addSnack(doc, sn, now) {
  const id = newId('sn');
  doc.snacks[id] = { weekId: weekStartOf(sn.date), date: sn.date, person: sn.person, recipeId: sn.recipeId, deleted: false, t: now };
  return id;
}
export function removeSnack(doc, id, now) { if (doc.snacks[id]) doc.snacks[id] = { ...doc.snacks[id], deleted: true, t: now }; }
export function addManual(doc, wid, trip, name, qty, now) {
  const id = newId('m');
  doc.manual[id] = { weekId: wid, trip, name, qty, checked: false, deleted: false, t: now };
  return id;
}
export function toggleManual(doc, id, now) { const m = doc.manual[id]; if (m) doc.manual[id] = { ...m, checked: !m.checked, t: now }; }
export function removeManual(doc, id, now) { const m = doc.manual[id]; if (m) doc.manual[id] = { ...m, deleted: true, t: now }; }
export function setFavorite(doc, id, v, now) { doc.favorites[id] = { v: !!v, t: now }; }
export function setRating(doc, id, v, now) { doc.ratings[id] = { v, t: now }; }
export function setSettings(doc, patch, now) {
  const cur = settingsOf(doc);
  const next = { ...cur, ...patch, persons: { A: { ...cur.persons.A, ...(patch.persons?.A || {}) }, B: { ...cur.persons.B, ...(patch.persons?.B || {}) } } };
  doc.settings = { ...next, t: now };
}
export function saveCustomRecipe(doc, recipe, now, newIngredients = []) {
  for (const ing of newIngredients) doc.customIngredients[ing.id] = { item: ing, t: now };
  const id = recipe.id || newId('r');
  doc.customRecipes[id] = { recipe: { ...recipe, id }, deleted: false, t: now };
  return id;
}
export function deleteRecipe(doc, id, now) { doc.customRecipes[id] = { deleted: true, t: now }; }

// ---------------------------------------------------------------- Synchronisierung: Zusammenführen
// Jeder veränderliche Eintrag trägt einen Zeitstempel t. Beim Zusammenführen gewinnt
// pro Eintrag der neuere Stand (Last-Writer-Wins), Objekte ohne t werden rekursiv
// gemischt. Das Ergebnis ist unabhängig von der Reihenfolge.
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
const isStamped = (x) => isObj(x) && typeof x.t === 'number';
export function mergeDocs(a, b) {
  if (a === undefined) return b;
  if (b === undefined) return a;
  if (isStamped(a) || isStamped(b)) {
    const ta = isStamped(a) ? a.t : -1; const tb = isStamped(b) ? b.t : -1;
    if (ta !== tb) return ta > tb ? a : b;
    return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
  }
  if (isObj(a) && isObj(b)) {
    const out = {};
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) out[k] = mergeDocs(a[k], b[k]);
    return out;
  }
  return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
}

// ---------------------------------------------------------------- Mengen formatieren
const FRAC = { 0.25: '¼', 0.5: '½', 0.75: '¾' };
function quarters(x) {
  const q = Math.round(x * 4) / 4;
  const whole = Math.floor(q); const frac = +(q - whole).toFixed(2);
  if (!frac) return String(whole || (x > 0 ? '¼' : 0));
  return whole ? `${whole}${FRAC[frac]}` : FRAC[frac];
}
const unitWord = (unit, v) => (unit === 'Scheibe' ? (v > 1 ? 'Scheiben' : 'Scheibe') : unit);
export function roundShop(amount, unit) {
  if (amount <= EPS) return 0;
  if (unit === 'g' || unit === 'ml') {
    const step = amount >= 100 ? 10 : amount >= 20 ? 5 : 1;
    return Math.ceil(amount / step - EPS) * step;
  }
  return Math.ceil(amount * 2 - EPS) / 2;
}
export function fmtQty(amount, unit, shop = false) {
  if (unit === 'g' || unit === 'ml') {
    let v = shop ? roundShop(amount, unit) : amount >= 50 ? Math.round(amount / 5) * 5 : Math.max(1, Math.round(amount));
    if (v >= 1000) return `${(v / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 })} ${unit === 'g' ? 'kg' : 'l'}`;
    return `${v} ${unit}`;
  }
  const v = shop ? roundShop(amount, unit) : amount;
  return `${quarters(v)} ${unitWord(unit, v)}`;
}
export function fmtBuy(item) {
  if (!item.pack || !item.packs) return '';
  return item.packs === 1 && item.pack.size === 1 ? '' : `${item.packs} × ${item.pack.label}`;
}

// ---------------------------------------------------------------- Teilen
export function recipeText(doc, r, portions = r.servings) {
  const scale = portions / r.servings;
  const lines = [`${r.emoji} ${r.name}`, `⏱ ${r.time} Min. · ${fmtPortions(portions)}`, '', 'Zutaten:'];
  for (const [id, amt] of r.ing) { const i = ingredient(doc, id); lines.push(`• ${fmtQty(amt * scale, i.unit)} ${i.name}`); }
  lines.push('', 'Zubereitung:');
  r.steps.forEach((st, idx) => lines.push(`${idx + 1}. ${st}`));
  if (r.prep) lines.push('', `Vorbereitung: ${r.prep}`);
  if (r.lunchbox?.ok) lines.push(`Lunchbox: ${r.lunchbox.note || 'geeignet'}`);
  return lines.join('\n');
}
export const fmtPortions = (p) => `${quarters(p)} ${p > 1 ? 'Portionen' : 'Portion'}`;

export function weekText(doc, wid) {
  const s = settingsOf(doc);
  const meals = weekMeals(doc, wid);
  const lines = [`🗓 Unser Wochenplan ${fmtDate(wid, { day: 'numeric', month: 'numeric' })}–${fmtDate(addDays(wid, 6), { day: 'numeric', month: 'numeric' })}`];
  for (const date of weekDates(wid)) {
    lines.push('', `${DAY_LONG[weekdayIdx(date)]}, ${fmtDate(date, { day: 'numeric', month: 'numeric' })}`);
    for (const m of meals.filter((x) => x.date === date)) {
      const label = m.slot === 'lunchbox' ? `Lunchbox ${s.persons.B.name}` : m.slot === 'breakfast' ? `Frühstück ${s.persons.A.name}` : SLOT_LABEL[m.slot];
      const name = m.kind === 'leftover' ? (m.broken ? '– fehlt –' : `Reste: ${m.recipe.name}`) : m.recipe ? m.recipe.name : '–';
      lines.push(`• ${label}: ${name}`);
    }
  }
  return lines.join('\n');
}

export function shoppingText(doc, wid, n) {
  const trip = shopping(doc, wid).trips[n - 1];
  const lines = [`🛒 Einkauf ${n} – ${fmtDayLong(trip.date)}`];
  let cat = null;
  for (const it of trip.items) {
    if (it.cat !== cat) { cat = it.cat; lines.push('', CATEGORIES.find((c) => c.id === cat)?.name || 'Sonstiges'); }
    const buy = fmtBuy(it);
    lines.push(`${it.checked ? '☑' : '☐'} ${it.name} – ${fmtQty(it.need, it.unit, true)}${buy ? ` (${buy})` : ''}`);
  }
  if (trip.manual.length) { lines.push('', 'Sonstiges'); for (const m of trip.manual) lines.push(`${m.checked ? '☑' : '☐'} ${m.name}${m.qty ? ` – ${m.qty}` : ''}`); }
  return lines.join('\n');
}

export function encodeShare(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decodeShare(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
}
export function weekPayload(doc, wid) {
  const a = effectiveAssignments(doc, wid);
  const custom = {};
  const ingredients = {};
  for (const v of Object.values(a)) {
    if (v.recipeId && !isBuiltIn(v.recipeId)) {
      const r = getRecipe(doc, v.recipeId);
      if (r) { custom[r.id] = r; for (const [id] of r.ing) if (doc.customIngredients[id]) ingredients[id] = doc.customIngredients[id].item; }
    }
  }
  return { v: 1, type: 'week', wid, a, recipes: custom, ingredients };
}
export function recipePayload(doc, r) {
  const ingredients = {};
  for (const [id] of r.ing) if (doc.customIngredients?.[id]) ingredients[id] = doc.customIngredients[id].item;
  return { v: 1, type: 'recipe', recipe: r, ingredients };
}
export function importPayload(doc, p, now) {
  for (const [id, item] of Object.entries(p.ingredients || {})) if (!ING_MAP[id]) doc.customIngredients[id] = { item, t: now };
  if (p.type === 'recipe') {
    const r = normalizeRecipe(p.recipe);
    const id = isBuiltIn(r.id) ? r.id : r.id || newId('r');
    if (blockReason(doc, r) === 'enthält Fleisch') throw new Error('Rezept enthält Fleisch');
    doc.customRecipes[id] = { recipe: { ...r, id }, deleted: false, t: now };
    return id;
  }
  if (p.type === 'week') {
    for (const [id, r] of Object.entries(p.recipes || {})) doc.customRecipes[id] = { recipe: normalizeRecipe(r), deleted: false, t: now };
    for (const [key, v] of Object.entries(p.a || {})) setSlot(doc, p.wid, key, v, now);
    if (!doc.weeks[p.wid].base) doc.weeks[p.wid].base = { t: 0, seed: 'import', a: {} };
    return p.wid;
  }
  throw new Error('Unbekannter Link');
}
