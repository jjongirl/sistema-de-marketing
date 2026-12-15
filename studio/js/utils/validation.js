// Validação e limpeza de tudo o que entra de fora.
const MB = 1048576;
export const MAX_IMAGE = 40 * MB, MAX_FONT = 10 * MB, MAX_ZIP = 400 * MB;
export const IMG_ACCEPT = '.png,.jpg,.jpeg,.webp,.gif,.svg,image/png,image/jpeg,image/webp,image/gif,image/svg+xml';
const SIG = [['image/png', [0x89, 0x50, 0x4E, 0x47]], ['image/jpeg', [0xFF, 0xD8, 0xFF]], ['image/gif', [0x47, 0x49, 0x46, 0x38]]];
/** Descobre o tipo pelo conteúdo do arquivo, não pela extensão. */
export async function sniffImage(blob) {
  const b = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
  for (const [t, s] of SIG) if (s.every((v, i) => b[i] === v)) return t;
  if (String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP') return 'image/webp';
  if (/<svg[\s>]/i.test(await blob.slice(0, 65536).text())) return 'image/svg+xml';
  return null;
}
const OK = new Set('svg g defs style path polygon polyline rect circle ellipse line text tspan textPath clipPath mask pattern use symbol linearGradient radialGradient stop filter feGaussianBlur feOffset feBlend feColorMatrix feComposite feFlood feMerge feMergeNode feDropShadow image title desc'.split(' '));
/** Remove scripts, eventos, elementos desconhecidos e qualquer referência externa. Devolve o SVG limpo e as dimensões. */
export function sanitizeSVG(src) {
  const doc = new DOMParser().parseFromString(src, 'image/svg+xml'), root = doc.documentElement;
  if (root.localName !== 'svg' || doc.querySelector('parsererror')) throw new Error('O SVG está corrompido ou não pôde ser lido.');
  const local = v => /^\s*(#|data:image\/(png|jpe?g|webp|gif);)/i.test(v);
  const css = t => t.replace(/@import[^;]*;?/gi, '').replace(/url\(\s*(['"]?)(?!#|data:image\/)[^)]*\)/gi, 'none').replace(/expression\s*\(|javascript:/gi, '');
  for (const e of [root, ...root.querySelectorAll('*')]) {
    if (!OK.has(e.localName)) { e.remove(); continue; }
    for (const a of [...e.attributes]) {
      const n = a.name.toLowerCase();
      if (n.startsWith('on') || (/(^|:)href$/.test(n) && !local(a.value)) || (a.prefix && !['xlink', 'xml', 'xmlns'].includes(a.prefix))) e.removeAttributeNode(a);
      else if (/url\(|javascript:/i.test(a.value)) a.value = css(a.value);
    }
    if (e.localName === 'style') e.textContent = css(e.textContent);
  }
  let vb = (root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  let w = parseFloat(root.getAttribute('width')), h = parseFloat(root.getAttribute('height'));
  if (vb.length !== 4 || vb.some(v => !Number.isFinite(v)) || !vb[2] || !vb[3]) { w = w || 300; h = h || 300; vb = [0, 0, w, h]; root.setAttribute('viewBox', vb.join(' ')); }
  const k = 1000 / Math.max(vb[2], vb[3]); w = vb[2] * k; h = vb[3] * k;
  root.setAttribute('width', w); root.setAttribute('height', h);
  return { svg: new XMLSerializer().serializeToString(root), w: Math.round(w), h: Math.round(h) };
}
const T = { group: 1, text: 1, image: 1, rect: 1, ellipse: 1, triangle: 1, polygon: 1, star: 1, diamond: 1, balloon: 1, arc: 1, line: 1, path: 1, vector: 1 };
/** Confere a estrutura de um projeto importado antes de gravar. */
export function validateProject(p) {
  const bad = m => { throw new Error('Arquivo de projeto inválido: ' + m); };
  if (!p || typeof p !== 'object' || !Array.isArray(p.pages) || !p.pages.length) bad('não há páginas.');
  if (!(p.w > 0 && p.h > 0 && p.w < 60000 && p.h < 60000)) bad('dimensões fora do limite.');
  const walk = (l, d) => { if (!Array.isArray(l) || d > 20) bad('estrutura de camadas desconhecida.'); for (const o of l) { if (!o || !T[o.type]) bad('tipo de elemento desconhecido (' + String(o?.type).slice(0, 30) + ').'); for (const k of ['x', 'y', 'w', 'h']) if (!Number.isFinite(o[k])) bad('posição de elemento ausente.'); if (o.type === 'vector' && (typeof o.d !== 'string' || !/^M[-\d. MLCQZ]*$/.test(o.d) || !(o.vw >= 0) || !(o.vh >= 0))) bad('desenho de gráfico desconhecido.'); if (o.type === 'group') walk(o.children, d + 1); } };
  p.pages.forEach(g => walk(g.children, 0)); return p;
}
