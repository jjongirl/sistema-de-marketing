// Biblioteca de mídia: guarda os arquivos uma única vez e mantém em memória só os que estão em uso.
import * as db from './database.js';
import { uid } from './utils/helpers.js';
import { sniffImage, sanitizeSVG, MAX_IMAGE } from './utils/validation.js';
const cache = new Map(), waiting = new Map(), listeners = new Set();
export const onAssetReady = fn => { listeners.add(fn); return () => listeners.delete(fn); };
/** Devolve a imagem pronta para desenhar, ou null enquanto carrega. */
export function getImage(id, gray = false) { if (!id) return null; const c = cache.get(id); if (c) return gray && c.img ? c.gray ||= toGray(c.img) : c.img; load(id); return null; }
/** Versão em preto e branco, feita uma vez por imagem. Usa os mesmos pesos do filtro do SVG exportado. */
function toGray(img) { const k = Math.min(1, 4096 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k)); const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height), p = d.data; for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = .2126 * p[i] + .7152 * p[i + 1] + .0722 * p[i + 2]; x.putImageData(d, 0, 0); return c; }
export function load(id) {
  if (cache.has(id)) return Promise.resolve(cache.get(id));
  if (waiting.has(id)) return waiting.get(id);
  const p = (async () => {
    const a = id.startsWith('brand:') ? await brandAsset(id) : await db.get('assets', id);
    if (!a) { const e = { img: null, missing: true }; cache.set(id, e); return e; }
    const url = URL.createObjectURL(a.blob), img = new Image(); img.src = url;
    try { await img.decode(); } catch { URL.revokeObjectURL(url); const e = { img: null, missing: true }; cache.set(id, e); return e; }
    const e = { img, url, w: a.w, h: a.h, blob: a.blob, name: a.name, type: a.type }; cache.set(id, e); return e;
  })().finally(() => { waiting.delete(id); listeners.forEach(f => f(id)); });
  waiting.set(id, p); return p;
}
export const isMissing = id => cache.get(id)?.missing;
export function releaseAll() { for (const [, c] of cache) if (c.url) URL.revokeObjectURL(c.url); cache.clear(); }
async function brandAsset(id) {
  const path = id.slice(6); if (!/^[a-z0-9-]+\.(svg|png|jpg)$/.test(path)) return null;
  const r = await fetch('assets/brands/' + path); if (!r.ok) return null;
  const raw = await r.blob(), svg = path.endsWith('.svg');
  if (svg) { const s = sanitizeSVG(await raw.text()); return { blob: new Blob([s.svg], { type: 'image/svg+xml' }), w: s.w, h: s.h, name: path, type: 'image/svg+xml' }; }
  const b = await createImageBitmap(raw), o = { blob: raw, w: b.width, h: b.height, name: path, type: raw.type }; b.close(); return o;
}
export async function addFile(file) {
  if (file.size > MAX_IMAGE) throw new Error(`"${file.name}" passa do limite de 40 MB.`);
  const type = await sniffImage(file); if (!type) throw new Error(`"${file.name || 'Arquivo'}" não é uma imagem PNG, JPG, WEBP, GIF ou SVG.`);
  let blob = new Blob([file], { type }), w, h;
  if (type === 'image/svg+xml') { const s = sanitizeSVG(await file.text()); blob = new Blob([s.svg], { type }); w = s.w; h = s.h; }
  const u = URL.createObjectURL(blob), i = new Image(); i.src = u;
  try { await i.decode(); } catch { throw new Error(`"${file.name}" está corrompido ou não pôde ser aberto.`); } finally { URL.revokeObjectURL(u); }
  w ||= i.naturalWidth; h ||= i.naturalHeight;
  const a = { id: uid('a'), name: (file.name || 'imagem colada').slice(0, 140), type, w, h, size: blob.size, createdAt: Date.now(), blob };
  await db.put('assets', a); return a;
}
export const usedAssets = pages => { const s = new Set(), walk = l => l.forEach(o => { if (o.assetId) s.add(o.assetId); if (o.children) walk(o.children); }); pages.forEach(p => walk(p.children)); return s; };
