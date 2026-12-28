// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Lokálna databáza v telefóne (IndexedDB).
const STORES = { kv: 'key', items: 'key', cards: 'id', history: 'id', totals: 'date', photos: 'id', friends: 'id' };
let opening;
const open = () => opening ??= new Promise((ok, no) => {
  const r = indexedDB.open('collector', 2);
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

const BACKUP = ['items', 'history', 'totals', 'photos', 'friends'];
export async function exportAll() {
  const out = { app: 'collector', version: 2, exportedAt: new Date().toISOString() };
  for (const s of BACKUP) out[s] = await all(s);
  return out;
}
export async function importAll(data) {
  if (data?.app !== 'collector' || !Array.isArray(data.items)) throw new Error('Toto nie je záloha z tejto aplikácie.');
  const good = data.items.every(i => typeof i.key === 'string' && typeof i.cardId === 'string' && typeof i.variant === 'string' && i.qty > 0);
  if (!good) throw new Error('Záloha je poškodená.');
  const db = await open(), stores = BACKUP.filter(s => Array.isArray(data[s]));   // staršia záloha nemá fotky ani priateľov
  await new Promise((ok, no) => {   // všetko alebo nič
    const t = db.transaction(stores, 'readwrite');
    for (const s of stores) { const st = t.objectStore(s); st.clear(); for (const row of data[s]) st.put(row); }
    t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error);
  });
}
