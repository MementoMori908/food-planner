// Mahlzeit! – Rückblick im Stil von „Wrapped“ (Statistik ohne DOM, testbar)
// Alles wird aus dem Wochenplan abgeleitet: Was geplant und bis heute gegessen wurde, zählt.
import * as C from './core.js';
import { CUISINES } from './data.js';

const PERSONAS = {
  italienisch: ['Pasta-Poeten', 'Ihr habt öfter „Buon appetito“ gesagt als „Guten Appetit“.'],
  asiatisch: ['Wok-Akrobaten', 'Sojasauce ist bei euch kein Gewürz, sondern eine Haltung.'],
  indisch: ['Curry-Connaisseure', 'Garam Masala riecht bei euch nach Zuhause.'],
  griechisch: ['Feta-Fanatiker', 'Oregano, Oliven, Sonne – auch im deutschen Winter.'],
  orientalisch: ['Gewürz-Nomaden', 'Kreuzkümmel ist euer Kompass.'],
  mexikanisch: ['Bohnen-Bandidos', 'Limette drauf, fertig. Ihr wisst, wie es geht.'],
  skandinavisch: ['Dill-Dynastie', 'Hygge auf dem Teller, Lachs im Herzen.'],
  mediterran: ['Küsten-Köche', 'Olivenöl fließt bei euch in Strömen.'],
  spanisch: ['Paella-Partisanen', 'Mañana kochen? Nein – heute.'],
  deutsch: ['Kartoffel-Kenner', 'Ehrliche Küche, kein Schnickschnack.'],
  international: ['Weltenbummler', 'Ihr lasst euch auf keine Küche festlegen.'],
};

export function periodFor(kind, today) {
  if (kind === 'jahr') return { from: `${today.slice(0, 4)}-01-01`, to: today, label: `Euer Jahr ${today.slice(0, 4)}` };
  if (kind === 'monat') return { from: C.addDays(today, -29), to: today, label: 'Eure letzten 30 Tage' };
  return { from: '2000-01-01', to: today, label: 'Euer Rückblick' };
}

export function wrappedStats(doc, { from, to }) {
  const dinnerCount = {}; const cuisineCount = {}; const recipeSet = new Set(); const ingG = {}; const weekdayDinners = [0, 0, 0, 0, 0, 0, 0];
  let meals = 0; let dinners = 0; let elaborate = 0; let leftovers = 0; let minutes = 0; let snacks = 0;
  const dates = new Set();
  for (const wid of Object.keys(doc.weeks || {}).sort()) {
    if (C.addDays(wid, 6) < from || wid > to) continue;
    for (const m of C.weekMeals(doc, wid)) {
      if (m.date < from || m.date > to) continue;
      if (m.kind === 'leftover' && !m.broken) { leftovers++; meals++; continue; }
      if (m.kind !== 'recipe' || !m.recipe) continue;
      const r = m.recipe;
      meals++; recipeSet.add(r.id); dates.add(m.date); minutes += r.active || 0;
      if (m.slot === 'dinner') {
        dinners++; dinnerCount[r.id] = (dinnerCount[r.id] || 0) + 1;
        cuisineCount[r.cuisine] = (cuisineCount[r.cuisine] || 0) + 1;
        if (r.effort === 'aufwendig') elaborate++;
        weekdayDinners[C.weekdayIdx(m.date)] += r.active || 0;
      }
      const scale = m.portions / r.servings;
      for (const [id, amt] of r.ing) {
        const ing = C.ingredient(doc, id);
        if (ing.have || (ing.unit !== 'g' && ing.unit !== 'ml')) continue;
        ingG[id] = (ingG[id] || 0) + amt * scale;
      }
    }
    for (const sn of C.weekSnacks(doc, wid)) if (sn.date >= from && sn.date <= to) snacks++;
  }
  const recipes = C.allRecipes(doc);
  const topDinners = Object.entries(dinnerCount).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => ({ recipe: recipes.get(id), n })).filter((x) => x.recipe);
  const cuisines = Object.entries(cuisineCount).sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ id, name: CUISINES[id]?.name || id, color: CUISINES[id]?.color || '#888', n, pct: dinners ? Math.round((n / dinners) * 100) : 0 }));
  const topIng = Object.entries(ingG).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, amount]) => ({ ing: C.ingredient(doc, id), amount }));
  const rated = [...recipeSet].map((id) => ({ recipe: recipes.get(id), rating: C.ratingOf(doc, id) })).filter((x) => x.recipe && x.rating).sort((a, b) => b.rating - a.rating);
  const topCuisine = cuisines[0]?.id || 'international';
  const [persona, personaLine] = PERSONAS[topCuisine] || PERSONAS.international;
  const busiestDay = weekdayDinners.indexOf(Math.max(...weekdayDinners));
  return {
    from, to, days: dates.size, meals, dinners, elaborate, leftovers, snacks, minutes,
    distinctRecipes: recipeSet.size, totalRecipes: recipes.size, topDinners, cuisines, topIng,
    bestRated: rated[0] || null, favorites: Object.values(doc.favorites || {}).filter((f) => f.v).length,
    persona, personaLine, busiestDay: dinners ? C.DAY_LONG[busiestDay] : null,
  };
}

// Beispieldaten: ein simulierter Verlauf von 16 Wochen, damit man den Rückblick schon jetzt ausprobieren kann.
// Wird nur im Arbeitsspeicher erzeugt und nie gespeichert.
export function demoDoc(doc, today) {
  const d = JSON.parse(JSON.stringify(doc));
  d.weeks = {}; d.snacks = {}; d.ratings = {}; d.favorites = {}; d.seedSalt = `demo-${today}`;
  const cw = C.weekStartOf(today);
  for (let w = 16; w >= 0; w--) C.ensureWeek(d, C.addDays(cw, -7 * w));
  const rng = C.rngFrom(`demo-ratings-${today}`);
  for (const id of new Set(Object.values(d.weeks).flatMap((w) => Object.values(w.base.a).map((a) => a.recipeId).filter(Boolean)))) {
    if (rng() < 0.4) d.ratings[id] = { v: 3 + Math.floor(rng() * 3), t: 1 };
    if (rng() < 0.12) d.favorites[id] = { v: true, t: 1 };
  }
  return d;
}

export function shareText(s, label) {
  const lines = [`✨ ${label} mit Mahlzeit!`, '', `🍽 ${s.meals} Mahlzeiten, ${s.distinctRecipes} verschiedene Rezepte`, `🔥 ${s.elaborate} Kochabende, ${Math.round(s.minutes / 60)} Stunden am Herd`, `🥡 ${s.leftovers} Lunchboxen aus Resten`];
  if (s.topDinners[0]) lines.push(`🏆 Lieblingsgericht: ${s.topDinners[0].recipe.name} (${s.topDinners[0].n}×)`);
  if (s.cuisines[0]) lines.push(`🌍 Top-Küche: ${s.cuisines[0].name} (${s.cuisines[0].pct} %)`);
  lines.push(`🎭 Wir sind: ${s.persona}`);
  return lines.join('\n');
}
