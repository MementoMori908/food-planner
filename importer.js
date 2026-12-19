// Mahlzeit! – Rezept-Import (ohne DOM, testbar)
// Zwei Wege:
// 1. Strukturierte Daten: Viele Rezeptseiten enthalten unsichtbar ein JSON-LD-Objekt vom Typ "Recipe"
//    (schema.org). Daraus lesen wir Name, Zutaten, Schritte, Portionen und Zeit.
// 2. Freitext: Kopierter Text einer Rezeptseite wird Zeile für Zeile in Zutaten und Schritte zerlegt.
// Beide Wege liefern einen Entwurf, der im Bearbeiten-Dialog geprüft und gespeichert wird.
import * as C from './core.js';

const UNIT_MAP = {
  g: 'g', gr: 'g', gramm: 'g', kg: 'kg', kilo: 'kg', ml: 'ml', l: 'l', liter: 'l', cl: 'cl',
  el: 'EL', essl: 'EL', esslöffel: 'EL', tl: 'TL', teel: 'TL', teelöffel: 'TL',
  stk: 'Stk', stück: 'Stk', stueck: 'Stk', zehe: 'Stk', zehen: 'Stk', knolle: 'Stk',
  scheibe: 'Scheibe', scheiben: 'Scheibe', bund: 'Bund', dose: 'Dose', dosen: 'Dose', glas: 'Dose',
  prise: 'Prise', prisen: 'Prise', msp: 'Prise', pck: 'Pck', päckchen: 'Pck', packung: 'Pck', becher: 'Pck',
  handvoll: 'Handvoll', tasse: 'Tasse', tassen: 'Tasse', cup: 'Tasse', cups: 'Tasse',
};
const FRACTIONS = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };
const SKIP_RE = /^(salz|pfeffer|salz und pfeffer|salz, pfeffer|wasser|etwas wasser|evtl\.?|nach belieben)\b/i;

function parseAmount(tokens) {
  let amount = null; let used = 0;
  for (const t of tokens) {
    const tok = t.replace(/,/g, '.');
    let v = null;
    if (/^\d+(\.\d+)?$/.test(tok)) v = Number(tok);
    else if (/^\d+\/\d+$/.test(tok)) { const [a, b] = tok.split('/').map(Number); v = a / b; }
    else if (/^\d+[–-]\d+$/.test(tok)) v = Number(tok.split(/[–-]/)[1]); // "2-3" -> großzügig 3
    else if (/^\d+[½¼¾⅓⅔⅛]$/.test(tok)) v = Number(tok.slice(0, -1)) + FRACTIONS[tok.slice(-1)];
    else if (FRACTIONS[tok] != null) v = FRACTIONS[tok];
    if (v == null) break;
    amount = (amount || 0) + v; used++;
  }
  return { amount, used };
}

const norm = (s) => s.toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-zäöüß\s-]/g, ' ').replace(/\s+/g, ' ').trim();
const stem = (w) => w.replace(/(innen|en|er|n|e|s)$/, '');

// Bestes Gegenstück im Zutatenkatalog finden (Wortvergleich mit einfacher Stammform)
export function matchIngredient(doc, name) {
  const words = norm(name).split(/[\s-]+/).filter((w) => w.length >= 3).map(stem);
  if (!words.length) return null;
  let best = null; let bestScore = 0;
  for (const ing of C.allIngredients(doc)) {
    const keys = norm(ing.name).split(/[\s-]+/).filter((w) => w.length >= 3).map(stem);
    if (!keys.length) continue;
    const head = keys[0];
    let score = 0;
    if (words.includes(head)) score += 3;
    else if (words.some((w) => w.length >= 5 && (w.includes(head) || head.includes(w)))) score += 2;
    score += keys.slice(1).filter((k) => words.includes(k)).length * 0.5;
    if (score > bestScore || (score === bestScore && best && ing.name.length < best.name.length)) { best = ing; bestScore = score; }
  }
  return bestScore >= 2 ? best : null;
}

// Eine Zutatenzeile wie "200 g Feta, zerbröselt" in { name, amount, unit, id } umwandeln
export function parseIngredientLine(doc, line) {
  const raw = String(line).replace(/\s+/g, ' ').trim().replace(/^[-•*·]\s*/, '');
  if (!raw || SKIP_RE.test(raw)) return null;
  // "1½" oder "100g" in Zahl und Einheit trennen
  const spaced = raw.replace(/(\d)([a-zA-ZäöüÄÖÜ])/g, '$1 $2').replace(/([½¼¾⅓⅔⅛])(?=[a-zA-Z])/g, '$1 ');
  const tokens = spaced.split(' ');
  const { amount, used } = parseAmount(tokens);
  let rest = tokens.slice(used);
  let unit = null;
  const u = rest[0]?.toLowerCase().replace(/\.$/, '');
  if (u && UNIT_MAP[u]) { unit = UNIT_MAP[u]; rest = rest.slice(1); }
  let name = rest.join(' ').replace(/^(große?n?|kleine?n?|mittelgroße?n?|frische?n?)\s+/i, '').split(/,| zum | für /)[0].trim();
  if (!name) return null;
  let amt = amount;
  // Einheiten vereinheitlichen
  if (unit === 'kg') { amt = (amt ?? 1) * 1000; unit = 'g'; }
  if (unit === 'l') { amt = (amt ?? 1) * 1000; unit = 'ml'; }
  if (unit === 'cl') { amt = (amt ?? 1) * 10; unit = 'ml'; }
  if (unit === 'Tasse') { amt = (amt ?? 1) * 240; unit = 'ml'; }
  if (unit === 'Handvoll') { amt = (amt ?? 1) * 30; unit = 'g'; }
  if (unit === 'Prise') { amt = (amt ?? 1) * 0.1; unit = 'TL'; }
  const noun = name;
  const ing = matchIngredient(doc, name);
  if (ing) {
    name = ing.name;
    if (amt == null) amt = ing.unit === 'EL' || ing.unit === 'TL' ? 1 : 1;
    if ((unit === 'Dose' || unit === 'Pck') && ing.pack) { amt *= ing.pack.size; unit = ing.unit; }
    else if (!unit || unit === 'Stk') {
      if (ing.unit === 'g' && ing.pack && !unit) { amt *= ing.pack.size; } // "1 Brokkoli" -> 1 Kopf
      else if (ing.unit === 'g' && ing.pack && unit === 'Stk') { amt *= ing.pack.size; }
      unit = ing.unit;
    } else if (unit === 'EL' && ing.unit === 'TL') { amt *= 3; unit = 'TL'; }
    else if (unit === 'TL' && ing.unit === 'EL') { amt /= 3; unit = 'EL'; }
    else if (unit !== ing.unit) return { name: noun, amount: Math.round(amt * 100) / 100, unit, id: null }; // Einheit passt nicht: eigene Zutat
    return { name, amount: Math.round(amt * 100) / 100, unit, id: ing.id };
  }
  if (amt == null) { amt = 1; unit = /öl|sauce|soße|essig/i.test(name) ? 'EL' : 'Stk'; }
  if (!unit || ['Dose', 'Pck'].includes(unit)) unit = 'Stk';
  return { name, amount: Math.round(amt * 100) / 100, unit, id: null };
}

function isoMinutes(iso) {
  const m = String(iso || '').match(/P(?:\d+D)?T?(?:(\d+)H)?(?:(\d+)M)?/i);
  return m ? Number(m[1] || 0) * 60 + Number(m[2] || 0) : 0;
}
function instructionTexts(ins) {
  if (!ins) return [];
  if (typeof ins === 'string') return ins.split(/\n+|(?<=\.)\s+(?=[A-ZÄÖÜ])/).map((s) => s.trim()).filter(Boolean);
  if (Array.isArray(ins)) return ins.flatMap((x) => (typeof x === 'string' ? [x] : x.itemListElement ? instructionTexts(x.itemListElement) : [x.text || x.name || ''])).map((s) => String(s).trim()).filter(Boolean);
  return instructionTexts(ins.itemListElement || ins.text);
}
const stripHtml = (s) => String(s).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

// schema.org/Recipe in einem beliebigen JSON-LD-Objekt finden
export function findRecipeJsonLd(data) {
  if (!data || typeof data !== 'object') return null;
  if (Array.isArray(data)) { for (const x of data) { const r = findRecipeJsonLd(x); if (r) return r; } return null; }
  const type = data['@type'];
  if (type === 'Recipe' || (Array.isArray(type) && type.includes('Recipe'))) return data;
  if (data['@graph']) return findRecipeJsonLd(data['@graph']);
  return null;
}

// Aus HTML-Text alle JSON-LD-Blöcke lesen (ohne DOM, damit es auch in Tests läuft)
export function recipeFromHtml(doc, html, url = '') {
  const blocks = [...String(html).matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  for (const b of blocks) {
    try { const r = findRecipeJsonLd(JSON.parse(b.trim())); if (r) return draftFromJsonLd(doc, r, url); } catch { /* nächster Block */ }
  }
  return null;
}

export function draftFromJsonLd(doc, r, url = '') {
  const yieldTxt = Array.isArray(r.recipeYield) ? r.recipeYield[0] : r.recipeYield;
  const servings = Number(String(yieldTxt ?? '').match(/\d+/)?.[0]) || 2;
  const rows = (r.recipeIngredient || []).map((l) => parseIngredientLine(doc, stripHtml(l))).filter(Boolean);
  const time = isoMinutes(r.totalTime) || isoMinutes(r.cookTime) + isoMinutes(r.prepTime) || 30;
  return finishDraft({ name: stripHtml(r.name || 'Importiertes Rezept'), servings, time, active: isoMinutes(r.prepTime) || Math.min(time, 20), rows, steps: instructionTexts(r.recipeInstructions).map(stripHtml), source: url });
}

// Freitext (z. B. aus der Safari-Leseansicht kopiert) zerlegen
export function draftFromText(doc, text, url = '') {
  const lines = String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return null;
  const isIngHead = (l) => /^zutaten\b/i.test(l);
  const isStepHead = (l) => /^(zubereitung|anleitung|so geht'?s|schritte|und so wird'?s gemacht)\b/i.test(l);
  let name = lines.find((l) => !isIngHead(l) && !isStepHead(l) && l.length > 3 && l.length < 90) || 'Importiertes Rezept';
  const iIng = lines.findIndex(isIngHead); const iStep = lines.findIndex(isStepHead);
  let ingLines; let stepLines;
  if (iIng >= 0 || iStep >= 0) {
    const ingStart = iIng >= 0 ? iIng + 1 : 1;
    const ingEnd = iStep > ingStart ? iStep : lines.length;
    ingLines = lines.slice(ingStart, ingEnd);
    stepLines = iStep >= 0 ? lines.slice(iStep + 1) : [];
  } else {
    // Ohne Überschriften: kurze Zeilen mit Mengenangabe sind Zutaten, lange Sätze sind Schritte
    const looksIng = (l) => l.length < 70 && /^[\d½¼¾⅓⅔⅛]|^(etwas|1 prise|eine?)\b/i.test(l);
    ingLines = lines.filter(looksIng);
    stepLines = lines.filter((l) => !looksIng(l) && l !== name && l.length >= 25);
  }
  const servingsLine = lines.find((l) => /(\d+)\s*(portion|personen|pers\.|port\.)/i.test(l));
  const servings = servingsLine ? Number(servingsLine.match(/(\d+)\s*(portion|personen|pers\.|port\.)/i)[1]) : 2;
  const times = lines.map((l) => l.match(/(gesamt|arbeits|koch|back|zubereitungs)?\s*zeit[^\d]*(\d+)\s*(min|std|h)/i)).filter(Boolean)
    .map((m) => Number(m[2]) * (/std|h/i.test(m[3]) ? 60 : 1));
  const rows = ingLines.filter((l) => !/^(portion|für \d|zeit|schwierigkeit|kalorien)/i.test(l)).map((l) => parseIngredientLine(doc, l)).filter(Boolean);
  const steps = stepLines.map((l) => l.replace(/^(schritt\s*)?\d+[.)]?\s*/i, '').trim()).filter((l) => l.length >= 12);
  return finishDraft({ name: name.replace(/^rezept:?\s*/i, ''), servings, time: times.length ? Math.max(...times) : 30, rows, steps, source: url });
}

function finishDraft(d) {
  const text = `${d.name} ${d.rows.map((r) => r.name).join(' ')}`;
  const fish = /(lachs|thunfisch|garnele|fisch|kabeljau|seelachs|forelle|scampi|shrimp|dorade|tintenfisch)/i.test(text);
  const breakfast = /(frühstück|porridge|oats|müsli|pancake|pfannkuchen|bowl mit beeren)/i.test(text);
  return {
    ...d,
    emoji: fish ? '🐟' : breakfast ? '🥣' : '🍽️',
    types: breakfast ? ['fruehstueck'] : ['abend'],
    diet: fish ? 'pescetarisch' : 'vegetarisch',
    effort: d.time > 35 ? 'aufwendig' : 'schnell',
    active: d.active || Math.min(d.time, 25),
    cuisine: 'international',
  };
}
