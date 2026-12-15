// IndexedDB: armazenamento principal. Cada coleção tem chave "id".
const NAME = 'creative-studio', VERSION = 1;
const STORES = ['meta', 'projects', 'folders', 'assets', 'versions', 'fonts', 'templates'];
let dbp = null, mem = null;
export const isMemory = () => !!mem;
function open() {
  return dbp ||= new Promise(res => {
    const fall = () => { mem = Object.fromEntries(STORES.map(s => [s, new Map()])); res(null); };
    let r; try { r = indexedDB.open(NAME, VERSION); } catch { return fall(); }
    r.onupgradeneeded = () => { for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) { const st = r.result.createObjectStore(s, { keyPath: 'id' }); if (s === 'versions') st.createIndex('projectId', 'projectId'); } };
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); res(r.result); };
    r.onerror = r.onblocked = fall;
  });
}
const wrap = r => new Promise((a, b) => { r.onsuccess = () => a(r.result); r.onerror = () => b(r.error); });
export async function get(s, id) { const d = await open(); return d ? wrap(d.transaction(s).objectStore(s).get(id)) : structuredClone(mem[s].get(id)); }
export async function all(s) { const d = await open(); return d ? wrap(d.transaction(s).objectStore(s).getAll()) : [...mem[s].values()].map(v => structuredClone(v)); }
/** Grava vários registros numa transação só: ou grava tudo, ou nada. */
export async function putMany(entries) {
  const d = await open(); if (!d) { for (const [s, v] of entries) mem[s].set(v.id, structuredClone(v)); return; }
  return new Promise((a, b) => { const t = d.transaction([...new Set(entries.map(e => e[0]))], 'readwrite'); for (const [s, v] of entries) t.objectStore(s).put(v); t.oncomplete = () => a(); t.onerror = t.onabort = () => b(t.error || new Error('A gravação foi interrompida.')); });
}
export const put = (s, v) => putMany([[s, v]]);
export async function delMany(entries) {
  const d = await open(); if (!d) { for (const [s, id] of entries) mem[s].delete(id); return; } if (!entries.length) return;
  return new Promise((a, b) => { const t = d.transaction([...new Set(entries.map(e => e[0]))], 'readwrite'); for (const [s, id] of entries) t.objectStore(s).delete(id); t.oncomplete = () => a(); t.onerror = () => b(t.error); });
}
export const del = (s, id) => delMany([[s, id]]);
export async function versionsOf(projectId) { const d = await open(); const l = d ? await wrap(d.transaction('versions').objectStore('versions').index('projectId').getAll(projectId)) : [...mem.versions.values()].filter(v => v.projectId === projectId); return l.sort((a, b) => b.at - a.at); }
