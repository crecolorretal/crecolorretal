// Base de dados em memória + persistência (este dispositivo e/ou OneDrive da equipa).
// Cada registo tem id, createdAt/updatedAt e quem criou/alterou. Apagar = marcar como apagado,
// para que a fusão entre dispositivos funcione (o registo mais recente ganha).

import { COLLECTIONS, defaultConfig, DEFAULT_TEXTOS, demoData, NOVOS_ITENS } from './defaults.js';
import { idb } from './idb.js';
import * as cry from './crypto.js';
import * as od from './onedrive.js';
import { today, addDays, nextWeekday } from './dates.js';

export function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

function emptyDB() {
  const collections = {};
  for (const c of COLLECTIONS) collections[c] = {};
  return { schema: 1, collections };
}

const listeners = new Set();

export const store = {
  data: emptyDB(),
  version: 0,
  mode: localStorage.getItem('hgo-mode') || '',
  key: null,
  salt: null,
  etag: null,
  status: { state: 'idle', message: '', lastSync: 0, dirty: false },
  user: JSON.parse(localStorage.getItem('hgo-user') || 'null')
};

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  store.version++;
  for (const fn of listeners) fn(store.version);
}

function setStatus(patch) {
  Object.assign(store.status, patch);
  emit();
}

// ── Leitura ─────────────────────────────────────────────────────────────────
export function list(col, filter) {
  const all = Object.values(store.data.collections[col] || {}).filter((r) => !r.deleted);
  return filter ? all.filter(filter) : all;
}

// Existe um registo com este id, mesmo que tenha sido apagado (para não recriar o que alguém apagou).
export const existe = (col, id) => !!store.data.collections[col]?.[id];

export function get(col, id) {
  const r = store.data.collections[col]?.[id];
  return r && !r.deleted ? r : null;
}

export function config() {
  const saved = store.data.collections.config?.config || {};
  const def = defaultConfig();
  const choices = { ...def.choices, ...(saved.choices || {}) };
  for (const [k, itens] of Object.entries(NOVOS_ITENS)) {
    const falta = itens.filter((x) => !(choices[k] || []).includes(x));
    if (!falta.length) continue;
    const atual = [...(choices[k] || [])];
    const fim = ['Outra', 'Outro'].includes(atual[atual.length - 1]) ? atual.pop() : null;
    choices[k] = [...atual, ...falta, ...(fim ? [fim] : [])];
  }
  return {
    ...def,
    ...saved,
    vale: { ...def.vale, ...(saved.vale || {}) },
    neoadj: { ...def.neoadj, ...(saved.neoadj || {}) },
    estudo: { ...def.estudo, ...(saved.estudo || {}) },
    rod: { ...def.rod, ...(saved.rod || {}) },
    followup: { ...def.followup, ...(saved.followup || {}) },
    choices,
    acoesDecisao: { ...def.acoesDecisao, ...(saved.acoesDecisao || {}) }
  };
}

export function choices(name) {
  return config().choices[name] || [];
}

// ── Escrita ─────────────────────────────────────────────────────────────────
function who() {
  return store.user?.nome || '';
}

export function insert(col, rec) {
  const now = Date.now();
  const id = rec.id || uid();
  const r = { ...rec, id, createdAt: now, updatedAt: now, createdBy: who(), updatedBy: who() };
  store.data.collections[col][id] = r;
  changed();
  return r;
}

// Cada campo alterado guarda a sua própria hora (_t), para que duas pessoas a mexer
// em campos diferentes do mesmo doente, ao mesmo tempo, não percam o trabalho uma da outra.
export function update(col, id, patch) {
  const cur = store.data.collections[col][id];
  if (!cur || cur.deleted) return null;
  const now = Math.max(Date.now(), (cur.updatedAt || 0) + 1);
  const t = { ...(cur._t || {}) };
  for (const k of Object.keys(patch)) t[k] = now;
  const r = { ...cur, ...patch, _t: t, updatedAt: now, updatedBy: who() };
  store.data.collections[col][id] = r;
  changed();
  return r;
}

export function remove(col, id) {
  const cur = store.data.collections[col][id];
  if (!cur) return;
  store.data.collections[col][id] = { id, deleted: true, updatedAt: Math.max(Date.now(), (cur.updatedAt || 0) + 1), updatedBy: who() };
  changed();
}

export function setConfig(patch) {
  if (!store.data.collections.config.config) {
    store.data.collections.config.config = { id: 'config', createdAt: 0, updatedAt: 0, _t: {} };
  }
  update('config', 'config', patch);
}

export function setUser(u) {
  store.user = u;
  localStorage.setItem('hgo-user', JSON.stringify(u));
  emit();
}

function changed() {
  store.pendingLocal = true;
  store.status.dirty = true;
  emit();
  schedulePersist();
}

// ── Fusão (o registo com updatedAt mais recente ganha) ──────────────────────
// Coleções desconhecidas (de uma versão mais recente da app) são mantidas tal como vêm,
// para que um dispositivo com a app desatualizada não as apague ao gravar.
function normalize(db) {
  const out = emptyDB();
  for (const c of new Set([...COLLECTIONS, ...Object.keys(db?.collections || {})])) out.collections[c] = { ...(db?.collections?.[c] || {}) };
  return out;
}

// Junta `incoming` aos dados atuais. Devolve { brought, ahead }:
// brought = vieram alterações de fora; ahead = este dispositivo tem alterações que o outro não tem.
export function mergeIn(incoming) {
  const inc = normalize(incoming);
  let brought = false, ahead = false;
  for (const c of new Set([...COLLECTIONS, ...Object.keys(inc.collections)])) {
    if (!store.data.collections[c]) store.data.collections[c] = {};
    const mine = store.data.collections[c];
    const theirs = inc.collections[c];
    for (const id of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
      const a = mine[id], b = theirs[id];
      if (a && !b) { ahead = true; continue; }
      if (b && !a) { mine[id] = b; brought = true; continue; }
      const r = mergeRecord(a, b);
      if (r.brought) { mine[id] = r.rec; brought = true; }
      if (r.ahead) ahead = true;
    }
  }
  if (brought) emit();
  return { brought, ahead };
}

const META = new Set(['id', '_t', 'createdAt', 'createdBy', 'updatedAt', 'updatedBy', 'deleted']);

function mergeRecord(a, b) {
  const ua = a.updatedAt || 0, ub = b.updatedAt || 0;
  if (a.deleted || b.deleted) {
    if (ub > ua || (ub === ua && b.deleted && !a.deleted)) return { rec: b, brought: true, ahead: false };
    return { rec: a, brought: false, ahead: ua > ub || (a.deleted && !b.deleted) };
  }
  if (ua === ub && JSON.stringify(a) === JSON.stringify(b)) return { rec: a, brought: false, ahead: false };
  const ta = a._t || {}, tb = b._t || {};
  const rec = { ...a };
  const t = {};
  let brought = false, ahead = false;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (META.has(k)) continue;
    const fa = ta[k] ?? a.createdAt ?? 0;
    const fb = tb[k] ?? b.createdAt ?? 0;
    const same = JSON.stringify(a[k]) === JSON.stringify(b[k]);
    if (fb > fa) { if (!same) { rec[k] = b[k]; brought = true; } t[k] = fb; }
    else { if (fa > fb && !same) ahead = true; if (ta[k] !== undefined || tb[k] !== undefined) t[k] = Math.max(fa, fb); }
  }
  rec._t = t;
  rec.updatedAt = Math.max(ua, ub);
  rec.updatedBy = ub > ua ? b.updatedBy : a.updatedBy;
  if (ua !== ub) { if (ub > ua) brought = true; else ahead = true; }
  return { rec, brought, ahead };
}

export function replaceAll(db) {
  store.data = normalize(db);
  emit();
}

function seedIfEmpty() {
  if (!list('textos').length && !Object.keys(store.data.collections.textos).length) {
    for (const t of DEFAULT_TEXTOS) insert('textos', t);
  }
}

// ── Persistência ────────────────────────────────────────────────────────────
let saveTimer = null;
let saving = false;
let again = false;
let pollTimer = null;

let saveDue = 0;
// Agenda uma gravação sem nunca a adiar: com edição contínua, grava no máximo ~0,6 s depois da primeira alteração.
function schedulePersist(delay = 600) {
  const due = Date.now() + delay;
  if (saveTimer && saveDue <= due) return;
  clearTimeout(saveTimer);
  saveDue = due;
  saveTimer = setTimeout(() => { saveTimer = null; persist(); }, delay);
}

// Ao fechar ou esconder a página, grava já; se ainda houver alterações por guardar, o browser avisa.
window.addEventListener('pagehide', () => { if (store.status.dirty) persist(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && store.status.dirty) persist(); });
window.addEventListener('beforeunload', (e) => {
  if (store.pendingLocal && store.mode && store.mode !== 'demo') { persist(); e.preventDefault(); e.returnValue = ''; }
});

async function sealed() {
  return cry.seal(store.data, store.key, store.salt);
}

export async function persist() {
  if (!store.mode) return;
  if (saving) { again = true; return; }
  saving = true;
  try {
    if (store.mode === 'demo') {
      await idb.set('demo-db', JSON.stringify(store.data));
      store.pendingLocal = false;
      setStatus({ state: 'saved', message: 'Guardado neste dispositivo', lastSync: Date.now(), dirty: false });
    } else {
      if (!store.key) throw new Error('Dados bloqueados');
      let text = await sealed();
      await idb.set(`cache-${store.mode}`, text);
      store.pendingLocal = false;
      if (store.mode === 'local') {
        setStatus({ state: 'saved', message: 'Guardado neste dispositivo', lastSync: Date.now(), dirty: false });
      } else {
        setStatus({ state: 'saving', message: 'A sincronizar…' });
        for (let attempt = 0; attempt < 4; attempt++) {
          try {
            store.etag = await od.save(text, store.etag);
            break;
          } catch (e) {
            if (e.code !== 'CONFLICT' || attempt === 3) throw e;
            const remote = await od.load();
            if (remote) {
              const obj = await cry.open(cry.readEnvelope(remote.text), store.key);
              mergeIn(obj);
              store.etag = remote.etag;
            }
            text = await sealed();
          }
        }
        await idb.set('cache-etag', store.etag);
        setStatus({ state: 'saved', message: 'Sincronizado com a conta da equipa', lastSync: Date.now(), dirty: false });
        dailyBackup(text);
      }
    }
  } catch (e) {
    const offline = e.code === 'OFFLINE';
    setStatus({ state: offline ? 'offline' : 'error', message: offline ? 'Sem ligação: alterações guardadas neste dispositivo, por enviar' : e.message });
    schedulePersist(15000);
  } finally {
    saving = false;
    if (again) { again = false; schedulePersist(300); }
  }
}

async function dailyBackup(text) {
  const d = today();
  if (localStorage.getItem('hgo-last-backup') === d) return;
  try {
    await od.backup(text, d);
    localStorage.setItem('hgo-last-backup', d);
  } catch {}
}

export async function pullRemote() {
  if (store.mode !== 'onedrive' || saving || !store.key) return;
  try {
    const meta = await od.head();
    if (!meta || meta.eTag === store.etag) {
      if (store.status.state === 'offline' && !store.status.dirty) setStatus({ state: 'saved', message: 'Sincronizado com a conta da equipa' });
      return;
    }
    const remote = await od.load();
    if (!remote) return;
    const obj = await cry.open(cry.readEnvelope(remote.text), store.key);
    const { ahead } = mergeIn(obj);
    store.etag = remote.etag;
    await idb.set('cache-etag', store.etag);
    if (ahead || store.status.dirty) schedulePersist(200);
    else setStatus({ state: 'saved', message: 'Sincronizado com a conta da equipa', lastSync: Date.now() });
  } catch (e) {
    if (e.code === 'OFFLINE') setStatus({ state: 'offline', message: 'Sem ligação ao OneDrive' });
    else if (e.code === 'BAD_KEY') setStatus({ state: 'error', message: 'A palavra-passe da equipa foi alterada noutro dispositivo. Volta a abrir a app.' });
  }
}

function startPolling() {
  clearInterval(pollTimer);
  const s = Math.max(10, Number(window.APP_CONFIG?.syncIntervalSeconds) || 30);
  pollTimer = setInterval(pullRemote, s * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pullRemote(); });
  window.addEventListener('online', () => persist());
}

// ── Arranque ────────────────────────────────────────────────────────────────
// Devolve o próximo ecrã necessário: 'setup' | 'signin' | 'unlock' | 'create' | 'ready'
export async function boot() {
  const mode = store.mode;
  if (!mode) return { step: 'setup' };

  if (mode === 'demo') {
    const raw = await idb.get('demo-db');
    if (raw) replaceAll(JSON.parse(raw));
    else seedDemo();
    seedIfEmpty();
    setStatus({ state: 'saved', message: 'Modo de demonstração' });
    return { step: 'ready' };
  }

  if (mode === 'local') {
    const text = await idb.get('cache-local');
    if (!text) return { step: 'create' };
    return unlockFrom(text);
  }

  // OneDrive
  if (!od.isConfigured()) return { step: 'setup', error: 'Falta o "clientId" no ficheiro config.js.' };
  try {
    const acc = await od.init();
    if (!acc) return { step: 'signin' };
  } catch (e) {
    return { step: 'signin', error: e.message };
  }
  let remote = null;
  try {
    remote = await od.load();
  } catch (e) {
    const cached = await idb.get('cache-onedrive');
    if (cached) {
      store.etag = await idb.get('cache-etag');
      const r = await unlockFrom(cached);
      setStatus({ state: 'offline', message: 'Sem ligação: a trabalhar com a cópia deste dispositivo' });
      if (r.step === 'ready') {
        store.status.dirty = true; // pode haver alterações deste dispositivo por enviar
        schedulePersist(15000);
        startPolling();
      }
      return r;
    }
    return { step: 'signin', error: e.message };
  }
  if (!remote) return { step: 'create' };
  store.etag = remote.etag;
  const r = await unlockFrom(remote.text);
  if (r.step === 'ready') {
    // junta alterações deste dispositivo que ficaram por enviar
    const cached = await idb.get('cache-onedrive');
    if (cached) {
      try {
        const env = cry.readEnvelope(cached);
        if (env.kdf.salt === store.salt) {
          const { ahead } = mergeIn(await cry.open(env, store.key));
          if (ahead) schedulePersist(500);
        }
      } catch {}
    }
    startPolling();
  }
  return r;
}

async function unlockFrom(text) {
  const env = cry.readEnvelope(text);
  const saved = await idb.get(`key-${store.mode}`);
  if (saved && saved.salt === env.kdf.salt) {
    try {
      const obj = await cry.open(env, saved.key);
      store.key = saved.key;
      store.salt = env.kdf.salt;
      replaceAll(obj);
      seedIfEmpty();
      setStatus({ state: 'saved', message: store.mode === 'local' ? 'Guardado neste dispositivo' : 'Sincronizado com a conta da equipa', lastSync: Date.now(), dirty: false });
      return { step: 'ready' };
    } catch {}
  }
  return { step: 'unlock', envelope: text };
}

export async function unlock(envelopeText, passphrase, remember) {
  const env = cry.readEnvelope(envelopeText);
  const key = await cry.deriveKey(passphrase, env.kdf.salt, env.kdf.iterations);
  const obj = await cry.open(env, key);
  store.key = key;
  store.salt = env.kdf.salt;
  if (remember) await idb.set(`key-${store.mode}`, { key, salt: env.kdf.salt });
  replaceAll(obj);
  seedIfEmpty();
  setStatus({ state: 'saved', message: store.mode === 'local' ? 'Guardado neste dispositivo' : 'Sincronizado com a conta da equipa', lastSync: Date.now(), dirty: false });
  if (store.mode === 'onedrive') startPolling();
}

// Cria uma base de dados nova (ou a partir de dados importados) protegida com a palavra-passe.
export async function createDatabase(passphrase, remember, initialData = null) {
  const salt = cry.newSalt();
  const key = await cry.deriveKey(passphrase, salt);
  store.key = key;
  store.salt = salt;
  store.etag = null;
  replaceAll(initialData || emptyDB());
  seedIfEmpty();
  if (remember) await idb.set(`key-${store.mode}`, { key, salt });
  store.status.dirty = true;
  await persist();
  if (store.status.state === 'error' || store.status.state === 'offline') throw new Error(store.status.message);
  if (store.mode === 'onedrive') startPolling();
}

export async function changePassphrase(newPass) {
  const salt = cry.newSalt();
  store.key = await cry.deriveKey(newPass, salt);
  store.salt = salt;
  const remembered = await idb.get(`key-${store.mode}`);
  if (remembered) await idb.set(`key-${store.mode}`, { key: store.key, salt });
  else await idb.del(`key-${store.mode}`);
  store.status.dirty = true;
  await persist();
}

export async function forgetKey() {
  await idb.del(`key-${store.mode}`);
}

export function setMode(mode) {
  store.mode = mode;
  if (mode) localStorage.setItem('hgo-mode', mode);
  else localStorage.removeItem('hgo-mode');
}

export function seedDemo() {
  const d = demoData(uid, today(), addDays, nextWeekday);
  replaceAll(emptyDB());
  const now = Date.now();
  for (const [col, recs] of Object.entries(d)) {
    for (const r of recs) store.data.collections[col][r.id] = { ...r, createdAt: now, updatedAt: now, createdBy: 'Demonstração', updatedBy: 'Demonstração' };
  }
  emit();
  schedulePersist(100);
}

// Cópia de segurança encriptada para descarregar (ficheiro .db).
export async function exportEncrypted() {
  if (store.mode === 'demo') return JSON.stringify(store.data);
  return sealed();
}

export async function importFile(text, passphrase) {
  let obj;
  if (text.trim().startsWith('{"schema"')) obj = JSON.parse(text);
  else {
    const env = cry.readEnvelope(text);
    const key = await cry.deriveKey(passphrase, env.kdf.salt, env.kdf.iterations);
    obj = await cry.open(env, key);
  }
  const res = mergeIn(obj);
  store.status.dirty = true;
  schedulePersist(200);
  return res;
}

export function rawData() {
  return store.data;
}

// Repor uma cópia: os registos da cópia passam a ser os mais recentes (ganham a fusão)
// e os que não existiam na cópia ficam marcados como apagados.
export async function restoreSnapshot(envelopeText) {
  const env = cry.readEnvelope(envelopeText);
  const obj = await cry.open(env, store.key);
  const snap = normalize(obj);
  const now = Date.now();
  for (const c of COLLECTIONS) {
    const mine = store.data.collections[c];
    for (const id of Object.keys(mine)) if (!snap.collections[c][id]) mine[id] = { id, deleted: true, updatedAt: now, updatedBy: who() };
    for (const [id, r] of Object.entries(snap.collections[c])) mine[id] = { ...r, updatedAt: now };
  }
  changed();
}

export async function wipeDevice() {
  await idb.clearAll();
  localStorage.clear(); // inclui a sessão Microsoft guardada pelo MSAL
  sessionStorage.clear();
}
