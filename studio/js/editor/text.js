// Medição, quebra de linha e desenho de texto. A mesma conta serve para a tela, a exportação e o SVG.
const mc = document.createElement('canvas').getContext('2d');
export const fontCSS = (o, size = o.size) => `${o.italic ? 'italic ' : ''}${o.weight || 400} ${size}px "${o.font}", sans-serif`;
const shown = o => o.upper ? o.text.toLocaleUpperCase('pt-BR') : o.text;
export function measure(s, ls = 0) { const w = mc.measureText(s).width; return ls ? w + ls * Math.max(0, [...s].length - 1) : w; }
const cache = new WeakMap();
export function layout(o) {
  const k = [o.text, o.font, o.size, o.weight, o.italic, o.lh, o.ls, o.upper, o.list, o.align, o.w, document.fonts.check(fontCSS(o, 20))].join('\u0001');
  const c = cache.get(o); if (c?.k === k) return c.v;
  mc.font = fontCSS(o); const ls = o.ls || 0, lines = []; let n = 0;
  const ind = o.list && o.list !== 'none' ? o.size * (o.list === 'number' ? 1.5 : 1.05) : 0, max = Math.max(1, o.w - ind);
  for (const para of shown(o).split('\n')) {
    let first = true; if (ind && para.trim()) n++;
    const push = (t, last) => { const w = measure(t, ls); lines.push({ text: t, w, ind, mark: ind && first && para.trim() ? (o.list === 'number' ? n + '.' : '•') : null, last }); first = false; };
    const words = para.split(/(?<=\s)/); let cur = '';
    for (let w of words) {
      if (cur && measure((cur + w).trimEnd(), ls) > max + .01) { push(cur.trimEnd()); cur = ''; }
      while (measure(w.trimEnd(), ls) > max + .01 && [...w].length > 1) { const ch = [...w]; let i = ch.length - 1; while (i > 1 && measure(ch.slice(0, i).join(''), ls) > max) i--; push(ch.slice(0, i).join('')); w = ch.slice(i).join(''); }
      cur += w;
    }
    push(cur.trimEnd(), true);
  }
  const f = mc.measureText('Mg'), asc = f.fontBoundingBoxAscent, desc = f.fontBoundingBoxDescent, L = o.size * (o.lh || 1.2);
  lines.forEach((l, i) => { l.y = i * L + (L - asc - desc) / 2 + asc; l.x = ind + (o.align === 'center' ? (max - l.w) / 2 : o.align === 'right' ? max - l.w : 0); });
  const v = { lines, h: Math.max(L, lines.length * L), line: L, asc, desc }; cache.set(o, { k, v }); return v;
}
/** Ajusta a altura da caixa ao texto, mantendo o topo no lugar. */
export function fitText(o) { const nh = layout(o).h, d = nh - o.h; if (Math.abs(d) < .01) return; const a = (o.rot || 0) * Math.PI / 180, cx = o.x + o.w / 2 - Math.sin(a) * d / 2, cy = o.y + o.h / 2 + Math.cos(a) * d / 2; o.h = nh; o.x = cx - o.w / 2; o.y = cy - nh / 2; }
function run(ctx, m, s, x, y, ls) { if (!ls) return ctx[m](s, x, y); const ch = [...s]; let pre = ''; for (let i = 0; i < ch.length; i++) { const at = ctx.measureText(pre + ch[i]).width - ctx.measureText(ch[i]).width; ctx[m](ch[i], x + at + ls * i, y); pre += ch[i]; } }
export function drawText(ctx, o, paint, strokePaint, shadow) {
  const L = layout(o), ls = o.ls || 0; ctx.font = fontCSS(o); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  const each = m => { for (const l of L.lines) { if (l.mark) ctx[m](l.mark, o.list === 'number' ? 0 : o.size * .2, l.y); if (l.text) run(ctx, m, l.text, l.x, l.y, ls); } };
  if (strokePaint && o.strokeW > 0) { ctx.strokeStyle = strokePaint; ctx.lineWidth = o.strokeW * 2; ctx.lineJoin = 'round'; shadow?.(true); each('strokeText'); shadow?.(false); } else shadow?.(true);
  if (paint) { ctx.fillStyle = paint; each('fillText'); }
  shadow?.(false);
  if (paint && (o.under || o.strike)) { const t = Math.max(1, o.size * .06); for (const l of L.lines) { if (!l.w) continue; if (o.under) ctx.fillRect(l.x, l.y + o.size * .12, l.w, t); if (o.strike) ctx.fillRect(l.x, l.y - o.size * .27, l.w, t); } }
}
