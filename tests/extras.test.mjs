// Tests für Rezept-Import und Rückblick: node --test tests/extras.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../core.js';
import * as I from '../importer.js';
import * as W from '../wrapped.js';

const doc = C.emptyDoc('import');

test('Zutatenzeilen werden erkannt und dem Katalog zugeordnet', () => {
  const cases = [
    ['200 g Feta, zerbröselt', 'feta', 200, 'g'],
    ['1 kg Kartoffeln, festkochend', 'kartoffel', 1000, 'g'],
    ['2 Zehen Knoblauch', 'knoblauch', 2, 'Stk'],
    ['1 Dose Kichererbsen', 'kichererbsen', 240, 'g'],
    ['1½ EL Olivenöl', 'olivenoel', 1.5, 'EL'],
    ['1 Brokkoli', 'brokkoli', 500, 'g'],
    ['2 rote Zwiebeln', 'rote_zwiebel', 2, 'Stk'],
    ['400 ml Kokosmilch', 'kokosmilch', 400, 'ml'],
    ['1 TL Kreuzkümmel, gemahlen', 'kreuzkuemmel', 1, 'TL'],
  ];
  for (const [line, id, amount, unit] of cases) {
    const r = I.parseIngredientLine(doc, line);
    assert.equal(r.id, id, `${line} -> ${r.id}`);
    assert.equal(r.amount, amount, line);
    assert.equal(r.unit, unit, line);
  }
  assert.equal(I.parseIngredientLine(doc, 'Salz und Pfeffer'), null);
  const unknown = I.parseIngredientLine(doc, '150 g Pastinaken');
  assert.equal(unknown.id, null); assert.equal(unknown.unit, 'g'); assert.equal(unknown.amount, 150);
});

test('JSON-LD einer Rezeptseite wird gelesen', () => {
  const html = `<html><head><script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': [{ '@type': 'WebPage' }, {
    '@type': 'Recipe', name: 'Ofengemüse mit Halloumi', recipeYield: '2 Portionen', totalTime: 'PT40M', prepTime: 'PT15M',
    recipeIngredient: ['1 Zucchini', '225 g Halloumi', '2 EL Olivenöl', 'Salz'],
    recipeInstructions: [{ '@type': 'HowToStep', text: 'Ofen auf 200 °C vorheizen.' }, { '@type': 'HowToStep', text: 'Gemüse schneiden und 25 Min. backen.' }],
  }] })}</script></head></html>`;
  const d = I.recipeFromHtml(doc, html, 'https://example.org/r');
  assert.equal(d.name, 'Ofengemüse mit Halloumi');
  assert.equal(d.servings, 2); assert.equal(d.time, 40);
  assert.equal(d.rows.length, 3);
  assert.equal(d.steps.length, 2);
  assert.equal(d.source, 'https://example.org/r');
});

test('Kopierter Rezepttext wird in Zutaten und Schritte zerlegt', () => {
  const text = `Linsen-Bolognese\nFür 4 Portionen\nArbeitszeit 15 Min.\nGesamtzeit 40 Min.\nZutaten\n200 g rote Linsen\n1 Zwiebel\n2 Karotten\n500 g passierte Tomaten\nSalz\nZubereitung\n1. Zwiebel und Karotten fein würfeln und anschwitzen.\n2. Linsen und Tomaten zugeben und 20 Min. köcheln lassen.`;
  const d = I.draftFromText(doc, text);
  assert.equal(d.name, 'Linsen-Bolognese');
  assert.equal(d.servings, 4); assert.equal(d.time, 40);
  assert.deepEqual(d.rows.map((r) => r.id), ['linsen_rot', 'zwiebel', 'karotte', 'passata']);
  assert.equal(d.steps.length, 2);
  assert.ok(!/^1\./.test(d.steps[0]));
});

test('Rückblick: Statistik aus simulierter Historie', () => {
  const today = '2026-12-19';
  const demo = W.demoDoc(doc, today);
  const s = W.wrappedStats(demo, W.periodFor('alles', today));
  assert.ok(s.meals > 300, `${s.meals}`);
  assert.ok(s.dinners >= 100);
  assert.ok(s.distinctRecipes > 20);
  assert.ok(s.cuisines.length >= 5);
  assert.equal(s.cuisines.reduce((a, c) => a + c.n, 0), s.dinners);
  assert.ok(s.topDinners[0].n >= s.topDinners.at(-1).n);
  assert.ok(s.leftovers > 0 && s.elaborate > 0 && s.topIng.length === 3);
  assert.ok(W.shareText(s, 'Test').includes('Mahlzeit!'));
  const empty = W.wrappedStats(C.emptyDoc('x'), W.periodFor('alles', today));
  assert.equal(empty.meals, 0);
});
