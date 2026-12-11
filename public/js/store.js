// Device storage for images and saved texts (IndexedDB, with a memory fallback).
// Images are stored as Blobs, so they are small and work offline.
const NAME = "nexa";
const STORES = ["images", "saved", "vault"];
const mem = { images: new Map(), saved: new Map(), vault: new Map() };
let opening = null;

function open() {
  if (opening) return opening;
  opening = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("no indexedDB"));
    const r = indexedDB.open(NAME, 2);
    r.onupgradeneeded = () => {
      for (const n of STORES) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, { keyPath: "id" });
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  return opening;
}

async function run(store, mode, op, fallback) {
  let db;
  try { db = await open(); } catch { return fallback(); }
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const req = op(t.objectStore(store));
    t.oncomplete = () => resolve(req.result);
    t.onerror = t.onabort = () => reject(t.error || new Error("storage failed"));
  });
}

export const put = (s, o) => run(s, "readwrite", (st) => st.put(o), () => { mem[s].set(o.id, o); });
export const all = (s) => run(s, "readonly", (st) => st.getAll(), () => [...mem[s].values()]);
export const del = (s, id) => run(s, "readwrite", (st) => st.delete(id), () => { mem[s].delete(id); });
export const clear = (s) => run(s, "readwrite", (st) => st.clear(), () => { mem[s].clear(); });

export async function usage() {
  try {
    const e = await navigator.storage.estimate();
    return { used: e.usage || 0, quota: e.quota || 0 };
  } catch { return null; }
}
export async function keepSafe() {
  try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch { return false; }
}
export async function isPersisted() {
  try { return navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : false; } catch { return false; }
}
