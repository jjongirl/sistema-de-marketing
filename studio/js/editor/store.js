// Estado do documento aberto, seleção e histórico. Os painéis e a prancheta conversam por eventos.
import { clone } from '../utils/helpers.js';
import { matrix, refitGroup, aabb, unionBox } from './geometry.js';
import { walk } from './objects.js';
export const S = { doc: null, pageId: null, sel: new Set(), scope: null, view: { z: 1, x: 0, y: 0 }, tool: 'select', editing: null, crop: null };
const subs = new Map();
export const on = (ev, fn) => { ev.split(' ').forEach(e => { if (!subs.has(e)) subs.set(e, new Set()); subs.get(e).add(fn); }); };
export const emit = (ev, a) => subs.get(ev)?.forEach(f => f(a));
export const clearSubs = () => subs.clear();
export const page = () => S.doc.pages.find(p => p.id === S.pageId) || S.doc.pages[0];
export function find(id, pg = page()) { let r = null; const go = (l, path) => { for (const o of l) { if (o.id === id) { r = { o, list: l, path }; return true; } if (o.children && go(o.children, [...path, o])) return true; } return false; }; go(pg.children, []); return r; }
export const scopeInfo = () => S.scope ? find(S.scope) : null;
export const scopeList = () => scopeInfo()?.o.children || page().children;
export function scopeMatrix() { const f = scopeInfo(); if (!f) return new DOMMatrix(); let m = new DOMMatrix(); for (const g of [...f.path, f.o]) m = m.multiply(matrix(g)); return m; }
export const selected = () => scopeList().filter(o => S.sel.has(o.id));
export const selBox = (l = selected()) => unionBox(l.map(aabb));
export function select(ids, add = false) { if (!add) S.sel.clear(); for (const i of [].concat(ids || [])) S.sel.has(i) && add ? S.sel.delete(i) : S.sel.add(i); emit('select'); }
export function setScope(id) { S.scope = id; S.sel.clear(); emit('select'); }
/** Seleciona um elemento em qualquer nível, entrando no grupo certo. */
export function reveal(id, add = false) { const f = find(id); if (!f) return; const sc = f.path.at(-1)?.id || null; if (sc !== S.scope) { S.scope = sc; S.sel.clear(); add = false; } select(id, add); }
export function setPage(id) { S.pageId = id; S.scope = null; S.sel.clear(); emit('page'); emit('select'); }
/** Mudança ao vivo, sem registrar no histórico. */
export const touch = () => emit('change');

const snap = () => JSON.stringify({ name: S.doc.name, w: S.doc.w, h: S.doc.h, unit: S.doc.unit, dpi: S.doc.dpi, bleed: S.doc.bleed, margin: S.doc.margin, guides: S.doc.guides, pages: S.doc.pages });
export const H = { list: [], i: -1 };
export function resetHistory() { H.list = [{ label: 'Abertura', s: snap(), pageId: S.pageId, at: Date.now() }]; H.i = 0; emit('history'); }
export function commit(label) {
  for (const p of S.doc.pages) { const fix = l => { for (const o of l) if (o.type === 'group') { fix(o.children); refitGroup(o); } }; fix(p.children); }
  emit('change'); const s = snap(); if (H.list[H.i]?.s === s) return;
  H.list.splice(H.i + 1); H.list.push({ label, s, pageId: S.pageId, at: Date.now() });
  let size = H.list.reduce((a, b) => a + b.s.length, 0); while (H.list.length > 2 && (H.list.length > 120 || size > 4e7)) size -= H.list.shift().s.length; // memória sob controle
  H.i = H.list.length - 1; emit('history'); emit('commit');
}
export function restore(data, pageId) {
  Object.assign(S.doc, typeof data === 'string' ? JSON.parse(data) : clone(data)); S.editing = S.crop = null;
  if (!S.doc.pages.some(p => p.id === S.pageId) || (pageId && pageId !== S.pageId && S.doc.pages.some(p => p.id === pageId))) S.pageId = S.doc.pages.some(p => p.id === pageId) ? pageId : S.doc.pages[0].id;
  if (S.scope && !find(S.scope)) S.scope = null; const ids = new Set(); walk(scopeList(), o => ids.add(o.id)); for (const i of [...S.sel]) if (!ids.has(i)) S.sel.delete(i);
  emit('page'); emit('select'); emit('change');
}
export function jump(i) { if (i < 0 || i >= H.list.length || i === H.i) return; H.i = i; restore(H.list[i].s, H.list[i].pageId); emit('history'); emit('commit'); }
export const undo = () => jump(H.i - 1), redo = () => jump(H.i + 1);
