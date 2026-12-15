// Comandos sobre a seleção: inserir, duplicar, agrupar, ordenar, alinhar e distribuir.
import { S, page, selected, scopeList, scopeInfo, scopeMatrix, select, commit, find, touch, emit, setPage } from './store.js';
import { make, renew, scaleObj, walk } from './objects.js';
import { aabb, unionBox, rot, matrix, apply, refitGroup } from './geometry.js';
import { clone, uid, toast, clamp } from '../utils/helpers.js';
import { fitText } from './text.js';
import { ensureFont } from '../fonts.js';
import { newPage } from '../projects.js';
const word = n => n > 1 ? `${n} elementos` : 'elemento';
/** Insere no centro da página (ou no ponto indicado), num tamanho proporcional ao documento. */
export async function insert(type, props = {}, { at = null, fit = null, label } = {}) {
  const d = S.doc, unit = Math.min(d.w, d.h) / 1080; if (type === 'text') await ensureFont({ font: 'Heebo', weight: 700, ...props });
  const o = make(type, props);
  if (fit) { const k = Math.min(d.w * fit / o.w, d.h * fit / Math.max(o.h, 1)); o.w *= k; o.h *= k; } else if (!props.exact) scaleObj(o, unit);
  delete o.exact; const c = at || { x: d.w / 2, y: d.h / 2 }, m = scopeMatrix().inverse(), p = S.scope ? apply(m, c.x, c.y) : c; o.x = p.x - o.w / 2; o.y = p.y - o.h / 2;
  scopeList().push(o); commit(label || 'Inserir ' + o.name.toLowerCase()); select(o.id); return o;
}
/** Ajusta textos e caixas de grupos depois que as fontes carregaram. */
export function refit(o) { if (o.children) { o.children.forEach(refit); refitGroup(o); } else if (o.type === 'text') fitText(o); return o; }
/** Coloca um elemento já montado. anchor usa a posição do padrão 1080 × 1350; cover estica até a borda; under entra acima da foto de fundo e abaixo do resto. */
export async function place(o, { at = null, anchor = false, cover = false, under = false } = {}) {
  const d = S.doc, jobs = []; walk([o], t => { if (t.type === 'text') jobs.push(ensureFont(t)); }); await Promise.all(jobs); refit(o);
  const center = () => { const s = Math.min(d.w, d.h) / 1080 * Math.min(1, 1000 / o.w); scaleObj(o, s); const c = at || { x: d.w / 2, y: d.h / 2 }, p = S.scope ? apply(scopeMatrix().inverse(), c.x, c.y) : c; o.x = p.x - o.w / 2; o.y = p.y - o.h / 2; };
  if (!anchor || (at && !cover && !under)) { center(); scopeList().push(o); }
  else {
    S.scope = null; const s = Math.min(d.w / 1080, d.h / 1350);
    if (cover) { const a = d.w / 1080, b = d.h / 1350; o.x *= a; o.w *= a; o.y *= b; o.h *= b; } else { scaleObj(o, s); o.x += (d.w - 1080 * s) / 2; o.y += (d.h - 1350 * s) / 2; }
    const l = page().children; let i = l.length; if (under) { i = 0; l.forEach((x, k) => { const b = aabb(x); if (b.w * b.h >= d.w * d.h * .8) i = k + 1; }); } l.splice(i, 0, o);
  }
  commit('Inserir ' + o.name.toLowerCase()); select(o.id); return o;
}
export async function insertImage(a, opts = {}) {
  let s = selected(); if (!opts.at && s.length === 1) { let f = null; walk(s, o => { if (!f && o.type === 'image' && !o.assetId && !o.locked) f = o; }); s = [f]; } else s = [];
  if (s[0]) { Object.assign(s[0], { assetId: a.id, name: a.name.replace(/\.\w+$/, ''), zoom: 1, px: .5, py: .5 }); commit('Preencher moldura'); return s[0]; }
  return insert('image', { assetId: a.id, w: a.w, h: a.h, name: a.name.replace(/\.\w+$/, ''), exact: true }, { fit: opts.fit || .6, label: 'Inserir imagem', ...opts });
}
export function remove() { const l = selected().filter(o => !o.locked); if (!l.length) return; const list = scopeList(); for (const o of l) list.splice(list.indexOf(o), 1); const g = scopeInfo(); if (g && !list.length) { const p = find(S.scope); p.list.splice(p.list.indexOf(p.o), 1); S.scope = p.path.at(-1)?.id || null; } S.sel.clear(); commit('Excluir ' + word(l.length)); emit('select'); }
export function duplicate(dx = null, quiet = false) { const l = selected(); if (!l.length) return []; const k = dx ?? Math.min(S.doc.w, S.doc.h) * .02, list = scopeList(), n = l.map(o => { const c = renew(o); c.x += k; c.y += k; c.locked = false; return c; }); list.push(...n); if (!quiet) commit('Duplicar ' + word(l.length)); select(n.map(o => o.id)); return n; }
let clip = null, pasteN = 0;
export function copy() { const l = selected(); if (!l.length) return false; clip = { objs: clone(l), pageId: S.pageId, docId: S.doc.id }; pasteN = 0; return JSON.stringify({ creativeStudio: 1, objs: clip.objs }); }
export function paste(data) {
  let objs = clip?.objs; if (data) { try { const j = JSON.parse(data); if (j.creativeStudio && Array.isArray(j.objs)) objs = j.objs; } catch { return false; } } if (!objs?.length) return false;
  const k = clip?.pageId === S.pageId ? Math.min(S.doc.w, S.doc.h) * .02 * ++pasteN : 0, n = objs.map(o => { const c = renew(o); c.x += k; c.y += k; return c; }); scopeList().push(...n); commit('Colar ' + word(n.length)); select(n.map(o => o.id));
  walk(n, async o => { if (o.type === 'text') { await ensureFont(o); touch(); } }); return true;
}
export function group() { const l = selected().filter(o => !o.locked); if (l.length < 2) return toast('Selecione dois ou mais elementos para agrupar.'); const list = scopeList(), b = unionBox(l.map(aabb)), g = make('group', { x: b.x, y: b.y, w: b.w, h: b.h, children: l }), at = list.indexOf(l.at(-1)) - l.length + 1; for (const o of l) { list.splice(list.indexOf(o), 1); o.x -= b.x; o.y -= b.y; } list.splice(at, 0, g); commit('Agrupar'); select(g.id); }
export function ungroup() {
  const gs = selected().filter(o => o.type === 'group' && !o.locked); if (!gs.length) return; const list = scopeList(), ids = [];
  for (const g of gs) { const m = matrix(g), one = !!g.flipX !== !!g.flipY; for (const c of g.children) { const p = apply(m, c.x + c.w / 2, c.y + c.h / 2); c.x = p.x - c.w / 2; c.y = p.y - c.h / 2; c.rot = norm360((g.rot || 0) + (one ? -1 : 1) * (c.rot || 0)); if (g.flipX) c.flipX = !c.flipX; if (g.flipY) c.flipY = !c.flipY; c.opacity = (c.opacity ?? 1) * (g.opacity ?? 1); ids.push(c.id); } list.splice(list.indexOf(g), 1, ...g.children); }
  commit('Desagrupar'); select(ids);
}
export const norm360 = a => { a = ((a % 360) + 360) % 360; return a > 180 ? +(a - 360).toFixed(4) : +a.toFixed(4); };
export function order(mode) {
  const list = scopeList(), l = selected(); if (!l.length) return; const set = new Set(l);
  if (mode === 'front') { const r = list.filter(o => !set.has(o)); list.splice(0, list.length, ...r, ...l); } else if (mode === 'back') { const r = list.filter(o => !set.has(o)); list.splice(0, list.length, ...l, ...r); }
  else if (mode === 'up') { for (let i = list.length - 2; i >= 0; i--) if (set.has(list[i]) && !set.has(list[i + 1])) [list[i], list[i + 1]] = [list[i + 1], list[i]]; } else for (let i = 1; i < list.length; i++) if (set.has(list[i]) && !set.has(list[i - 1])) [list[i], list[i - 1]] = [list[i - 1], list[i]];
  commit('Mudar ordem');
}
export function toggle(prop, l = selected()) { if (!l.length) return; const v = !l.every(o => o[prop]); l.forEach(o => { o[prop] = v; }); commit({ locked: v ? 'Bloquear' : 'Desbloquear', hidden: v ? 'Ocultar' : 'Exibir', flipX: 'Espelhar na horizontal', flipY: 'Espelhar na vertical' }[prop]); emit('select'); }
/** Um elemento alinha com a página; vários alinham entre si. */
export function align(mode) {
  const l = selected().filter(o => !o.locked); if (!l.length) return; const g = scopeInfo()?.o, T = l.length > 1 ? unionBox(l.map(aabb)) : g ? { x: 0, y: 0, w: g.w, h: g.h } : { x: 0, y: 0, w: S.doc.w, h: S.doc.h };
  for (const o of l) { const b = aabb(o); if (mode === 'al') o.x += T.x - b.x; if (mode === 'ac') o.x += T.x + T.w / 2 - b.x - b.w / 2; if (mode === 'ar') o.x += T.x + T.w - b.x - b.w; if (mode === 'at') o.y += T.y - b.y; if (mode === 'am') o.y += T.y + T.h / 2 - b.y - b.h / 2; if (mode === 'ab') o.y += T.y + T.h - b.y - b.h; } commit('Alinhar');
}
export function distribute(ax) { const l = selected().filter(o => !o.locked); if (l.length < 3) return toast('Selecione três ou mais elementos para distribuir.'); const d = ax === 'x' ? 'w' : 'h', a = l.map(o => ({ o, b: aabb(o) })).sort((p, q) => p.b[ax] + p.b[d] / 2 - q.b[ax] - q.b[d] / 2), total = a.reduce((s, i) => s + i.b[d], 0), span = Math.max(...a.map(i => i.b[ax] + i.b[d])) - a[0].b[ax], gap = (span - total) / (a.length - 1); let p = a[0].b[ax]; for (const i of a) { i.o[ax] += p - i.b[ax]; p += i.b[d] + gap; } commit('Igualar espaçamentos'); }
/** Iguala ao primeiro elemento da lista de camadas que está mais à frente. */
export function matchSize(dim) { const l = selected().filter(o => !o.locked && o.type !== 'line'); if (l.length < 2) return; const ref = l.at(-1)[dim]; for (const o of l) { const c = { x: o.x + o.w / 2, y: o.y + o.h / 2 }; if (o.type === 'group') { const s = ref / o[dim]; const keep = { x: o.x, y: o.y }; scaleObj(o, s); Object.assign(o, keep); } else if (o.type === 'text') { if (dim === 'w') { o.w = ref; fitText(o); } } else o[dim] = ref; o.x = c.x - o.w / 2; o.y = c.y - o.h / 2; } commit(dim === 'w' ? 'Igualar larguras' : 'Igualar alturas'); }
export function nudge(dx, dy) { const l = selected().filter(o => !o.locked); if (!l.length) return; for (const o of l) { o.x += dx; o.y += dy; } touch(); }

/* Páginas */
export function addPage(at = S.doc.pages.findIndex(p => p.id === S.pageId) + 1) { const p = newPage({ bg: clone(page().bg) }); S.doc.pages.splice(at, 0, p); setPage(p.id); commit('Adicionar página'); }
export function dupPage(id) { const i = S.doc.pages.findIndex(p => p.id === id), p = clone(S.doc.pages[i]); p.id = uid('p'); p.children = p.children.map(renew); S.doc.pages.splice(i + 1, 0, p); setPage(p.id); commit('Duplicar página'); }
export function delPage(id) { if (S.doc.pages.length < 2) return toast('O projeto precisa ter pelo menos uma página.'); const i = S.doc.pages.findIndex(p => p.id === id); S.doc.pages.splice(i, 1); setPage(S.doc.pages[clamp(i, 0, S.doc.pages.length - 1)].id); commit('Excluir página'); toast('Página excluída.'); }
export function movePage(id, to) { const i = S.doc.pages.findIndex(p => p.id === id); if (i < 0 || i === to) return; const [p] = S.doc.pages.splice(i, 1); S.doc.pages.splice(to, 0, p); commit('Reordenar páginas'); emit('page'); }
/** Muda o tamanho do documento. fit = escala o conteúdo para caber, centralizado. */
export function resizeDoc({ w, h, unit, dpi, bleed, margin, fit }) {
  const d = S.doc, s = Math.min(w / d.w, h / d.h); if (w !== d.w || h !== d.h) for (const p of d.pages) for (const o of p.children) if (fit) { scaleObj(o, s); o.x += (w - d.w * s) / 2; o.y += (h - d.h * s) / 2; } else { o.x += (w - d.w) / 2; o.y += (h - d.h) / 2; }
  if (w !== d.w || h !== d.h) d.guides = { x: [], y: [] }; Object.assign(d, { w, h, unit, dpi, bleed, margin }); commit('Redimensionar documento'); emit('page');
}
export { rot, refitGroup };
