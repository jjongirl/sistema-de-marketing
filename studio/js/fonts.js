// Fontes: carregadas só quando um texto precisa delas. Todas ficam no próprio projeto, então funcionam sem internet.
import * as db from './database.js';
import { MAX_FONT } from './utils/validation.js';
const V = (f, it) => [{ file: f + '.woff2', weight: '100 900', style: 'normal' }, ...(it ? [{ file: f + '-italic.woff2', weight: '100 900', style: 'italic' }] : [])];
const one = f => [{ file: f + '.woff2', weight: '400', style: 'normal' }];
const W9 = [100, 200, 300, 400, 500, 600, 700, 800, 900];
const LIB = [
  { name: 'Heebo', faces: V('heebo'), weights: W9 },
  { name: 'Sari', tag: 'Click', faces: [{ file: 'marca/sari-light-italic.woff2', weight: '300', style: 'italic' }, { file: 'marca/sari-extrabold-italic.woff2', weight: '800', style: 'italic' }], weights: [300, 800], italicOnly: true },
  { name: 'Circular Std', tag: 'Impresul', faces: [{ file: 'marca/circular-book.woff2', weight: '400', style: 'normal' }, { file: 'marca/circular-black.woff2', weight: '900', style: 'normal' }], weights: [400, 900] },
  { name: 'Anton', faces: one('anton'), weights: [400] }, { name: 'Archivo', faces: V('archivo', 1), weights: W9 }, { name: 'Bebas Neue', faces: one('bebas-neue'), weights: [400] }, { name: 'Caveat', faces: V('caveat'), weights: [400, 500, 600, 700] },
  { name: 'DM Sans', faces: V('dm-sans', 1), weights: W9 }, { name: 'Fraunces', faces: V('fraunces', 1), weights: W9 }, { name: 'Inter', faces: V('inter', 1), weights: W9 }, { name: 'Lora', faces: V('lora', 1), weights: [400, 500, 600, 700] }, { name: 'Montserrat', faces: V('montserrat', 1), weights: W9 },
  { name: 'Oswald', faces: V('oswald'), weights: [200, 300, 400, 500, 600, 700] }, { name: 'Pacifico', faces: one('pacifico'), weights: [400] }, { name: 'Playfair Display', faces: V('playfair-display', 1), weights: [400, 500, 600, 700, 800, 900] },
  { name: 'Poppins', faces: [400, 500, 600, 700, 800].flatMap(w => [{ file: `poppins-${w}.woff2`, weight: String(w), style: 'normal' }, { file: `poppins-${w}-italic.woff2`, weight: String(w), style: 'italic' }]), weights: [400, 500, 600, 700, 800] }, { name: 'Space Grotesk', faces: V('space-grotesk'), weights: [300, 400, 500, 600, 700] },
];
export const WEIGHTS = { 100: 'Thin', 200: 'Extra Light', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semibold', 700: 'Bold', 800: 'Extrabold', 900: 'Black' };
export const fonts = [...LIB];
export const fontByName = n => fonts.find(f => f.name === n);
const faces = new Map();
for (const f of LIB) register(f);
function register(f) { for (const x of f.faces) { const ff = new FontFace(f.name, x.buffer || `url("assets/fonts/${x.file}")`, { weight: x.weight, style: x.style }); document.fonts.add(ff); faces.set(x, ff); } }
const done = new Set();
export const fontReady = o => done.has(key(o)) || !fontByName(o.font);
const key = o => `${o.italic ? 'i' : 'n'}${o.weight}${o.font}`;
/** Garante que a fonte do objeto de texto foi carregada. */
export async function ensureFont(o) { const k = key(o); if (done.has(k) || !fontByName(o.font)) return; try { await document.fonts.load(`${o.italic ? 'italic ' : ''}${o.weight} 40px "${o.font}"`, 'Aãgç'); } catch { /* usa a fonte alternativa */ } done.add(k); }
export async function loadUserFonts() { for (const r of await db.all('fonts')) addUser(r); sort(); }
const sort = () => fonts.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
function addUser(r) {
  let f = fontByName(r.family); if (!f) { f = { name: r.family, user: true, faces: [], weights: [] }; fonts.push(f); }
  const x = { weight: String(r.weight), style: r.style, buffer: r.data, rec: r.id }; f.faces.push(x); if (!f.weights.includes(+r.weight)) f.weights = [...f.weights, +r.weight].sort((a, b) => a - b);
  const ff = new FontFace(f.name, r.data, { weight: x.weight, style: x.style }); document.fonts.add(ff); faces.set(x, ff); for (const k of [...done]) if (k.endsWith(f.name)) done.delete(k);
}
const NAMES = [[/thin|hairline/i, 100], [/extra ?light|ultra ?light/i, 200], [/light/i, 300], [/semi ?bold|demi/i, 600], [/extra ?bold|ultra ?bold/i, 800], [/black|heavy/i, 900], [/bold/i, 700], [/medium/i, 500]];
/** Importa TTF, OTF, WOFF ou WOFF2. O nome do arquivo define família, peso e itálico. */
export async function importFont(file) {
  if (!/\.(ttf|otf|woff2?)$/i.test(file.name)) throw new Error(`"${file.name}" não é uma fonte TTF, OTF, WOFF ou WOFF2.`);
  if (file.size > MAX_FONT) throw new Error(`"${file.name}" passa do limite de 10 MB.`);
  const data = await file.arrayBuffer(), base = file.name.replace(/\.\w+$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]+/g, ' ');
  const style = /italic|oblique|italico/i.test(base) ? 'italic' : 'normal', weight = (NAMES.find(([r]) => r.test(base)) || [0, 400])[1];
  const family = (base.replace(/\b(extra|ultra|semi|demi)?\s?(thin|hairline|light|bold|black|heavy|medium|regular|book|italic|oblique|italico)\b/gi, '').replace(/\s+/g, ' ').trim() || base).slice(0, 60);
  try { await new FontFace('teste-' + Date.now(), data.slice(0)).load(); } catch { throw new Error(`"${file.name}" não pôde ser lida como fonte.`); }
  const rec = { id: `${family}|${weight}|${style}`.toLowerCase(), family, weight, style, data, name: file.name };
  const isNew = !(await db.get('fonts', rec.id)); await db.put('fonts', rec); if (isNew) addUser(rec); sort(); return family;
}
/** Regras @font-face com os arquivos embutidos, para o SVG exportado. */
export async function embedCSS(objs) {
  const need = new Map(); for (const o of objs) { const f = fontByName(o.font); if (!f) continue; const st = o.italic ? 'italic' : 'normal'; const c = f.faces.filter(x => x.style === st).length ? f.faces.filter(x => x.style === st) : f.faces; const x = c.find(x => { const [a, b] = x.weight.split(' ').map(Number); return o.weight >= a && o.weight <= (b || a); }) || c[0]; need.set(x, f.name); }
  let css = ''; for (const [x, n] of need) { const b = new Uint8Array(x.buffer || await (await fetch('assets/fonts/' + x.file)).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); css += `@font-face{font-family:"${n}";font-weight:${x.weight};font-style:${x.style};src:url(data:font/${b[0] === 0x77 ? (b[3] === 0x32 ? 'woff2' : 'woff') : 'otf'};base64,${btoa(s)})}`; } return css;
}
