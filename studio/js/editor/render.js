// Desenho da página. A tela, as miniaturas e a exportação usam exatamente este código.
import { matrix } from './geometry.js';
import { KINDS } from './objects.js';
import { drawText } from './text.js';
import { getImage, isMissing } from '../assets.js';
import { rgba } from '../utils/colors.js';
const P = new Map();
export function path2d(o) { const d = KINDS[o.type].path(o); let p = P.get(d); if (!p) { if (P.size > 600) P.clear(); P.set(d, p = new Path2D(d)); } return p; }
export function gradientGeo(f, w, h) { if (f.type === 'radial') return { cx: w / 2, cy: h / 2, r: Math.max(1, Math.hypot(w, h) / 2) }; const a = (f.angle || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), l = (Math.abs(w * c) + Math.abs(h * s)) / 2; return { x1: w / 2 - c * l, y1: h / 2 - s * l, x2: w / 2 + c * l, y2: h / 2 + s * l }; }
export function paintOf(ctx, f, w, h) { if (!f || f.type === 'none') return null; if (f.type === 'solid') return f.color; const g = gradientGeo(f, w, h), G = f.type === 'radial' ? ctx.createRadialGradient(g.cx, g.cy, 0, g.cx, g.cy, g.r) : ctx.createLinearGradient(g.x1, g.y1, g.x2, g.y2); for (const s of f.stops) G.addColorStop(s.o, s.a == null || s.a >= 1 ? s.c : rgba(s.c, s.a)); return G; }
const scaleOf = ctx => { const m = ctx.getTransform(); return Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1; };
/** Parte da foto que aparece na moldura, em pixels da imagem. */
export function cropRect(o, iw, ih) { const s = Math.max(o.w / iw, o.h / ih) * (o.zoom || 1), sw = o.w / s, sh = o.h / s; return { sx: (iw - sw) * (o.px ?? .5), sy: (ih - sh) * (o.py ?? .5), sw, sh, s }; }
function draw(ctx, o, opt) {
  if (o.hidden || o.id === opt.skip) return;
  const alpha = o.opacity ?? 1; if (alpha <= 0) return;
  ctx.save(); const m = matrix(o); ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
  const layer = alpha < 1 && (o.type === 'group' || (o.stroke?.type && o.stroke.type !== 'none' && o.strokeW > 0));
  if (layer) { // opacidade do conjunto, não de cada parte
    const c = document.createElement('canvas'); c.width = ctx.canvas.width; c.height = ctx.canvas.height; const x = c.getContext('2d'); x.setTransform(ctx.getTransform()); x.imageSmoothingQuality = 'high'; body(x, o, opt); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha *= alpha; ctx.drawImage(c, 0, 0);
  } else { ctx.globalAlpha *= alpha; body(ctx, o, opt); }
  ctx.restore();
}
function body(ctx, o, opt) {
  const sh = o.shadow, k = sh ? scaleOf(ctx) : 1;
  const shadow = on => { if (!sh) return; ctx.shadowColor = on ? rgba(sh.color, sh.opacity ?? .35) : 'transparent'; ctx.shadowBlur = on ? sh.blur * k : 0; ctx.shadowOffsetX = on ? sh.x * k : 0; ctx.shadowOffsetY = on ? sh.y * k : 0; };
  if (o.type === 'group') { for (const c of o.children) draw(ctx, c, opt); return; }
  const stroke = o.strokeW > 0 ? paintOf(ctx, o.stroke, o.w, o.h || 1) : null;
  if (o.type === 'text') return drawText(ctx, o, paintOf(ctx, o.fill, o.w, o.h), stroke, shadow);
  if (o.type === 'image') {
    const img = getImage(o.assetId, o.gray), p = new Path2D(KINDS.rect.path(o));
    if (img) { const c = cropRect(o, img.naturalWidth || img.width, img.naturalHeight || img.height); if (sh && o.radius) { shadow(true); ctx.fillStyle = '#fff'; ctx.fill(p); shadow(false); } ctx.save(); if (o.radius) ctx.clip(p); else shadow(true); ctx.drawImage(img, c.sx, c.sy, c.sw, c.sh, 0, 0, o.w, o.h); ctx.restore(); shadow(false); }
    else if (opt.ui) { ctx.fillStyle = '#C9CED6'; ctx.fill(p); if (!o.assetId || isMissing(o.assetId)) { const s = Math.min(o.w, o.h), f = Math.max(10, Math.min(s * .09, o.w * .055)); ctx.fillStyle = '#4A5160'; ctx.font = `600 ${f}px "Hanken Grotesk",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.assetId ? 'Imagem não encontrada' : 'Solte uma foto aqui', o.w / 2, o.h / 2, o.w * .9); } }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = o.strokeW; ctx.stroke(p); } return;
  }
  const p = path2d(o), fill = paintOf(ctx, o.fill, o.w, o.h || 1);
  if (fill) { shadow(true); ctx.fillStyle = fill; ctx.fill(p, o.eo ? 'evenodd' : 'nonzero'); shadow(false); }
  if (stroke) { if (!fill) shadow(true); ctx.strokeStyle = stroke; ctx.lineWidth = o.strokeW; ctx.lineJoin = o.type === 'path' ? 'round' : 'miter'; ctx.lineCap = o.cap || (o.type === 'path' ? 'round' : 'butt'); ctx.setLineDash(o.dash ? [o.strokeW * 3, o.strokeW * 2] : []); ctx.stroke(p); ctx.setLineDash([]); if (KINDS[o.type].heads) { const d = KINDS[o.type].heads(o); if (d) { ctx.fillStyle = stroke; ctx.fill(new Path2D(d)); } } shadow(false); }
}
/** Desenha a página num contexto já posicionado. pad = quanto o fundo avança para a sangria. */
export function drawPage(ctx, doc, page, { transparent = false, pad = 0, ui = false, skip = null } = {}) {
  ctx.imageSmoothingQuality = 'high'; const bg = transparent ? null : paintOf(ctx, page.bg, doc.w, doc.h);
  if (bg) { ctx.fillStyle = bg; ctx.fillRect(-pad, -pad, doc.w + 2 * pad, doc.h + 2 * pad); }
  for (const o of page.children) draw(ctx, o, { ui, skip });
}
export function thumb(doc, page, max = 360, type = 'canvas') {
  const s = Math.min(max / doc.w, max / doc.h), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(doc.w * s)); c.height = Math.max(1, Math.round(doc.h * s));
  const x = c.getContext('2d'); x.scale(s, s); drawPage(x, doc, page, { ui: true }); return type === 'canvas' ? c : c.toDataURL('image/webp', .8);
}
const hc = document.createElement('canvas').getContext('2d');
/** O ponto (em coordenadas do pai) toca o objeto? tol = folga em unidades da página. */
export function hits(o, x, y, tol) {
  if (o.hidden) return false; const i = matrix(o).inverse(), p = { x: i.a * x + i.c * y + i.e, y: i.b * x + i.d * y + i.f };
  if (o.type === 'group') return o.children.some(c => hits(c, p.x, p.y, tol));
  if (o.type === 'text' || o.type === 'image') return p.x >= -tol && p.y >= -tol && p.x <= o.w + tol && p.y <= o.h + tol;
  if (p.x < -tol - o.strokeW || p.y < -tol - o.strokeW || p.x > o.w + tol + o.strokeW || p.y > o.h + tol + o.strokeW) return false;
  if (o.type === 'vector' && Math.max(o.w, o.h) < tol * 60) return true; // desenhos pequenos são fáceis de pegar em qualquer ponto
  const d = path2d(o); hc.lineWidth = Math.max(o.strokeW || 0, 0) + tol * 2; return (o.fill?.type !== 'none' && hc.isPointInPath(d, p.x, p.y, o.eo ? 'evenodd' : 'nonzero')) || hc.isPointInStroke(d, p.x, p.y);
}
