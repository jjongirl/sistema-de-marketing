// Catálogo de elementos. Para criar um tipo novo, basta acrescentar aqui nome, ícone, medidas e desenho.
import { uid, clone, clamp } from '../utils/helpers.js';
import { fitText } from './text.js';
const r2 = v => +v.toFixed(3);
const poly = pts => 'M' + pts.map(p => p.map(r2).join(' ')).join('L') + 'Z';
const ring = (w, h, n, inner = 1, start = -90) => Array.from({ length: inner < 1 ? n * 2 : n }, (_, i, a) => { const q = (start + 360 / (inner < 1 ? n * 2 : n) * i) * Math.PI / 180, k = inner < 1 && i % 2 ? inner : 1; return [w / 2 + w / 2 * k * Math.cos(q), h / 2 + h / 2 * k * Math.sin(q)]; });
function roundRect(w, h, r) { r = clamp(r || 0, 0, Math.min(w, h) / 2); if (!r) return `M0 0H${r2(w)}V${r2(h)}H0Z`; const a = `A${r2(r)} ${r2(r)} 0 0 1 `; return `M${r2(r)} 0H${r2(w - r)}${a}${r2(w)} ${r2(r)}V${r2(h - r)}${a}${r2(w - r)} ${r2(h)}H${r2(r)}${a}0 ${r2(h - r)}V${r2(r)}${a}${r2(r)} 0Z`; }
/** Caminho pronto (só M L C Q Z em pares) esticado para a medida atual. Guarda o último resultado por elemento. */
const memo = new WeakMap();
function scaled(o) { const m = memo.get(o); if (m && m.d === o.d && m.w === o.w && m.h === o.h) return m.out; const a = o.w / (o.vw || 1), b = o.h / (o.vh || 1), out = o.d.replace(/(-?\d*\.?\d+) (-?\d*\.?\d+)/g, (_, x, y) => r2(x * a) + ' ' + r2(y * b)); memo.set(o, { d: o.d, w: o.w, h: o.h, out }); return out; }
export const KINDS = {
  rect: { name: 'Retângulo', icon: 'rect', w: 300, h: 200, path: o => roundRect(o.w, o.h, o.radius) },
  ellipse: { name: 'Elipse', icon: 'ellipse', w: 240, h: 240, path: o => `M0 ${r2(o.h / 2)}A${r2(o.w / 2)} ${r2(o.h / 2)} 0 1 1 ${r2(o.w)} ${r2(o.h / 2)}A${r2(o.w / 2)} ${r2(o.h / 2)} 0 1 1 0 ${r2(o.h / 2)}Z` },
  triangle: { name: 'Triângulo', icon: 'shapes', w: 240, h: 208, path: o => poly([[o.w / 2, 0], [o.w, o.h], [0, o.h]]) },
  polygon: { name: 'Polígono', icon: 'shapes', w: 240, h: 240, path: o => poly(ring(o.w, o.h, o.sides || 6)) },
  star: { name: 'Estrela', icon: 'star', w: 240, h: 240, path: o => poly(ring(o.w, o.h, o.sides || 5, o.inner || .45)) },
  diamond: { name: 'Losango', icon: 'shapes', w: 220, h: 220, path: o => poly([[o.w / 2, 0], [o.w, o.h / 2], [o.w / 2, o.h], [0, o.h / 2]]) },
  balloon: { name: 'Balão', icon: 'shapes', w: 320, h: 240, path: o => { const b = o.h * .8, r = Math.min(o.radius ?? 40, o.w / 2, b / 2), a = `A${r2(r)} ${r2(r)} 0 0 1 `, w = o.w; return `M${r2(r)} 0H${r2(w - r)}${a}${r2(w)} ${r2(r)}V${r2(b - r)}${a}${r2(w - r)} ${r2(b)}H${r2(Math.max(r, w * .42))}L${r2(w * .2)} ${r2(o.h)}L${r2(Math.max(r, w * .22))} ${r2(b)}H${r2(r)}${a}0 ${r2(b - r)}V${r2(r)}${a}${r2(r)} 0Z`; } },
  arc: { name: 'Arco', icon: 'shapes', w: 280, h: 140, open: true, path: o => `M0 ${r2(o.h)}A${r2(o.w / 2)} ${r2(o.h)} 0 0 1 ${r2(o.w)} ${r2(o.h)}` },
  path: { name: 'Desenho livre', icon: 'pencil', open: true, path: o => { const p = o.points.map(q => [q[0] * o.w, q[1] * o.h]); if (p.length < 3) return 'M' + p.map(q => q.map(r2).join(' ')).join('L'); let d = `M${p[0].map(r2).join(' ')}`; for (let i = 1; i < p.length - 1; i++) d += `Q${p[i].map(r2).join(' ')} ${r2((p[i][0] + p[i + 1][0]) / 2)} ${r2((p[i][1] + p[i + 1][1]) / 2)}`; return d + `L${p.at(-1).map(r2).join(' ')}`; } },
  line: { name: 'Linha', icon: 'line', w: 300, h: 0, open: true, path: o => `M${r2(o.start === 'arrow' ? Math.min(o.strokeW, o.w / 2) : 0)} 0H${r2(o.w - (o.end === 'arrow' ? Math.min(o.strokeW, o.w / 2) : 0))}`, heads: o => { const s = Math.max(o.strokeW * 3.2, 6), a = []; if (o.end === 'arrow') a.push(poly([[o.w, 0], [o.w - s, -s * .55], [o.w - s, s * .55]])); if (o.start === 'arrow') a.push(poly([[0, 0], [s, -s * .55], [s, s * .55]])); return a.join(''); } },
  vector: { name: 'Gráfico', icon: 'shapes', w: 240, h: 240, path: scaled },
  text: { name: 'Texto', icon: 'text' }, image: { name: 'Imagem', icon: 'upload' }, group: { name: 'Grupo', icon: 'group' },
};
export const isShape = o => !!KINDS[o.type]?.path;
export const solid = color => ({ type: 'solid', color });
export function make(type, props = {}) {
  const k = KINDS[type], o = { id: uid(), type, name: k.name, x: 0, y: 0, w: k.w || 100, h: k.h ?? 100, rot: 0, opacity: 1 };
  if (k.path) { const line = k.open; Object.assign(o, { fill: line ? { type: 'none' } : solid('#132957'), stroke: line ? solid('#132957') : { type: 'none' }, strokeW: line ? 6 : 0, radius: type === 'balloon' ? 40 : 0 }); if (type === 'polygon') o.sides = 6; if (type === 'star') { o.sides = 5; o.inner = .45; } if (type === 'line') { o.start = 'none'; o.end = 'none'; } }
  if (type === 'text') Object.assign(o, { text: 'Seu texto', font: 'Heebo', size: 64, weight: 700, italic: false, upper: false, align: 'left', lh: 1.15, ls: 0, list: 'none', fill: solid('#1D1D1B'), stroke: { type: 'none' }, strokeW: 0, w: 500 });
  if (type === 'image') Object.assign(o, { assetId: null, zoom: 1, px: .5, py: .5, radius: 0, stroke: { type: 'none' }, strokeW: 0 });
  Object.assign(o, props); if (type === 'text') fitText(o); return o;
}
/** Redimensiona em proporção, levando junto fonte, contorno, cantos, sombra e filhos. */
export function scaleObj(o, s) {
  o.x *= s; o.y *= s; o.w *= s; o.h *= s; if (o.size) { o.size *= s; o.ls = (o.ls || 0) * s; } if (o.strokeW) o.strokeW *= s; if (o.radius) o.radius *= s;
  if (o.shadow) for (const k of ['x', 'y', 'blur']) o.shadow[k] *= s; o.children?.forEach(c => scaleObj(c, s)); return o;
}
/** Monta um elemento (e os filhos) a partir de uma descrição enxuta, completando os campos que faltam. */
export const build = s => { const o = make(s.type, { ...structuredClone(s), id: uid() }); if (s.children) o.children = s.children.map(build); return o; };
export function renew(o) { const c = clone(o); const w = x => { x.id = uid(x.type[0]); x.children?.forEach(w); }; w(c); return c; }
export const walk = (list, fn, parent = null) => { for (const o of list) { fn(o, parent, list); if (o.children) walk(o.children, fn, o); } };
export const objLabel = o => o.type === 'text' && o.name === 'Texto' ? (o.text.replace(/\s+/g, ' ').trim().slice(0, 40) || 'Texto') : o.name;
