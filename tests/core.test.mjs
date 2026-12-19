// Automatisierte Tests: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../core.js';
import { RECIPES, INGREDIENTS } from '../data.js';

const WID = '2026-12-21'; // ein Montag
const ING = Object.fromEntries(INGREDIENTS.map((i) => [i.id, i]));

function freshDoc() {
  const doc = C.emptyDoc('test-salt');
  C.ensureWeek(doc, WID);
  return doc;
}
const needOf = (doc, n, id) => {
  const trip = C.shopping(doc, WID).trips[n - 1];
  const it = [...trip.items, ...trip.haveItems, ...trip.covered].find((i) => i.id === id);
  return it ? it.need : 0;
};
const allShopIds = (doc) => new Set(C.shopping(doc, WID).trips.flatMap((t) => [...t.items, ...t.haveItems].map((i) => i.id)));

test('Datenbasis: mind. 30 vollständige Rezepte, gültige Zutaten', () => {
  assert.ok(RECIPES.length >= 30, `nur ${RECIPES.length} Rezepte`);
  const ids = new Set();
  for (const r of RECIPES) {
    assert.ok(!ids.has(r.id), `doppelte ID ${r.id}`); ids.add(r.id);
    assert.ok(r.ing.length > 0 && r.steps.length > 0, `${r.id} unvollständig`);
    for (const [id, amt] of r.ing) {
      assert.ok(ING[id], `${r.id}: unbekannte Zutat ${id}`);
      assert.ok(amt > 0, `${r.id}: Menge fehlt bei ${id}`);
    }
    assert.ok(!/suppe/i.test(r.name), `${r.id} ist eine Suppe`);
  }
  for (const t of ['fruehstueck', 'mittag', 'abend', 'snack', 'lunchbox']) assert.ok(RECIPES.some((r) => r.types.includes(t)), t);
});

test('12: Keine verbotenen Lebensmittel (Fleisch, Muscheln)', () => {
  const doc = C.emptyDoc('x');
  for (const r of RECIPES) assert.equal(C.blockReason(doc, r), null, `${r.id} fälschlich blockiert`);
  const huhn = C.normalizeRecipe({ id: 'c1', name: 'Hähnchen-Curry', types: ['abend'], ing: [['reis', 100]], steps: ['x'], servings: 2 });
  const muschel = C.normalizeRecipe({ id: 'c2', name: 'Pasta del Mar', types: ['abend'], ing: [['nudeln', 100], ['m1', 200]], steps: ['x'], servings: 2 });
  doc.customIngredients.m1 = { item: { id: 'm1', name: 'Miesmuscheln', unit: 'g', cat: 'fisch', pack: null, keep: 1 }, t: 1 };
  assert.equal(C.blockReason(doc, huhn), 'enthält Fleisch');
  assert.match(C.blockReason(doc, muschel), /Muscheln/);
  doc.customRecipes.c1 = { recipe: huhn, t: 5 };
  doc.customRecipes.c2 = { recipe: muschel, t: 5 };
  for (let w = 0; w < 6; w++) {
    const wid = C.addDays(WID, 7 * w);
    C.ensureWeek(doc, wid);
    for (const m of C.weekMeals(doc, wid)) {
      if (m.recipe) assert.equal(C.blockReason(doc, m.recipe), null, `${m.key}: ${m.recipe.name}`);
    }
    assert.ok(!C.swapCandidates(doc, wid, `${wid}|dinner`, 99).some((id) => id === 'c1' || id === 'c2'));
  }
});

test('Planregeln (50 zufällige Haushalte): Kochabende, Abwechslung, Frühstück ohne Kochen', () => {
 for (let seed = 0; seed < 50; seed++) {
  const doc = C.emptyDoc(`seed${seed}`);
  C.ensureWeek(doc, WID);
  const meals = C.weekMeals(doc, WID);
  const dinners = meals.filter((m) => m.slot === 'dinner');
  assert.equal(dinners.length, 7);
  assert.equal(dinners.filter((m) => m.recipe.effort === 'aufwendig').length, 3);
  for (let i = 1; i < 7; i++) assert.notEqual(dinners[i].recipeId, dinners[i - 1].recipeId);
  assert.equal(new Set(dinners.map((m) => m.recipeId)).size, 7, 'Abendessen in einer Woche doppelt');
  for (const m of meals.filter((x) => x.slot === 'breakfast' && C.isWorkday(x.date))) {
    assert.equal(m.recipe.cook, false); assert.ok(m.recipe.active <= 5);
  }
  for (const m of meals.filter((x) => x.slot === 'lunch')) assert.ok(m.recipe.time <= 15, m.recipe.name);
  const lbs = meals.filter((m) => m.slot === 'lunchbox');
  assert.equal(lbs.length, 5);
  assert.equal(lbs[0].kind, 'recipe', 'Montags-Lunchbox muss eigenständig sein');
  for (const lb of lbs) assert.ok(lb.recipe && !lb.broken, `${lb.key} ohne Gericht`);
  const cuis = dinners.map((m) => m.recipe.cuisine);
  for (let i = 1; i < 7; i++) assert.notEqual(cuis[i], cuis[i - 1], `gleiche Küche an zwei Abenden (${seed})`);
 }
});

test('6: Frühstück nur für Person A', () => {
  const doc = freshDoc();
  const bf = C.weekMeals(doc, WID).filter((m) => m.slot === 'breakfast');
  assert.equal(bf.length, 7);
  for (const m of bf) { assert.deepEqual(m.persons, ['A']); assert.equal(m.portions, 1); }
  const before = C.weekNeeds(doc, WID).filter((n) => n.key.endsWith('|breakfast'));
  C.setSettings(doc, { persons: { B: { factor: 1.5 } } }, 10);
  const after = C.weekNeeds(doc, WID).filter((n) => n.key.endsWith('|breakfast'));
  assert.deepEqual(after, before, 'Portionsfaktor B darf Frühstück nicht verändern');
});

test('7: Einkaufsmengen = tatsächliche Portionen, Reste nur einmal gezählt', () => {
  const doc = freshDoc();
  const s = C.settingsOf(doc);
  const meals = C.weekMeals(doc, WID);
  const withLb = meals.find((m) => m.slot === 'dinner' && m.dependents.length > 0);
  assert.ok(withLb, 'kein Abendessen mit Lunchbox-Resten');
  assert.equal(withLb.portions, s.persons.A.factor + 2 * s.persons.B.factor);
  for (const m of meals.filter((x) => x.kind === 'leftover')) assert.equal(m.portions, 0);
  // Summe aller Bedarfe je Zutat stimmt mit Einkauf 1 + 2 überein
  const expected = {};
  for (const m of meals) {
    if (m.kind !== 'recipe' || !m.recipe) continue;
    for (const [id, amt] of m.recipe.ing) expected[id] = (expected[id] || 0) + (amt * m.portions) / m.recipe.servings;
  }
  const list = C.shopping(doc, WID);
  for (const [id, amt] of Object.entries(expected)) {
    const raw = list.trips.reduce((sum, t) => sum + ([...t.items, ...t.haveItems, ...t.covered].find((i) => i.id === id)?.raw || 0), 0);
    assert.ok(Math.abs(raw - amt) < 1e-6, `${id}: ${raw} statt ${amt}`);
  }
});

test('1–3: Abendessen ersetzen aktualisiert die Einkaufsliste', () => {
  const doc = freshDoc();
  const meals = C.weekMeals(doc, WID);
  const target = meals.find((m) => m.slot === 'dinner' && m.date === C.addDays(WID, 5)); // Samstag -> Einkauf 2
  const oldR = target.recipe;
  const others = new Set(meals.filter((m) => m.key !== target.key && m.recipe && m.kind === 'recipe').flatMap((m) => m.recipe.ing.map(([id]) => id)));
  const exclusiveOld = oldR.ing.map(([id]) => id).filter((id) => !others.has(id) && !ING[id].have);
  const candId = C.swapCandidates(doc, WID, target.key)[0];
  const newR = C.getRecipe(doc, candId);
  C.setSlot(doc, WID, target.key, { kind: 'recipe', recipeId: candId }, 100);
  const after = C.weekMeals(doc, WID).find((m) => m.key === target.key);
  assert.equal(after.recipeId, candId);
  const ids = allShopIds(doc);
  for (const id of exclusiveOld) {
    if (newR.ing.some(([x]) => x === id)) continue;
    assert.ok(!ids.has(id), `${id} vom alten Rezept steht noch auf der Liste`);
  }
  for (const [id] of newR.ing) {
    const ing = ING[id];
    if (ing.have) continue;
    const trip = ing.shelf ? 1 : 2;
    assert.ok(needOf(doc, trip, id) > 0 || C.shopping(doc, WID).trips[1].covered.some((c) => c.id === id), `${id} fehlt in Einkauf ${trip}`);
  }
  // andere Mahlzeiten unverändert
  const before = Object.fromEntries(meals.map((m) => [m.key, m.recipeId]));
  for (const m of C.weekMeals(doc, WID)) if (m.key !== target.key) assert.equal(m.recipeId, before[m.key]);
});

test('4: Abhängige Lunchbox übernimmt das neue Abendessen', () => {
  const doc = freshDoc();
  const dinner = C.weekMeals(doc, WID).find((m) => m.slot === 'dinner' && m.dependents.length);
  const lbKey = dinner.dependents[0];
  const cands = C.swapCandidates(doc, WID, dinner.key, 50);
  assert.ok(cands.length > 3);
  for (const id of cands) assert.ok(C.getRecipe(doc, id).lunchbox.ok, `${id} nicht lunchboxgeeignet`);
  C.setSlot(doc, WID, dinner.key, { kind: 'recipe', recipeId: cands[0] }, 100);
  const meals = C.weekMeals(doc, WID);
  const lb = meals.find((m) => m.key === lbKey);
  assert.equal(lb.kind, 'leftover');
  assert.equal(lb.recipe.id, cands[0]);
  assert.equal(meals.find((m) => m.key === dinner.key).portions, dinner.portions);
});

test('5: Eigenständige Lunchbox unabhängig austauschbar', () => {
  const doc = freshDoc();
  const meals = C.weekMeals(doc, WID);
  const lb = meals.find((m) => m.slot === 'lunchbox' && m.kind === 'recipe');
  const cand = C.swapCandidates(doc, WID, lb.key)[0];
  C.setSlot(doc, WID, lb.key, { kind: 'recipe', recipeId: cand }, 100);
  const after = C.weekMeals(doc, WID);
  for (const m of after) {
    const b = meals.find((x) => x.key === m.key);
    if (m.key === lb.key) assert.equal(m.recipeId, cand);
    else { assert.equal(m.recipeId, b.recipeId); assert.equal(m.portions, b.portions); }
  }
  // Reste-Lunchbox auf eigenes Gericht umstellen -> Abendessen kocht weniger
  const left = after.find((m) => m.kind === 'leftover');
  const src = after.find((m) => m.key === left.link);
  C.setSlot(doc, WID, left.key, { kind: 'recipe', recipeId: cand }, 200);
  const src2 = C.weekMeals(doc, WID).find((m) => m.key === src.key);
  assert.ok(Math.abs(src2.portions - (src.portions - C.settingsOf(doc).persons.B.factor)) < 1e-9);
});

test('8: Abgehakter Artikel bleibt abgehakt, Mengenänderung wird erkannt', () => {
  const doc = freshDoc();
  const item = C.shopping(doc, WID).trips[0].items[0];
  C.toggleCheck(doc, WID, 1, item.id, item.shownNeed, 50);
  const again = C.shopping(doc, WID).trips[0].items.find((i) => i.id === item.id);
  assert.equal(again.checked, true);
  assert.equal(C.shopping(doc, WID).trips[0].done, 1);
  // Menge erhöhen: Snack mit derselben Zutat einplanen
  const snack = RECIPES.find((r) => r.types.includes('snack') && r.ing.some(([id]) => id === item.id));
  if (snack) {
    C.addSnack(doc, { date: WID, person: 'A', recipeId: snack.id }, 60);
    const changed = C.shopping(doc, WID).trips[0].items.find((i) => i.id === item.id);
    if (changed.shownNeed > item.shownNeed) { assert.equal(changed.checked, false); assert.equal(changed.qtyChanged, true); }
  }
});

test('Einkauf 2 berücksichtigt Packungsreste aus Einkauf 1, Vorräte nur in Einkauf 1', () => {
  const doc = freshDoc();
  const list = C.shopping(doc, WID);
  for (const it of [...list.trips[1].items, ...list.trips[1].haveItems]) assert.equal(ING[it.id]?.shelf ?? false, false, `${it.id} gehört in Einkauf 1`);
  // gezielter Fall: Feta Mo (50 g) und Fr (150 g) -> 1 Packung reicht
  const d = C.emptyDoc('f');
  d.weeks[WID] = { o: {}, base: { t: 1, a: {
    [`${WID}|dinner`]: { kind: 'recipe', recipeId: 'b_shakshuka' },
    [`${C.addDays(WID, 4)}|dinner`]: { kind: 'recipe', recipeId: 'd_griechofen' },
  } } };
  const sh = C.shopping(d, WID);
  const f1 = sh.trips[0].items.find((i) => i.id === 'feta');
  const f2 = [...sh.trips[1].items, ...sh.trips[1].covered].find((i) => i.id === 'feta');
  assert.equal(f1.packs, 1);
  assert.ok(f2.need < f2.raw, 'Rest aus Einkauf 1 nicht berücksichtigt');
});

test('Feta-Beispiel: zwei Rezepte mit 350 g werden zu einem Posten', () => {
  const d = C.emptyDoc('f');
  d.settings.persons.A.factor = 1; d.settings.persons.B.factor = 1;
  d.settings.persons.B.lunchbox = false;
  d.weeks[WID] = { o: {}, base: { t: 1, a: {
    [`${WID}|dinner`]: { kind: 'recipe', recipeId: 'd_griechofen' }, // 150 g
    [`${C.addDays(WID, 1)}|dinner`]: { kind: 'recipe', recipeId: 'd_paprikagefuellt' }, // 120 g
    [`${C.addDays(WID, 2)}|lunch`]: { kind: 'recipe', recipeId: 'l_bauernsalat' }, // 50 g
    [`${C.addDays(WID, 2)}|breakfast`]: { kind: 'recipe', recipeId: 'b_omelett' }, // 30 g
  } } };
  const fetas = C.shopping(d, WID).trips[0].items.filter((i) => i.id === 'feta');
  assert.equal(fetas.length, 1);
  assert.equal(fetas[0].need, 350);
  assert.equal(fetas[0].packs, 2);
});

test('9: Geteilter Plan enthält die aktuelle Auswahl', () => {
  const doc = freshDoc();
  const dinner = C.weekMeals(doc, WID).find((m) => m.slot === 'dinner');
  const cand = C.swapCandidates(doc, WID, dinner.key)[0];
  C.setSlot(doc, WID, dinner.key, { kind: 'recipe', recipeId: cand }, 100);
  const text = C.weekText(doc, WID);
  assert.ok(text.includes(C.getRecipe(doc, cand).name));
  const payload = C.decodeShare(C.encodeShare(C.weekPayload(doc, WID)));
  assert.equal(payload.a[dinner.key].recipeId, cand);
  const other = C.emptyDoc('other');
  C.importPayload(other, payload, 500);
  assert.equal(C.effectiveAssignments(other, WID)[dinner.key].recipeId, cand);
  const shareText = C.shoppingText(doc, WID, 1);
  assert.ok(shareText.startsWith('🛒 Einkauf 1'));
  const r = C.getRecipe(doc, cand);
  assert.equal(C.decodeShare(C.encodeShare(C.recipePayload(doc, r))).recipe.name, r.name);
});

test('10: Wochenwechsel nach Berliner Zeit', () => {
  // Sonntag 23:30 UTC = Montag 00:30 in Berlin (Winterzeit)
  assert.equal(C.todayBerlin(new Date('2026-12-27T23:30:00Z')), '2026-12-28');
  assert.equal(C.weekStartOf('2026-12-28'), '2026-12-28');
  assert.equal(C.weekStartOf('2026-12-27'), '2026-12-21');
  // Sommerzeit: 22:30 UTC = 00:30 Berlin
  assert.equal(C.todayBerlin(new Date('2026-06-28T22:30:00Z')), '2026-06-29');
  assert.equal(C.weekStartOf('2026-03-29'), '2026-03-23'); // Zeitumstellung
  assert.equal(C.weekStartOf('2027-01-01'), '2026-12-28'); // Jahreswechsel
  assert.equal(C.weekdayIdx('2026-12-19'), 5);
});

test('11: Alte Wochen bleiben, Hauptgerichte pausieren ca. 3 Wochen', () => {
  const doc = C.emptyDoc('hist');
  const wids = [0, 1, 2, 3].map((w) => C.addDays(WID, 7 * w));
  for (const wid of wids) C.ensureWeek(doc, wid);
  assert.deepEqual(Object.keys(doc.weeks).sort(), wids);
  const dinnerIds = (wid) => C.weekMeals(doc, wid).filter((m) => m.slot === 'dinner').map((m) => m.recipeId);
  const w0 = dinnerIds(wids[0]); const w1 = dinnerIds(wids[1]); const w2 = dinnerIds(wids[2]);
  const repeats = w1.filter((id) => w0.includes(id)).length + w2.filter((id) => w0.includes(id) || w1.includes(id)).length;
  assert.ok(repeats <= 1, `${repeats} Wiederholungen innerhalb von 3 Wochen`);
  // Neuplanen einer Woche verändert alte Wochen nicht
  const before = JSON.stringify(doc.weeks[wids[0]]);
  C.regenerateWeek(doc, wids[3], 999);
  assert.equal(JSON.stringify(doc.weeks[wids[0]]), before);
});

test('14: Speichern und Laden ohne Datenverlust', () => {
  const doc = freshDoc();
  const k = `${WID}|dinner`;
  const cand = C.swapCandidates(doc, WID, k)[0];
  C.setSlot(doc, WID, k, { kind: 'recipe', recipeId: cand }, 77);
  C.setFavorite(doc, cand, true, 78);
  const restored = C.normalizeDoc(JSON.parse(JSON.stringify(doc)));
  assert.deepEqual(C.effectiveAssignments(restored, WID), C.effectiveAssignments(doc, WID));
  assert.equal(C.isFavorite(restored, cand), true);
  assert.equal(C.ensureWeek(restored, WID), false, 'Woche darf nicht neu generiert werden');
});

test('15: Zusammenführen lokaler und Cloud-Daten', () => {
  const base = freshDoc();
  const phoneA = JSON.parse(JSON.stringify(base));
  const phoneB = JSON.parse(JSON.stringify(base));
  const k = `${WID}|dinner`;
  const cand = C.swapCandidates(phoneA, WID, k)[0];
  C.setSlot(phoneA, WID, k, { kind: 'recipe', recipeId: cand }, 1000);
  const stillNeeded = new Set(C.shopping(phoneA, WID).trips[0].items.map((i) => i.id));
  const item = C.shopping(phoneB, WID).trips[0].items.find((i) => stillNeeded.has(i.id));
  C.toggleCheck(phoneB, WID, 1, item.id, item.shownNeed, 1001);
  const m1 = C.mergeDocs(phoneA, phoneB);
  const m2 = C.mergeDocs(phoneB, phoneA);
  assert.deepEqual(m1, m2, 'Zusammenführen muss reihenfolgeunabhängig sein');
  assert.deepEqual(C.mergeDocs(m1, m1), m1);
  assert.equal(C.effectiveAssignments(m1, WID)[k].recipeId, cand);
  assert.equal(C.shopping(m1, WID).trips[0].items.find((i) => i.id === item.id).checked, true);
  // Neuere Änderung gewinnt
  const later = JSON.parse(JSON.stringify(m1));
  C.toggleCheck(later, WID, 1, item.id, item.shownNeed, 2000);
  assert.equal(C.shopping(C.mergeDocs(m1, later), WID).trips[0].items.find((i) => i.id === item.id).checked, false);
});

test('Vorbereitung: Lunchbox-Aufgabe am Vorabend', () => {
  const doc = freshDoc();
  const lb = C.weekMeals(doc, WID).find((m) => m.slot === 'lunchbox' && m.kind === 'leftover');
  const tasks = C.prepTasks(doc, C.addDays(lb.date, -1));
  const t = tasks.find((x) => x.id.endsWith('|lb'));
  assert.ok(t && t.title.includes('Reste'));
  C.togglePrep(doc, t.id, 5);
  assert.equal(C.prepTasks(doc, C.addDays(lb.date, -1)).find((x) => x.id === t.id).done, true);
});

test('Mengenformatierung', () => {
  assert.equal(C.fmtQty(0.5, 'Stk'), '½ Stk');
  assert.equal(C.fmtQty(1.25, 'Stk'), '1¼ Stk');
  assert.equal(C.fmtQty(1234, 'g', true), '1,24 kg');
  assert.equal(C.fmtQty(352, 'g', true), '360 g');
  assert.equal(C.fmtQty(2, 'Scheibe'), '2 Scheiben');
});

test('Zusatzrezepte (recipes-extra.json) sind gültig und regelkonform', async () => {
  const { readFile } = await import('node:fs/promises');
  const extra = JSON.parse(await readFile(new URL('../recipes-extra.json', import.meta.url), 'utf8'));
  const before = RECIPES.length;
  const n = C.registerExtras(extra);
  assert.equal(n, extra.recipes.length);
  assert.equal(C.registerExtras(extra), 0, 'doppelte Registrierung');
  assert.equal(RECIPES.length, before + n);
  const doc = C.emptyDoc('extra');
  for (const r of extra.recipes) {
    const rr = C.getRecipe(doc, r.id);
    assert.ok(rr, r.id);
    assert.equal(C.blockReason(doc, rr), null, `${r.id} blockiert`);
    assert.ok(!/suppe/i.test(rr.name));
    assert.ok(rr.steps.length >= 2 && rr.ing.length >= 2, `${r.id} unvollständig`);
    for (const [id, amt] of rr.ing) { assert.ok(C.ingredient(doc, id).name !== id, `${r.id}: unbekannte Zutat ${id}`); assert.ok(amt > 0); }
    if (rr.types.includes('mittag')) assert.ok(rr.time <= 15, `${r.id} zu lang fürs Mittag`);
    if (rr.types.includes('fruehstueck') && !rr.cook) assert.ok(rr.active <= 5, `${r.id} Frühstück zu lang`);
  }
  for (let seed = 0; seed < 30; seed++) {
    const d = C.emptyDoc(`x${seed}`); C.ensureWeek(d, WID);
    const meals = C.weekMeals(d, WID);
    for (const m of meals) if (m.slot === 'lunchbox') assert.ok(m.recipe && !m.broken);
    const din = meals.filter((m) => m.slot === 'dinner');
    for (let i = 1; i < 7; i++) assert.notEqual(din[i].recipe.cuisine, din[i - 1].recipe.cuisine);
  }
  assert.ok(Array.isArray(C.leftoverIngredients(doc, WID)));
});
