// Unser Food Planner – lokaler Speicher (localStorage) und Änderungsverteilung
import * as C from './core.js';

const KEY = 'ufp:doc:v1';
let doc = null;
const listeners = new Set();
let onLocalChange = null;
let storageError = null;

export function init(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(KEY);
    doc = raw ? C.normalizeDoc(JSON.parse(raw)) : C.emptyDoc();
  } catch (e) {
    console.error('Gespeicherte Daten konnten nicht gelesen werden', e);
    // Defekte Daten sichern statt überschreiben
    try { storage?.setItem(`${KEY}:defekt:${Date.now()}`, storage.getItem(KEY) || ''); } catch { /* ignorieren */ }
    doc = C.emptyDoc();
  }
  ensureWeeks();
  persist(storage);
  // Safari: um dauerhaften Speicher bitten (verhindert automatisches Löschen)
  globalThis.navigator?.storage?.persist?.().catch(() => {});
  return doc;
}

export const get = () => doc;
export const lastStorageError = () => storageError;

// Aktuelle und nächste Woche (Zeitzone Europe/Berlin) sicherstellen
export function ensureWeeks(now = new Date()) {
  const today = C.todayBerlin(now);
  const wid = C.weekStartOf(today);
  const a = C.ensureWeek(doc, wid);
  // Nächste Woche erst ab Freitag planen – dann sind die neuen Rezepte vom Donnerstags-Push schon dabei
  const b = C.weekdayIdx(today) >= 4 ? C.ensureWeek(doc, C.addDays(wid, 7)) : false;
  return a || b;
}

function persist(storage = globalThis.localStorage) {
  try {
    storage?.setItem(KEY, JSON.stringify(doc));
    storageError = null;
  } catch (e) {
    storageError = e;
    console.error('Speichern fehlgeschlagen', e);
  }
}

function emit() { for (const fn of listeners) fn(doc); }
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function setLocalChangeHandler(fn) { onLocalChange = fn; }

// Jede Änderung läuft hierüber: Zeitstempel setzen, speichern, Oberfläche & Sync informieren
export function update(mutator) {
  const now = Math.max(Date.now(), (update.last || 0) + 1);
  update.last = now;
  const result = mutator(doc, now);
  persist();
  emit();
  onLocalChange?.();
  return result;
}

export function replace(newDoc) {
  doc = C.normalizeDoc(newDoc);
  ensureWeeks();
  persist();
  emit();
}

// Cloud-Stand einmischen. Gibt true zurück, wenn sich lokal etwas geändert hat.
export function mergeIn(remote) {
  const merged = C.normalizeDoc(C.mergeDocs(doc, C.normalizeDoc(remote)));
  const changed = JSON.stringify(merged) !== JSON.stringify(doc);
  if (changed) { doc = merged; ensureWeeks(); persist(); emit(); }
  return changed;
}
