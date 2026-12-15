// Prancheta: vista, réguas, guias, seleção com o mouse, transformação e encaixe.
import { S, on, emit, page, find, scopeList, scopeMatrix, scopeInfo, selected, select, setScope, commit, touch } from './store.js';
import { drawPage, hits, cropRect } from './render.js';
import { matrix, apply, corners, aabb, unionBox, overlaps, rot, bounds, center } from './geometry.js';
import { make, scaleObj, KINDS } from './objects.js';
import { fitText, fontCSS, layout } from './text.js';
import { duplicate, insert, norm360 } from './actions.js';
import { prefs } from '../state.js';
import { clone, clamp, h, $ } from '../utils/helpers.js';
import { fromPx, DEC, UNITS } from '../utils/units.js';
import { getImage } from '../assets.js';
import { paintOf } from './render.js';
const CY = '#009FE3', MG = '#E6007E', RULER = 20;
let stage, scene, over, sx, ox, rh, rv, dpr = 1, W = 0, Ht = 0, dirty = 3, raf = 0, drag = null, space = false, snaps = [], hover = null, ptrs = new Map(), pinch = null, ro;
export const invalidate = (k = 3) => { dirty |= k; raf ||= requestAnimationFrame(paint); };
export const toPage = (cx, cy) => { const r = stage.getBoundingClientRect(); return { x: (cx - r.left - S.view.x) / S.view.z, y: (cy - r.top - S.view.y) / S.view.z }; };
const local = e => { const p = toPage(e.clientX, e.clientY); if (!S.scope) return p; return apply(scopeMatrix().inverse(), p.x, p.y); };
export function mount(el) {
  stage = el; scene = h('canvas', { class: 'cv' }); over = h('canvas', { class: 'cv' }); rh = h('canvas', { class: 'rh' }); rv = h('canvas', { class: 'rv' }); stage.append(scene, over, rh, rv); sx = scene.getContext('2d'); ox = over.getContext('2d');
  stage.addEventListener('pointerdown', down); stage.addEventListener('pointermove', move); stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up); stage.addEventListener('dblclick', dbl); stage.addEventListener('wheel', wheel, { passive: false }); stage.addEventListener('pointerleave', () => { if (!drag) { hover = null; invalidate(2); } });
  ro = new ResizeObserver(size); ro.observe(stage); size(); on('change page', () => invalidate()); on('select', () => { hover = null; invalidate(2); });
}
export function unmount() { ro?.disconnect(); cancelAnimationFrame(raf); raf = 0; drag = null; snaps = []; ptrs.clear(); pinch = null; space = false; }
function size() { dpr = Math.min(devicePixelRatio || 1, 2); const w = stage.clientWidth, hh = stage.clientHeight; if (!w || !hh) return; if (W) { S.view.x += (w - W) / 2; S.view.y += (hh - Ht) / 2; } W = w; Ht = hh; for (const c of [scene, over]) { c.width = W * dpr; c.height = Ht * dpr; } rh.width = W * dpr; rh.height = RULER * dpr; rv.width = RULER * dpr; rv.height = Ht * dpr; emit('view'); invalidate(); }
export function fit(box = null) { const d = S.doc, b = box || { x: -d.bleed, y: -d.bleed, w: d.w + 2 * d.bleed, h: d.h + 2 * d.bleed }, r = prefs.rulers ? RULER : 0, pad = W < 500 ? 20 : 56, z = clamp(Math.min((W - r - pad * 2) / b.w, (Ht - r - 28 - 72) / b.h), .01, box ? 8 : 4); S.view = { z, x: r + (W - r - b.w * z) / 2 - b.x * z, y: r + 28 + (Ht - r - 100 - b.h * z) / 2 - b.y * z }; emit('view'); invalidate(); }
export function zoomTo(z, cx = W / 2, cy = Ht / 2) { z = clamp(z, .01, 32); const v = S.view, k = z / v.z; S.view = { z, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k }; emit('view'); invalidate(); }
function wheel(e) { e.preventDefault(); const r = stage.getBoundingClientRect(); if (S.crop && !e.ctrlKey && !e.metaKey) { const o = find(S.crop)?.o; if (o) { o.zoom = clamp((o.zoom || 1) * Math.exp(-e.deltaY * .0015), 1, 12); touch(); emit('props'); } return; } if (e.ctrlKey || e.metaKey) zoomTo(S.view.z * Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0022) * (Math.abs(e.deltaY) < 30 ? 3 : 1)), e.clientX - r.left, e.clientY - r.top); else { const k = e.deltaMode ? 24 : 1; S.view.x -= (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * k; S.view.y -= (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * k; emit('view'); invalidate(); } }
export const setSpace = v => { space = v; cursor(); };

/* ---------- Desenho ---------- */
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function paint() {
  raf = 0; if (!S.doc || !W) return; const { z, x, y } = S.view, d = S.doc, pg = page();
  if (dirty & 1) {
    sx.setTransform(dpr, 0, 0, dpr, 0, 0); sx.fillStyle = css('--canvas'); sx.fillRect(0, 0, W, Ht); const bl = prefs.bleed ? d.bleed : 0;
    sx.save(); sx.beginPath(); sx.rect(x - bl * z, y - bl * z, (d.w + 2 * bl) * z, (d.h + 2 * bl) * z); sx.shadowColor = 'rgba(0,0,0,.22)'; sx.shadowBlur = 18 * dpr; sx.shadowOffsetY = 4 * dpr; sx.fillStyle = '#fff'; sx.fill(); sx.shadowColor = 'transparent'; sx.clip();
    sx.setTransform(dpr * z, 0, 0, dpr * z, dpr * x, dpr * y); drawPage(sx, d, pg, { pad: bl, ui: true, skip: S.editing }); sx.restore();
    if (prefs.rulers) rulers();
  }
  dirty = 0; overlay(d, pg);
}
function overlay(d, pg) {
  const { z, x, y } = S.view, c = ox; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, Ht); const X = v => Math.round(x + v * z) + .5, Y = v => Math.round(y + v * z) + .5;
  const line = (a, b, e, f, col, dash = [], w = 1) => { c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash); c.beginPath(); c.moveTo(a, b); c.lineTo(e, f); c.stroke(); c.setLineDash([]); };
  const rect = (a, b, w, hh, col, dash = []) => { c.strokeStyle = col; c.lineWidth = 1; c.setLineDash(dash); c.strokeRect(a, b, w, hh); c.setLineDash([]); };
  if (prefs.grid && prefs.gridSize * z > 5) { c.save(); c.beginPath(); c.rect(x, y, d.w * z, d.h * z); c.clip(); for (let g = prefs.gridSize; g < d.w; g += prefs.gridSize) line(X(g), y, X(g), y + d.h * z, 'rgba(0,120,180,.22)'); for (let g = prefs.gridSize; g < d.h; g += prefs.gridSize) line(x, Y(g), x + d.w * z, Y(g), 'rgba(0,120,180,.22)'); c.restore(); }
  if (prefs.bleed && d.bleed) { rect(X(0), Y(0), d.w * z, d.h * z, '#D4322A'); }
  if (prefs.margins && d.margin) rect(X(d.margin), Y(d.margin), (d.w - 2 * d.margin) * z, (d.h - 2 * d.margin) * z, CY, [4, 4]);
  for (const g of d.guides.x) line(X(g), 0, X(g), Ht, CY); for (const g of d.guides.y) line(0, Y(g), W, Y(g), CY);
  if (drag?.kind === 'guide' && drag.v != null) drag.ax === 'x' ? line(X(drag.v), 0, X(drag.v), Ht, MG) : line(0, Y(drag.v), W, Y(drag.v), MG);
  for (const s of snaps) s.ax === 'x' ? line(X(s.v), Y(s.a), X(s.v), Y(s.b), MG) : line(X(s.a), Y(s.v), X(s.b), Y(s.v), MG);
  const M = scopeMatrix(), scr = p => { const q = apply(M, p.x, p.y); return { x: x + q.x * z, y: y + q.y * z }; };
  const quad = (o, col, w = 1, dash = []) => { const q = corners(o).map(scr); c.beginPath(); q.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.closePath(); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = w + 2; c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash); c.stroke(); c.setLineDash([]); return q; };
  const sc = scopeInfo(); if (sc) { c.save(); const pm = sc.path.reduce((m, g) => m.multiply(matrix(g)), new DOMMatrix()), q = corners(sc.o).map(p => apply(pm, p.x, p.y)); c.strokeStyle = CY; c.setLineDash([5, 4]); c.beginPath(); q.forEach((p, i) => i ? c.lineTo(x + p.x * z, y + p.y * z) : c.moveTo(x + p.x * z, y + p.y * z)); c.closePath(); c.stroke(); c.restore(); }
  if (hover && !drag && !S.sel.has(hover.id) && !S.editing) quad(hover, CY, 1.5);
  if (S.editing) return; const sel = selected();
  if (S.crop) { const o = find(S.crop)?.o, img = o && getImage(o.assetId); if (o && img) { const r = cropRect(o, img.naturalWidth, img.naturalHeight), m = M.multiply(matrix(o)); c.save(); c.globalAlpha = .35; c.setTransform(dpr * z, 0, 0, dpr * z, dpr * x, dpr * y); c.transform(m.a, m.b, m.c, m.d, m.e, m.f); c.beginPath(); c.rect(-1e5, -1e5, 2e5, 2e5); c.rect(0, 0, o.w, o.h); c.clip('evenodd'); c.drawImage(img, -r.sx * r.s, -r.sy * r.s, img.naturalWidth * r.s, img.naturalHeight * r.s); c.restore(); quad(o, MG, 2); } return; }
  const dot = (p, sq) => { c.fillStyle = '#fff'; c.strokeStyle = CY; c.lineWidth = 1.5; c.beginPath(); sq ? c.roundRect(p.x - 4.5, p.y - 4.5, 9, 9, 2) : c.arc(p.x, p.y, 5, 0, 7); c.fill(); c.stroke(); };
  for (const o of sel) if (o.type !== 'line') quad(o, CY, sel.length > 1 ? 1 : 1.5); else { const [a, b] = corners(o).map(scr); line(a.x, a.y, b.x, b.y, CY, [], 1); }
  if (sel.length > 1) { const b = unionBox(sel.map(aabb)); quad({ ...b, rot: 0 }, CY, 1.5); }
  if (sel.length && !(drag && drag.moved && drag.kind === 'move') && !sel.some(o => o.locked)) for (const k of handles()) dot(k.p, k.sq);
  if (drag?.kind === 'marquee' && drag.box) { const b = drag.box; c.fillStyle = 'rgba(0,159,227,.1)'; c.strokeStyle = CY; c.lineWidth = 1; const p = { x: x + b.x * z, y: y + b.y * z }; c.fillRect(p.x, p.y, b.w * z, b.h * z); c.strokeRect(p.x, p.y, b.w * z, b.h * z); }
  if (drag?.kind === 'draw' && drag.pts) { c.save(); c.translate(x, y); c.scale(z, z); c.strokeStyle = '#132957'; c.lineWidth = drag.sw; c.lineCap = c.lineJoin = 'round'; c.beginPath(); drag.pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke(); c.restore(); }
  if (drag?.moved && ['move', 'resize', 'rotate', 'create', 'end'].includes(drag.kind) && sel.length) { const b = unionBox(sel.map(aabb)), u = d.unit, f = v => fromPx(v, u, d.dpi).toFixed(DEC[u]).replace('.', ','), t = drag.kind === 'rotate' ? `${Math.round(sel[0].rot)}°` : drag.kind === 'move' ? `${f(b.x)} ; ${f(b.y)} ${UNITS[u]}` : `${f(sel.length === 1 ? sel[0].w : b.w)} × ${f(sel.length === 1 ? sel[0].h : b.h)} ${UNITS[u]}`, q = [{ x: b.x, y: b.y + b.h }, { x: b.x + b.w, y: b.y + b.h }, { x: b.x, y: b.y }, { x: b.x + b.w, y: b.y }].map(scr), cx = (Math.min(...q.map(p => p.x)) + Math.max(...q.map(p => p.x))) / 2, cy = Math.min(Ht - 30, Math.max(...q.map(p => p.y)) + 14); c.font = '600 12px "Hanken Grotesk",sans-serif'; const w = c.measureText(t).width + 14; c.fillStyle = '#17181A'; c.beginPath(); c.roundRect(cx - w / 2, cy, w, 22, 5); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, cx, cy + 11.5); }
}
/** Alças visíveis da seleção, em pixels da tela. */
function handles() {
  const sel = selected(); if (!sel.length || S.tool !== 'select') return []; const { z, x, y } = S.view, M = scopeMatrix(), scr = p => { const q = apply(M, p.x, p.y); return { x: x + q.x * z, y: y + q.y * z }; };
  if (sel.length === 1 && sel[0].type === 'line') { const c = corners(sel[0]); return [{ id: 'p1', p: scr(c[0]) }, { id: 'p2', p: scr(c[1]) }]; }
  const o = sel.length === 1 ? sel[0] : { ...unionBox(sel.map(aabb)), rot: 0 }, m = matrix(o, false), at = (a, b) => scr(apply(m, o.w * a, o.h * b)), sw = o.w * z, sh = o.h * z, out = [];
  const up = at(.5, 0), cc = at(.5, .5), dx = up.x - cc.x, dy = up.y - cc.y, l = Math.hypot(dx, dy) || 1; out.push({ id: 'rot', p: l > 1 ? { x: up.x + dx / l * 26, y: up.y + dy / l * 26 } : { x: up.x, y: up.y - 26 } });
  const sides = sel.length === 1 && o.type !== 'group'; if (sides && sh > 26) out.push({ id: 'e', hx: 1, hy: 0, p: at(1, .5), sq: 1 }, { id: 'w', hx: -1, hy: 0, p: at(0, .5), sq: 1 }); if (sides && sw > 26 && o.type !== 'text') out.push({ id: 'n', hx: 0, hy: -1, p: at(.5, 0), sq: 1 }, { id: 's', hx: 0, hy: 1, p: at(.5, 1), sq: 1 });
  out.push({ id: 'nw', hx: -1, hy: -1, p: at(0, 0) }, { id: 'ne', hx: 1, hy: -1, p: at(1, 0) }, { id: 'sw', hx: -1, hy: 1, p: at(0, 1) }, { id: 'se', hx: 1, hy: 1, p: at(1, 1) }); return out;
}
const handleAt = (e, r = e.pointerType === 'touch' ? 18 : 9) => { if (selected().some(o => o.locked)) return null; const b = stage.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top; let best = null, bd = r; for (const k of handles()) { const d = Math.hypot(k.p.x - px, k.p.y - py); if (d <= bd) { bd = d; best = k; } } return best; };
function rulers() {
  const d = S.doc, u = d.unit, { z, x, y } = S.view, fg = css('--ink3'), bg = css('--panel'), px = u === 'px' ? 1 : d.dpi / { mm: 25.4, cm: 2.54, in: 1, pt: 72 }[u]; let step = 1; for (const s of [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000]) { step = s; if (s * px * z >= 58) break; } if (u === 'in' || u === 'cm') for (const s of [.1, .25, .5, 1, 2, 5, 10, 20, 50]) { step = s; if (s * px * z >= 58) break; }
  const go = (cv, len, off, total, vert) => { const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = bg; c.fillRect(0, 0, vert ? RULER : len, vert ? len : RULER); c.fillStyle = 'rgba(0,159,227,.16)'; vert ? c.fillRect(0, off, RULER, total * z) : c.fillRect(off, 0, total * z, RULER); c.fillStyle = fg; c.strokeStyle = fg; c.lineWidth = 1; c.font = '10px "Hanken Grotesk",sans-serif'; const s = step * px * z; for (let i = Math.floor(-off / s); i * s + off < len; i++) { const p = Math.round(i * s + off) + .5, t = String(+(i * step).toFixed(2)).replace('.', ','); c.globalAlpha = .6; c.beginPath(); vert ? (c.moveTo(12, p), c.lineTo(RULER, p)) : (c.moveTo(p, 12), c.lineTo(p, RULER)); for (let j = 1; j < 5; j++) { const q = Math.round(p + s / 5 * j) + .5; vert ? (c.moveTo(16, q), c.lineTo(RULER, q)) : (c.moveTo(q, 16), c.lineTo(q, RULER)); } c.stroke(); c.globalAlpha = 1; if (vert) { c.save(); c.translate(9, p - 3); c.rotate(-Math.PI / 2); c.fillText(t, 0, 0); c.restore(); } else c.fillText(t, p + 3, 9); } };
  go(rh, W, x, d.w, false); go(rv, Ht, y, d.h, true); const c = rh.getContext('2d'); c.fillStyle = bg; c.fillRect(0, 0, RULER, RULER);
}

/* ---------- Encaixe ---------- */
function targets(skip) { const d = S.doc, x = [], y = [], all = { a: 0, b: d.h }, al = { a: 0, b: d.w }; for (const v of [0, d.w / 2, d.w]) x.push({ v, ...all }); for (const v of [0, d.h / 2, d.h]) y.push({ v, ...al }); if (d.margin) { x.push({ v: d.margin, ...all }, { v: d.w - d.margin, ...all }); y.push({ v: d.margin, ...al }, { v: d.h - d.margin, ...al }); } for (const v of d.guides.x) x.push({ v, ...all }); for (const v of d.guides.y) y.push({ v, ...al }); for (const o of page().children) { if (o.hidden || skip.has(o.id)) continue; const b = aabb(o); for (const k of [0, .5, 1]) { x.push({ v: b.x + b.w * k, a: b.y, b: b.y + b.h }); y.push({ v: b.y + b.h * k, a: b.x, b: b.x + b.w }); } } if (prefs.grid) { const g = prefs.gridSize; for (let v = g; v < d.w; v += g) x.push({ v, ...all, weak: 1 }); for (let v = g; v < d.h; v += g) y.push({ v, ...al, weak: 1 }); } return { x, y }; }
function snapBox(b, T, kx = [0, .5, 1], ky = [0, .5, 1]) { const tol = 6 / S.view.z, r = { x: 0, y: 0 }; snaps = []; for (const ax of ['x', 'y']) { const dim = ax === 'x' ? 'w' : 'h'; let best = null; for (const t of T[ax]) for (const k of ax === 'x' ? kx : ky) { const dd = t.v - (b[ax] + b[dim] * k), q = Math.abs(dd) + (t.weak ? tol * .4 : 0); if (q < tol && (!best || q < best.q - 1e-6)) best = { q, dd, t }; } if (best) { r[ax] = best.dd; const o = ax === 'x' ? 'y' : 'x', od = ax === 'x' ? 'h' : 'w'; snaps.push({ ax, v: best.t.v, a: Math.min(best.t.a, b[o]), b: Math.max(best.t.b, b[o] + b[od]) }); } } return r; }

/* ---------- Ponteiro ---------- */
export function cursor(c) { stage.style.cursor = c || (space || S.tool === 'hand' ? 'grab' : S.tool === 'select' ? 'default' : 'crosshair'); }
const pick = p => { const tol = 4 / S.view.z, l = scopeList(); for (let i = l.length - 1; i >= 0; i--) if (!l[i].locked && hits(l[i], p.x, p.y, tol)) return l[i]; return null; };
function down(e) {
  if (e.target.closest?.('.textedit,.stagebar')) return; if (S.editing) endText(); stage.focus({ preventScroll: true });
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptrs.size === 2 && e.pointerType === 'touch') { drag = null; snaps = []; const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: S.view.z, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; return; }
  if (e.button === 2) return; try { stage.setPointerCapture(e.pointerId); } catch { /* ponteiro já solto */ } const r = stage.getBoundingClientRect(), q = { x: e.clientX - r.left, y: e.clientY - r.top }, g = toPage(e.clientX, e.clientY), p = local(e), base = { sx: e.clientX, sy: e.clientY, p0: p, g0: g };
  if (e.button === 1 || space || S.tool === 'hand') { drag = { kind: 'pan', ...base, v: { ...S.view } }; cursor('grabbing'); e.preventDefault(); return; }
  if (prefs.rulers && (q.x < RULER) !== (q.y < RULER)) { drag = { kind: 'guide', ax: q.x < RULER ? 'x' : 'y', ...base }; return; }
  if (S.crop) { const o = find(S.crop)?.o; if (o && hits(o, p.x, p.y, 0)) { drag = { kind: 'crop', o, o0: clone(o), ...base }; return; } S.crop = null; commit('Recortar imagem'); emit('select'); }
  if (S.tool === 'pencil') { drag = { kind: 'draw', pts: [g], sw: 6 * Math.min(S.doc.w, S.doc.h) / 1080, ...base }; return; }
  if (S.tool !== 'select') { drag = { kind: 'create', tool: S.tool, ...base }; return; }
  const k = handleAt(e); if (k) { const sel = selected(); drag = { kind: k.id === 'rot' ? 'rotate' : k.id[0] === 'p' ? 'end' : 'resize', k, sel, snap0: sel.map(clone), box0: unionBox(sel.map(aabb)), T: targets(S.sel), ...base }; return; }
  const gt = S.scope ? null : guideAt(g); const o = pick(p);
  if (gt && !o) { drag = { kind: 'guide', ax: gt.ax, i: gt.i, v: gt.v, ...base }; return; }
  if (!o) { if (S.scope && !hits(scopeInfo().o, ...(() => { const f = scopeInfo(), pm = f.path.reduce((m, x) => m.multiply(matrix(x)), new DOMMatrix()).inverse(), a = apply(pm, g.x, g.y); return [a.x, a.y]; })(), 0)) setScope(scopeInfo().path.at(-1)?.id || null); drag = { kind: 'marquee', add: e.shiftKey, keep: new Set(e.shiftKey ? S.sel : []), ...base }; if (!e.shiftKey) select([]); return; }
  let was = S.sel.has(o.id); if (e.shiftKey) { select(o.id, true); if (was) return; } else if (!was) select(o.id);
  drag = { kind: 'move', hit: o.id, was: was && !e.shiftKey, alt: e.altKey, ...base };
}
const guideAt = g => { const t = 4 / S.view.z; for (const ax of ['x', 'y']) { const i = S.doc.guides[ax].findIndex(v => Math.abs(v - g[ax]) < t); if (i >= 0) return { ax, i, v: S.doc.guides[ax][i] }; } return null; };
function move(e) {
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()], r = stage.getBoundingClientRect(), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2; S.view.x += cx - pinch.cx; S.view.y += cy - pinch.cy; pinch.cx = cx; pinch.cy = cy; zoomTo(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, cx - r.left, cy - r.top); return; }
  if (!drag) return idle(e); const D = drag; if (!D.moved && Math.hypot(e.clientX - D.sx, e.clientY - D.sy) < (e.pointerType === 'touch' ? 8 : 3)) return; const first = !D.moved; D.moved = true; const p = local(e), g = toPage(e.clientX, e.clientY);
  if (D.kind === 'pan') { S.view.x = D.v.x + e.clientX - D.sx; S.view.y = D.v.y + e.clientY - D.sy; emit('view'); return invalidate(); }
  if (D.kind === 'guide') { D.v = Math.round(g[D.ax]); if (D.i != null) { S.doc.guides[D.ax].splice(D.i, 1); D.i = null; } return invalidate(2); }
  if (D.kind === 'draw') { const ev = e.getCoalescedEvents?.() || [e]; for (const c of ev) { const q = toPage(c.clientX, c.clientY), l = D.pts.at(-1); if (Math.hypot(q.x - l.x, q.y - l.y) * S.view.z > 2) D.pts.push(q); } return invalidate(2); }
  if (D.kind === 'marquee') { D.box = bounds([D.g0, g]); const M = scopeMatrix(), ids = scopeList().filter(o => !o.locked && !o.hidden && overlaps(bounds(corners(o).map(q => apply(M, q.x, q.y))), D.box)).map(o => o.id); S.sel = new Set([...D.keep, ...ids]); return invalidate(2); }
  if (D.kind === 'crop') { const img = getImage(D.o.assetId); if (!img) return; let v = rot(p.x - D.p0.x, p.y - D.p0.y, -(D.o.rot || 0)); if (D.o.flipX) v.x *= -1; if (D.o.flipY) v.y *= -1; const r = cropRect(D.o0, img.naturalWidth, img.naturalHeight), fx = (img.naturalWidth - r.sw) * r.s, fy = (img.naturalHeight - r.sh) * r.s; if (fx > .5) D.o.px = clamp(D.o0.px - v.x / fx, 0, 1); if (fy > .5) D.o.py = clamp(D.o0.py - v.y / fy, 0, 1); return touch(); }
  const free = e.ctrlKey || e.metaKey || !prefs.snap || !!S.scope;
  if (D.kind === 'move') {
    if (first) { if (D.alt) duplicate(0, true); D.sel = selected().filter(o => !o.locked); D.p = D.sel.map(o => ({ x: o.x, y: o.y })); D.b = unionBox(D.sel.map(aabb)); D.T = targets(S.sel); if (!D.sel.length) { drag = null; return; } }
    let dx = p.x - D.p0.x, dy = p.y - D.p0.y; if (e.shiftKey) Math.abs(dx) > Math.abs(dy) ? dy = 0 : dx = 0; snaps = []; if (!free) { const s = snapBox({ ...D.b, x: D.b.x + dx, y: D.b.y + dy }, D.T); dx += s.x; dy += s.y; } D.sel.forEach((o, i) => { o.x = D.p[i].x + dx; o.y = D.p[i].y + dy; }); return touch();
  }
  if (D.kind === 'create') { let b = bounds([D.g0, g]); if (e.shiftKey) { const m = Math.max(b.w, b.h); b = { x: g.x < D.g0.x ? D.g0.x - m : D.g0.x, y: g.y < D.g0.y ? D.g0.y - m : D.g0.y, w: m, h: m }; } if (first) { const line = D.tool === 'line' || D.tool === 'arrow', un = Math.min(S.doc.w, S.doc.h) / 1080; D.o = make(D.tool === 'arrow' ? 'line' : D.tool, D.tool === 'text' ? { size: 64 * un } : line ? { strokeW: 6 * un, ...(D.tool === 'arrow' ? { end: 'arrow', name: 'Seta' } : {}) } : {}); if (S.scope) setScope(null); page().children.push(D.o); S.sel = new Set([D.o.id]); } if (D.o.type === 'line') setEnds(D.o, D.g0, e.shiftKey ? snapAngle(D.g0, g) : g); else { Object.assign(D.o, { x: b.x, y: b.y, w: Math.max(1, b.w), h: Math.max(1, b.h) }); if (D.o.type === 'text') fitText(D.o); } return touch(); }
  if (D.kind === 'end') { const o = D.sel[0], c = corners(D.snap0[0]), a = D.k.id === 'p1' ? c[1] : c[0]; let q = p; if (e.shiftKey) q = snapAngle(a, p); else if (!free) { const s = snapBox({ x: p.x, y: p.y, w: 0, h: 0 }, D.T, [0], [0]); q = { x: p.x + s.x, y: p.y + s.y }; } D.k.id === 'p1' ? setEnds(o, q, a) : setEnds(o, a, q); return touch(); }
  if (D.kind === 'rotate') { const c = { x: D.box0.x + D.box0.w / 2, y: D.box0.y + D.box0.h / 2 }; let a = (Math.atan2(p.y - c.y, p.x - c.x) - Math.atan2(D.p0.y - c.y, D.p0.x - c.x)) * 180 / Math.PI; const r0 = D.sel.length === 1 ? D.snap0[0].rot || 0 : 0; let t = r0 + a; if (e.shiftKey) t = Math.round(t / 15) * 15; else { const n = Math.round(t / 45) * 45; if (Math.abs(t - n) < 2.5) t = n; } a = t - r0; D.sel.forEach((o, i) => { const s = D.snap0[i], q = center(s), v = rot(q.x - c.x, q.y - c.y, a); o.rot = norm360((s.rot || 0) + a); o.x = c.x + v.x - o.w / 2; o.y = c.y + v.y - o.h / 2; }); return touch(); }
  if (D.kind === 'resize') resize(D, p, e, free);
}
const snapAngle = (a, p) => { const l = Math.hypot(p.x - a.x, p.y - a.y), t = Math.round(Math.atan2(p.y - a.y, p.x - a.x) / (Math.PI / 12)) * Math.PI / 12; return { x: a.x + l * Math.cos(t), y: a.y + l * Math.sin(t) }; };
export function setEnds(o, a, b) { const l = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)); o.w = l; o.h = 0; o.rot = norm360(Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI); o.x = (a.x + b.x) / 2 - l / 2; o.y = (a.y + b.y) / 2; }
function resize(D, p, e, free) {
  const { hx, hy } = D.k, one = D.sel.length === 1, o0 = one ? D.snap0[0] : { ...D.box0, rot: 0 }, r = o0.rot || 0, ce = e.altKey ? 2 : 1, side = !hx || !hy, keep = !side && (!one || ['image', 'text', 'group'].includes(o0.type) ? true : e.shiftKey);
  let v = rot(p.x - D.p0.x, p.y - D.p0.y, -r); snaps = [];
  if (!free && !r && !e.altKey) { const ed = { x: hx > 0 ? o0.x + o0.w + v.x : o0.x + v.x, y: hy > 0 ? o0.y + o0.h + v.y : o0.y + v.y, w: 0, h: 0 }, s = snapBox(ed, D.T, hx ? [0] : [], hy ? [0] : []); if (keep && s.x && s.y) s.y = 0; if (keep && s.x) v = { x: v.x + s.x, y: hy * hx * (v.x + s.x) * o0.h / o0.w }; else if (keep && s.y) v = { y: v.y + s.y, x: hy * hx * (v.y + s.y) * o0.w / o0.h }; else { v.x += s.x; v.y += s.y; } }
  let w = Math.max(1, o0.w + hx * v.x * ce), hh = Math.max(1, o0.h + hy * v.y * ce);
  if (keep) { const t = ((o0.w + hx * v.x * ce) * o0.w + (o0.h + hy * v.y * ce) * o0.h) / (o0.w ** 2 + o0.h ** 2), k = Math.max(t, 2 / Math.max(o0.w, o0.h)); w = o0.w * k; hh = o0.h * k; }
  const q = ce === 2 ? { x: 0, y: 0 } : rot(hx * (w - o0.w) / 2, hy * (hh - o0.h) / 2, r), cx = o0.x + o0.w / 2 + q.x, cy = o0.y + o0.h / 2 + q.y;
  if (!one) { const k = w / o0.w, X = cx - w / 2, Y = cy - hh / 2; D.sel.forEach((o, i) => { const s = clone(D.snap0[i]); s.x -= o0.x; s.y -= o0.y; scaleObj(s, k); s.x += X; s.y += Y; Object.assign(o, s); }); return touch(); }
  const o = D.sel[0]; if (keep && ['group', 'text'].includes(o.type)) Object.assign(o, scaleObj(clone(o0), w / o0.w)); Object.assign(o, { w, h: hh, x: cx - w / 2, y: cy - hh / 2 });
  if (o.type === 'text') { if (side) { o.h = o0.h; o.y = cy - o0.h / 2; } fitText(o); } touch();
}
function idle(e) { if (e.target.closest?.('.textedit,.stagebar')) return; if (space || S.tool !== 'select') { if (hover) { hover = null; invalidate(2); } return cursor(); } const r = stage.getBoundingClientRect(), q = { x: e.clientX - r.left, y: e.clientY - r.top }; if (prefs.rulers && (q.x < RULER) !== (q.y < RULER)) return cursor(q.x < RULER ? 'col-resize' : 'row-resize'); if (S.crop) return cursor('move'); const k = handleAt(e); if (k) { if (k.id === 'rot') return cursor('grab'); if (k.id[0] === 'p') return cursor('move'); const a = Math.atan2(k.hy, k.hx) * 180 / Math.PI + (selected().length === 1 ? selected()[0].rot || 0 : 0), i = ((Math.round(a / 45) % 4) + 4) % 4; return cursor(['ew', 'nwse', 'ns', 'nesw'][i] + '-resize'); } const o = pick(local(e)); if (o !== hover) { hover = o; invalidate(2); } const gt = !o && !S.scope && guideAt(toPage(e.clientX, e.clientY)); cursor(gt ? (gt.ax === 'x' ? 'col-resize' : 'row-resize') : o ? 'move' : 'default'); }
async function up(e) {
  ptrs.delete(e.pointerId); if (pinch) { if (ptrs.size < 2) pinch = null; return; } const D = drag; drag = null; snaps = []; cursor(); if (!D) return; const g = toPage(e.clientX, e.clientY);
  if (D.kind === 'guide') { if (D.moved && D.v != null && D.v >= 0 && D.v <= (D.ax === 'x' ? S.doc.w : S.doc.h)) S.doc.guides[D.ax].push(D.v); if (D.moved) commit('Mover guia'); }
  else if (D.kind === 'marquee') { if (D.moved) emit('select'); }
  else if (D.kind === 'move') { if (D.moved) { commit(D.alt ? 'Duplicar e mover' : 'Mover'); emit('select'); } else if (D.was && S.sel.size > 1) select(D.hit); }
  else if (D.kind === 'draw') { if (D.pts.length > 2) { const b = bounds(D.pts), w = Math.max(b.w, 1), hh = Math.max(b.h, 1), pts = D.pts.map(q => [+((q.x - b.x) / w).toFixed(4), +((q.y - b.y) / hh).toFixed(4)]), o = make('path', { x: b.x, y: b.y, w, h: hh, points: pts, strokeW: D.sw }); if (S.scope) setScope(null); page().children.push(o); commit('Desenhar'); select(o.id); } }
  else if (D.kind === 'create') { const t = D.tool; emit('tool', 'select'); if (D.moved && D.o) { commit('Inserir ' + D.o.name.toLowerCase()); select(D.o.id); if (t === 'text') emit('edittext', D.o.id); } else { const o = await insert(t === 'arrow' ? 'line' : t, t === 'arrow' ? { end: 'arrow', name: 'Seta' } : {}, { at: g }); if (t === 'text') emit('edittext', o.id); } }
  else if (D.moved && D.kind !== 'pan') { commit({ resize: 'Redimensionar', rotate: 'Girar', end: 'Ajustar linha', crop: 'Recortar imagem' }[D.kind]); emit('props'); } invalidate();
}
function dbl(e) { if (S.tool !== 'select' || space || e.target.closest?.('.textedit,.stagebar')) return; const p = local(e), o = pick(p); if (!o) return; if (o.type === 'group') { setScope(o.id); const q = pick(local(e)); if (q) select(q.id); } else if (o.type === 'text') emit('edittext', o.id); else if (o.type === 'image' && o.assetId) startCrop(o.id); }
export function startCrop(id) { S.crop = id; select(id); invalidate(); }
export function cancelDrag() { if (!drag || drag.kind === 'pan') return false; const D = drag; drag = null; snaps = []; if (D.snap0) D.sel.forEach((o, i) => Object.assign(o, D.snap0[i])); if (D.p && D.sel) D.sel.forEach((o, i) => Object.assign(o, D.p[i])); touch(); return true; }

/* ---------- Edição de texto na prancheta ---------- */
let ed = null;
export function editText(id) {
  const f = find(id); if (!f || f.o.locked) return; endText(); const o = f.o, before = o.text; S.editing = id; const ta = h('textarea', { class: 'textedit', spellcheck: true, lang: 'pt-BR', 'aria-label': 'Editar texto', value: o.text });
  const place = () => { const { z, x, y } = S.view, L = layout(o), m = new DOMMatrix([z, 0, 0, z, x, y]).multiply(scopeMatrix()).multiply(matrix(o)), ind = L.lines[0]?.ind || 0; Object.assign(ta.style, { font: fontCSS(o), lineHeight: L.line + 'px', letterSpacing: (o.ls || 0) + 'px', textAlign: o.align, textTransform: o.upper ? 'uppercase' : 'none', width: o.w + 'px', height: o.h + 'px', paddingLeft: ind + 'px', color: o.fill.type === 'solid' ? o.fill.color : o.fill.stops?.[0].c || '#000', opacity: o.opacity, transform: `matrix(${m.a},${m.b},${m.c},${m.d},${m.e},${m.f})`, outlineWidth: 1.5 / z + 'px' }); };
  ta.addEventListener('input', () => { o.text = ta.value; fitText(o); place(); emit('change'); }); ta.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); endText(); stage.focus(); } if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') e.preventDefault(); }); ta.addEventListener('blur', () => setTimeout(() => { if (ed?.ta === ta && document.activeElement !== ta && !document.activeElement?.closest('.right,.pop,.menu')) endText(); }, 60));
  ed = { ta, o, before, place }; stage.append(ta); place(); ta.focus({ preventScroll: true }); ta.select(); invalidate();
}
export const placeText = () => ed?.place();
export function endText() { if (!ed) return; const { ta, o, before } = ed; ed = null; S.editing = null; ta.remove(); if (!o.text.trim()) { const f = find(o.id); if (f) { f.list.splice(f.list.indexOf(o), 1); S.sel.delete(o.id); } commit('Excluir texto vazio'); emit('select'); } else if (o.text !== before) commit('Editar texto'); invalidate(); }
export { paintOf, KINDS, $ };
