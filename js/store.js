// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Lokálna databáza v telefóne (IndexedDB).
import { T } from './i18n.js';
const STORES = { kv: 'key', items: 'key', cards: 'id', history: 'id', totals: 'date', photos: 'id', friends: 'id', msgs: 'id' };
let opening;
const open = () => opening ??= new Promise((ok, no) => {
  const r = indexedDB.open('collector', 3);
  r.onupgradeneeded = () => { for (const [n, k] of Object.entries(STORES)) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, { keyPath: k }); };
  r.onsuccess = () => { const d = r.result; d.onclose = () => { opening = null; }; d.onversionchange = () => { d.close(); opening = null; }; ok(d); };
  r.onerror = () => { opening = null; no(r.error); };
});
async function tx(store, mode, fn) {
  const db = await open();
  return new Promise((ok, no) => {
    const t = db.transaction(store, mode), req = fn(t.objectStore(store));
    t.oncomplete = () => ok(req?.result); t.onerror = t.onabort = () => no(t.error);
  });
}
export const put = (store, value) => tx(store, 'readwrite', s => s.put(value));
export const del = (store, key) => tx(store, 'readwrite', s => s.delete(key));
export const all = store => tx(store, 'readonly', s => s.getAll());
export const clear = store => tx(store, 'readwrite', s => s.clear());
export const getKV = async key => (await tx('kv', 'readonly', s => s.get(key)))?.value;
export const setKV = (key, value) => put('kv', { key, value });

const BACKUP = ['items', 'history', 'totals', 'photos', 'friends', 'msgs'];
export async function exportAll() {
  const out = { app: 'collector', version: 2, exportedAt: new Date().toISOString() };
  for (const s of BACKUP) out[s] = await all(s);
  out.chat = await getKV('chat') ?? null;   // kľúč k správam, aby chat fungoval aj v novom telefóne
  out.me = await getKV('me') ?? null;
  return out;
}
export async function importAll(data) {
  if (data?.app !== 'collector' || !Array.isArray(data.items)) throw new Error(T('Toto nie je záloha z tejto aplikácie.'));
  const good = data.items.every(i => typeof i.key === 'string' && typeof i.cardId === 'string' && typeof i.variant === 'string' && i.qty > 0);
  if (!good) throw new Error(T('Záloha je poškodená.'));
  const hasChat = typeof data.chat?.secret === 'string' && data.chat.key, rows = { ...data };
  if (!hasChat && await getKV('chat')) {   // záloha bez chatu: terajšie rozhovory a prepojenia zostanú
    const mine = new Map((await all('friends')).filter(f => f.chat).map(f => [f.id, f])), old = data.friends ?? [];
    rows.friends = [...old.map(f => mine.has(f.id) ? { ...f, chat: mine.get(f.id).chat, unread: mine.get(f.id).unread } : f), ...[...mine.values()].filter(f => !old.some(o => o.id === f.id))]; delete rows.msgs;
  }
  const db = await open(), stores = BACKUP.filter(s => Array.isArray(rows[s]));   // staršia záloha nemá fotky ani priateľov
  await new Promise((ok, no) => {   // všetko alebo nič
    const t = db.transaction(stores, 'readwrite');
    for (const s of stores) { const st = t.objectStore(s); st.clear(); for (const row of rows[s]) st.put(row); }
    t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error);
  });
  const me = data.me, word = (x, n) => typeof x === 'string' ? x.slice(0, n) : '';
  if (me && typeof me === 'object') await setKV('me', { name: word(me.name, 40), email: word(me.email, 120), avatar: word(me.avatar, 12), photo: /^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(me.photo ?? '') && me.photo.length < 4e5 ? me.photo : undefined });
  if (hasChat) await setKV('chat', { ...data.chat, epoch: null });
}
