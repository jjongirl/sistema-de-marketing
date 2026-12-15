// Exportação: PNG, JPG, WEBP, SVG e PDF. Tudo é gerado no navegador, sem enviar a arte para lugar nenhum.
import { drawPage, gradientGeo, cropRect } from './render.js';
import { KINDS, walk } from './objects.js';
import { layout } from './text.js';
import { load, usedAssets } from '../assets.js';
import { ensureFont, embedCSS, fontByName } from '../fonts.js';
import { crc32 } from '../utils/zip.js';
import { makePDF } from '../utils/pdf.js';
import { parse } from '../utils/colors.js';
const tick = () => new Promise(r => setTimeout(r));
export async function prepare(doc, pages) { const jobs = [...usedAssets(pages)].map(load), tx = []; pages.forEach(p => walk(p.children, o => { if (o.type === 'text') tx.push(o); })); const got = await Promise.all(jobs); await Promise.all(tx.map(ensureFont)); return { missing: got.filter(g => g.missing).length, fonts: [...new Set(tx.filter(o => !fontByName(o.font)).map(o => o.font))] }; }
export function raster(doc, page, { scale = 1, transparent = false, bleed = 0 }) {
  const w = Math.round((doc.w + 2 * bleed) * scale), hh = Math.round((doc.h + 2 * bleed) * scale); if (w > 16384 || hh > 16384 || w * hh > 2.6e8) throw new Error(`A imagem ficaria com ${w} × ${hh} pixels, acima do que o navegador aguenta. Reduza a escala.`);
  const c = document.createElement('canvas'); c.width = w; c.height = hh; const x = c.getContext('2d'); if (!x) throw new Error('O navegador ficou sem memória para esta exportação. Reduza a escala.'); x.scale(scale, scale); x.translate(bleed, bleed); drawPage(x, doc, page, { transparent, pad: bleed }); return c;
}
const blobOf = (c, type, q) => new Promise((a, b) => c.toBlob(v => v ? a(v) : b(new Error('O navegador não conseguiu gerar a imagem. Reduza a escala.')), type, q));
/** Grava a resolução no PNG para ele abrir na medida certa em programas de impressão. */
async function pngDPI(blob, dpi) { const u = new Uint8Array(await blob.arrayBuffer()), p = new Uint8Array(21), v = new DataView(p.buffer), m = Math.round(dpi / .0254); v.setUint32(0, 9); p.set([112, 72, 89, 115], 4); v.setUint32(8, m); v.setUint32(12, m); p[16] = 1; v.setUint32(17, crc32(p.subarray(4, 17))); return new Blob([u.subarray(0, 33), p, u.subarray(33)], { type: 'image/png' }); }
async function jpgDPI(blob, dpi) { const u = new Uint8Array(await blob.arrayBuffer()); if (u[2] === 0xFF && u[3] === 0xE0) { u[13] = 1; u[14] = u[16] = dpi >> 8; u[15] = u[17] = dpi & 255; } return u; }
/** Devolve [{ name, blob }]. onStep informa o andamento. */
export async function exportPages(doc, pages, o, base, onStep = () => {}) {
  const many = pages.length > 1, nm = (i, e) => `${base}${many ? '.' + String(i + 1).padStart(2, '0') : ''}.${e}`, dpi = Math.round(doc.dpi * o.scale), bleed = o.bleed ? doc.bleed : 0, out = [];
  if (o.format === 'pdf') { const list = []; for (const [i, p] of pages.entries()) { onStep(i, pages.length); await tick(); const c = raster(doc, p, { scale: o.scale, bleed }); list.push({ jpeg: new Uint8Array(await (await blobOf(c, 'image/jpeg', o.quality)).arrayBuffer()), iw: c.width, ih: c.height }); c.width = 1; } const pt = v => v / doc.dpi * 72; return [{ name: base + '.pdf', blob: makePDF(list, { trimW: pt(doc.w), trimH: pt(doc.h), bleed: pt(bleed), marks: o.marks, title: doc.name }) }]; }
  for (const [i, p] of pages.entries()) {
    onStep(i, pages.length); await tick();
    if (o.format === 'svg') { out.push({ name: nm(i, 'svg'), blob: new Blob([await toSVG(doc, p, o)], { type: 'image/svg+xml' }) }); continue; }
    const c = raster(doc, p, { scale: o.scale, transparent: o.transparent && o.format !== 'jpg', bleed }); let b = await blobOf(c, { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }[o.format], o.quality); c.width = 1;
    if (o.format === 'png') b = await pngDPI(b, dpi); if (o.format === 'jpg') b = new Blob([await jpgDPI(b, dpi)], { type: 'image/jpeg' }); out.push({ name: nm(i, o.format), blob: b });
  } return out;
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]), n = v => +(+v).toFixed(3), dataURL = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
const hex = c => parse(c) ? c : '#000000';
/** SVG com textos editáveis e fontes embutidas. */
export async function toSVG(doc, page, { transparent }) {
  const defs = []; let k = 0; const img = new Map(), texts = [];
  const paint = (f, w, hh) => { if (!f || f.type === 'none') return 'none'; if (f.type === 'solid') return hex(f.color); const id = 'g' + ++k, g = gradientGeo(f, w, hh), st = f.stops.map(s => `<stop offset="${n(s.o)}" stop-color="${hex(s.c)}"${s.a < 1 ? ` stop-opacity="${n(s.a)}"` : ''}/>`).join(''); defs.push(f.type === 'radial' ? `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${n(g.cx)}" cy="${n(g.cy)}" r="${n(g.r)}">${st}</radialGradient>` : `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n(g.x1)}" y1="${n(g.y1)}" x2="${n(g.x2)}" y2="${n(g.y2)}">${st}</linearGradient>`); return `url(#${id})`; };
  const node = async o => {
    if (o.hidden) return ''; const t = `translate(${n(o.x + o.w / 2)} ${n(o.y + o.h / 2)})${o.rot ? ` rotate(${n(o.rot)})` : ''}${o.flipX || o.flipY ? ` scale(${o.flipX ? -1 : 1} ${o.flipY ? -1 : 1})` : ''} translate(${n(-o.w / 2)} ${n(-o.h / 2)})`; let b = '';
    const stroke = o.strokeW > 0 && o.stroke?.type !== 'none' ? ` stroke="${paint(o.stroke, o.w, o.h || 1)}" stroke-width="${n(o.strokeW)}"` : '';
    if (o.type === 'group') for (const c of o.children) b += await node(c);
    else if (o.type === 'text') { texts.push(o); const L = layout(o), deco = [o.under && 'underline', o.strike && 'line-through'].filter(Boolean).join(' '), spans = L.lines.map(l => (l.mark ? `<tspan x="${o.list === 'number' ? 0 : n(o.size * .2)}" y="${n(l.y)}">${esc(l.mark)}</tspan>` : '') + `<tspan x="${n(l.x)}" y="${n(l.y)}">${esc(l.text)}</tspan>`).join(''), at = `font-family="${esc(o.font)}" font-size="${n(o.size)}" font-weight="${o.weight}"${o.italic ? ' font-style="italic"' : ''}${o.ls ? ` letter-spacing="${n(o.ls)}"` : ''} xml:space="preserve"`; if (stroke) b += `<text ${at} fill="none" stroke="${paint(o.stroke, o.w, o.h)}" stroke-width="${n(o.strokeW * 2)}" stroke-linejoin="round">${spans}</text>`; b += `<text ${at} fill="${paint(o.fill, o.w, o.h)}"${deco ? ` text-decoration="${deco}"` : ''}>${spans}</text>`; }
    else if (o.type === 'image') { const a = o.assetId && await load(o.assetId); if (a?.img) { if (!img.has(o.assetId)) { const id = 'i' + ++k; img.set(o.assetId, id); defs.push(`<image id="${id}" width="${a.img.naturalWidth}" height="${a.img.naturalHeight}" href="${await dataURL(a.blob)}"/>`); } const c = cropRect(o, a.img.naturalWidth, a.img.naturalHeight), id = 'c' + ++k; defs.push(`<clipPath id="${id}"><path d="${KINDS.rect.path(o)}"/></clipPath>`); if (o.gray && !defs.gray) { defs.gray = 1; defs.push('<filter id="pb" color-interpolation-filters="sRGB" x="0" y="0" width="1" height="1"><feColorMatrix type="matrix" values=".2126 .7152 .0722 0 0 .2126 .7152 .0722 0 0 .2126 .7152 .0722 0 0 0 0 0 1 0"/></filter>'); } b = `<g clip-path="url(#${id})"${o.gray ? ' filter="url(#pb)"' : ''}><use href="#${img.get(o.assetId)}" transform="scale(${+c.s.toFixed(6)}) translate(${n(-c.sx)} ${n(-c.sy)})"/></g>`; } if (stroke) b += `<path d="${KINDS.rect.path(o)}" fill="none"${stroke}/>`; }
    else { const round = o.type === 'path'; b = `<path d="${KINDS[o.type].path(o)}" fill="${paint(o.fill, o.w, o.h || 1)}"${o.eo ? ' fill-rule="evenodd"' : ''}${stroke}${o.dash ? ` stroke-dasharray="${n(o.strokeW * 3)} ${n(o.strokeW * 2)}"` : ''}${round ? ' stroke-linecap="round" stroke-linejoin="round"' : ''}/>`; const hd = KINDS[o.type].heads?.(o); if (hd && stroke) b += `<path d="${hd}" fill="${paint(o.stroke, o.w, 1)}"/>`; }
    let g = `<g transform="${t}"${(o.opacity ?? 1) < 1 ? ` opacity="${n(o.opacity)}"` : ''}>${b}</g>`;
    if (o.shadow) { const id = 's' + ++k, s = o.shadow; defs.push(`<filter id="${id}" filterUnits="userSpaceOnUse" x="${-doc.w}" y="${-doc.h}" width="${3 * doc.w}" height="${3 * doc.h}"><feDropShadow dx="${n(s.x)}" dy="${n(s.y)}" stdDeviation="${n(s.blur / 2)}" flood-color="${hex(s.color)}" flood-opacity="${n(s.opacity)}"/></filter>`); g = `<g filter="url(#${id})">${g}</g>`; } return g;
  };
  const bg = transparent ? '' : `<rect width="${doc.w}" height="${doc.h}" fill="${paint(page.bg, doc.w, doc.h)}"/>`; let body = ''; for (const o of page.children) body += await node(o); const css = await embedCSS(texts);
  const mm = doc.unit !== 'px', W = mm ? n(doc.w / doc.dpi * 25.4) + 'mm' : doc.w, Ht = mm ? n(doc.h / doc.dpi * 25.4) + 'mm' : doc.h;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Ht}" viewBox="0 0 ${doc.w} ${doc.h}"><defs>${css ? `<style>${css}</style>` : ''}${defs.join('')}</defs>${bg}${body}</svg>`;
}
