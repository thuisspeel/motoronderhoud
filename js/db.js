'use strict';
/* ==========================================================================
   db.js — lokale opslag in IndexedDB
   Alles blijft op dit apparaat. Er wordt niets naar een server gestuurd.
   ========================================================================== */

const DB = (() => {
  const STORES = ['motorcycles', 'mileage', 'records', 'tasks', 'categories', 'meta'];
  let db = null;

  function open(name) {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window) || !window.indexedDB) { reject(new Error('geen-indexeddb')); return; }
      let r;
      try { r = indexedDB.open(name, 1); } catch (e) { reject(e); return; }
      r.onupgradeneeded = () => {
        const d = r.result;
        STORES.forEach(s => {
          if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: s === 'meta' ? 'key' : 'id' });
        });
      };
      r.onsuccess = () => {
        db = r.result;
        db.onversionchange = () => { db.close(); };
        resolve();
      };
      r.onerror = () => reject(r.error || new Error('open-mislukt'));
      r.onblocked = () => reject(new Error('geblokkeerd'));
    });
  }

  function done(t) {
    return new Promise((res, rej) => {
      t.oncomplete = () => res();
      t.onerror = () => rej(t.error || new Error('transactie-mislukt'));
      t.onabort = () => rej(t.error || new Error('transactie-afgebroken'));
    });
  }

  function getAll(name) {
    return new Promise((res, rej) => {
      const r = db.transaction(name, 'readonly').objectStore(name).getAll();
      r.onsuccess = () => res(r.result || []);
      r.onerror = () => rej(r.error);
    });
  }

  function put(name, obj) { const t = db.transaction(name, 'readwrite'); t.objectStore(name).put(obj); return done(t); }
  function del(name, id) { const t = db.transaction(name, 'readwrite'); t.objectStore(name).delete(id); return done(t); }

  /** Meerdere wijzigingen in één keer: alles slaagt of niets. map = { store: { put:[...], del:[...] } } */
  function batch(map, clearFirst = false) {
    const names = Object.keys(map);
    const t = db.transaction(clearFirst ? STORES : names, 'readwrite');
    if (clearFirst) STORES.forEach(s => t.objectStore(s).clear());
    names.forEach(s => {
      const os = t.objectStore(s);
      (map[s].put || []).forEach(o => os.put(o));
      (map[s].del || []).forEach(id => os.delete(id));
    });
    return done(t);
  }

  function close() { if (db) db.close(); db = null; }
  function deleteDatabase(name) {
    close();
    return new Promise((res, rej) => {
      const r = indexedDB.deleteDatabase(name);
      r.onsuccess = () => res();
      r.onerror = () => rej(r.error);
      r.onblocked = () => res();
    });
  }
  return { STORES, open, getAll, put, del, batch, close, deleteDatabase };
})();

/* Gegevens in het geheugen. Elke wijziging gaat eerst naar IndexedDB en pas daarna naar het geheugen,
   zodat het scherm nooit iets laat zien dat niet echt is opgeslagen. */
const Data = {
  motorcycles: [], mileage: [], records: [], tasks: [], categories: [],
  meta: { settings: { ...DEFAULT_SETTINGS } },
  skipped: 0,

  get settings() { return this.meta.settings; },

  async load() {
    this.skipped = 0;
    for (const s of DATA_STORES) {
      const all = await DB.getAll(s);
      this[s] = all.filter(x => {
        const ok = x && typeof x.id === 'string' && (s === 'categories' || s === 'motorcycles' || typeof x.motorcycleId === 'string');
        if (!ok) this.skipped++;
        return ok;
      });
    }
    const meta = await DB.getAll('meta');
    this.meta = {};
    meta.forEach(x => { this.meta[x.key] = x.value; });
    this.meta.settings = { ...DEFAULT_SETTINGS, ...(this.meta.settings || {}) };
  },

  async save(store, obj) {
    const now = nowISO();
    const item = { ...obj, gewijzigdOp: now, aangemaaktOp: obj.aangemaaktOp || now };
    await DB.put(store, item);
    const i = this[store].findIndex(x => x.id === item.id);
    if (i >= 0) this[store][i] = item; else this[store].push(item);
    return item;
  },

  async remove(store, id) {
    await DB.del(store, id);
    this[store] = this[store].filter(x => x.id !== id);
  },

  /** Verwijdert meerdere items uit meerdere stores in één transactie. map = { store: [ids] } */
  async removeMany(map) {
    const b = {};
    Object.keys(map).forEach(s => { b[s] = { del: map[s] }; });
    await DB.batch(b);
    Object.keys(map).forEach(s => { const ids = new Set(map[s]); this[s] = this[s].filter(x => !ids.has(x.id)); });
  },

  async setMeta(key, value) {
    await DB.put('meta', { key, value });
    this.meta[key] = value;
  },

  async saveSettings(changes) {
    const next = { ...this.meta.settings, ...changes };
    await DB.put('meta', { key: 'settings', value: next });
    this.meta.settings = next;
  }
};
