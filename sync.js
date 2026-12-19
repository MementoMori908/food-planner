// Unser Food Planner – Synchronisierung über ein privates GitHub-Repo
// Der gemeinsame Stand liegt als haushalt.json im Daten-Repo. Jedes Gerät liest ihn,
// führt ihn mit den eigenen Änderungen zusammen (pro Eintrag gewinnt der neuere Stand)
// und schreibt ihn zurück. Der Zugangsschlüssel liegt nur auf dem jeweiligen Gerät.
import * as store from './store.js';

export const DEFAULT_OWNER = 'MementoMori908';
export const DEFAULT_REPO = 'food-planner-daten';
const KEY = 'ufp:gh:v1';
const FILE = 'haushalt.json';
const API = 'https://api.github.com';
const POLL_MS = 20000;

let cfg = load();
let status = { state: cfg.token ? 'idle' : 'off', error: null };
const listeners = new Set();
let pushTimer = null; let pollTimer = null; let chain = Promise.resolve();

function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch { /* ignorieren */ } emit(); }
function emit() { for (const fn of listeners) fn(info()); }
function setStatus(state, error = null) { status = { state, error }; emit(); }

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function info() {
  return {
    configured: !!(cfg.owner && cfg.repo && cfg.token), owner: cfg.owner || DEFAULT_OWNER, repo: cfg.repo || DEFAULT_REPO,
    lastSync: cfg.lastSync || null, state: status.state, error: status.error,
  };
}
export const connectPayload = () => ({ v: 1, type: 'connect', o: cfg.owner, r: cfg.repo, t: cfg.token });

// Kanonische Darstellung (sortierte Schlüssel), damit gleiche Inhalte als gleich erkannt werden
export function stable(v) {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}
const toB64 = (str) => { const bytes = new TextEncoder().encode(str); let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(bin); };
const fromB64 = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

async function gh(path, { method = 'GET', body, raw = false } = {}) {
  let res;
  try {
    res = await fetch(API + path, {
      method, cache: 'no-store', body: body ? JSON.stringify(body) : undefined,
      headers: { Authorization: `Bearer ${cfg.token}`, Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    });
  } catch { const e = new Error('Keine Verbindung – Änderungen werden später übertragen.'); e.offline = true; throw e; }
  if (res.status === 404) return null;
  if (!res.ok) {
    const e = new Error(res.status === 401 ? 'Zugangsschlüssel ungültig oder abgelaufen.' : res.status === 403 ? 'Kein Schreibzugriff – Berechtigung „Contents: Read and write“ prüfen.' : `GitHub-Fehler ${res.status}`);
    e.status = res.status; throw e;
  }
  return raw ? res.text() : res.json();
}

async function readRemote() {
  const meta = await gh(`/repos/${cfg.owner}/${cfg.repo}/contents/${FILE}`);
  if (!meta) return null;
  const text = meta.encoding === 'base64' && meta.content ? fromB64(meta.content) : await gh(`/repos/${cfg.owner}/${cfg.repo}/contents/${FILE}`, { raw: true });
  return { doc: JSON.parse(text), sha: meta.sha };
}
async function writeRemote(doc, sha) {
  const body = { message: `Sync ${new Date().toISOString().slice(0, 16)}`, content: toB64(JSON.stringify(doc)) };
  if (sha) body.sha = sha;
  try { const r = await gh(`/repos/${cfg.owner}/${cfg.repo}/contents/${FILE}`, { method: 'PUT', body }); return r.content.sha; } catch (e) { if (e.status === 409 || e.status === 422) return null; throw e; }
}

export async function testConnection(owner, repo, token) {
  const prev = cfg; cfg = { owner, repo, token };
  try { const r = await gh(`/repos/${owner}/${repo}`); if (!r) throw new Error('Repo nicht gefunden – Name und Berechtigung prüfen.'); return true; } finally { cfg = prev; }
}

async function pullAndPush() {
  for (let attempt = 0; attempt < 4; attempt++) {
    const remote = await readRemote();
    if (remote) {
      const remoteHasData = remote.doc?.weeks && Object.keys(remote.doc.weeks).length > 0;
      if (!cfg.synced && remoteHasData) store.replace(remote.doc); // erstes Verbinden: gemeinsamen Plan übernehmen
      else store.mergeIn(remote.doc);
    }
    const local = store.get();
    if (remote && stable(local) === stable(remote.doc)) { cfg.sha = remote.sha; cfg.synced = true; return; }
    const sha = await writeRemote(local, remote?.sha);
    if (sha) { cfg.sha = sha; cfg.synced = true; return; }
    // Jemand war schneller: neu lesen, zusammenführen, erneut schreiben
  }
  throw new Error('Gleichzeitige Änderungen – nächster Versuch folgt automatisch.');
}

export function syncNow() {
  if (!info().configured) return Promise.resolve();
  chain = chain.then(async () => {
    setStatus('syncing');
    try { await pullAndPush(); cfg.lastSync = Date.now(); save(); setStatus('ok'); } catch (e) { setStatus(e.offline ? 'offline' : 'error', e.message); }
  });
  return chain;
}
function schedulePush() { if (!info().configured) return; clearTimeout(pushTimer); pushTimer = setTimeout(syncNow, 1500); }

export function connect({ owner, repo, token }) {
  cfg = { owner: owner.trim(), repo: repo.trim(), token: token.trim(), synced: false };
  save(); start(); return syncNow();
}
export function disconnect() { stop(); cfg = {}; save(); setStatus('off'); }

export function start() {
  store.setLocalChangeHandler(schedulePush);
  if (!info().configured) return;
  clearInterval(pollTimer);
  pollTimer = setInterval(() => { if (document.visibilityState === 'visible') syncNow(); }, POLL_MS);
}
export function stop() { clearInterval(pollTimer); clearTimeout(pushTimer); }
export function init() {
  start();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(); });
  window.addEventListener('online', () => syncNow());
  syncNow();
}
