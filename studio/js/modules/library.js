// Biblioteca de elementos prontos: carrega os arquivos sob demanda e procura em português.
import { norm } from '../utils/helpers.js';
const D = 'assets/library/', cache = new Map();
const get = f => { if (!cache.has(f)) cache.set(f, fetch(D + f + '.json').then(r => { if (!r.ok) throw new Error(); return r.json(); }).catch(() => { cache.delete(f); throw new Error('Não foi possível carregar os elementos. Confira a conexão e tente de novo.'); })); return cache.get(f); };
export const ILLU = [['festa', 'Festa e atividades'], ['objetos', 'Objetos'], ['comida', 'Comida e bebida'], ['natureza', 'Animais e plantas'], ['lugares', 'Lugares e clima'], ['pessoas', 'Pessoas e mãos'], ['emocoes', 'Emoções e corações']];
let icons = null, illus = null; const packs = new Map();
/** Cada item vira { id, kind, name, terms, weak, ... } e só carrega o desenho quando aparece. */
export async function iconList() { return icons ||= (await get('icones')).map((r, i) => ({ id: 'ic' + i, kind: 'icon', slug: r[0], name: r[1], terms: norm(r[1]) + ' ' + r[2], weak: r[3], i, line: r.slice(4) })); }
export async function illuList() { return illus ||= (await get('ilustracoes')).map((r, i) => ({ id: 'il' + i, kind: 'illu', name: r[0], terms: r[1], weak: '', cat: r[2], i: r[3] })); }
export async function pack(f) { if (!packs.has(f)) packs.set(f, (await get(f)).map((g, i) => ({ ...g, id: f + i, kind: f === 'graficos' ? 'gfx' : 'brand', pack: f, name: g.n, cat: g.c, terms: norm(`${g.n} ${g.t} ${g.c} ${f === 'graficos' ? '' : f}`), weak: '' }))); return packs.get(f); }
/** Desenho do ícone: [largura, altura, caminho]. */
export const iconArt = async (it, fill) => fill ? (await get('icones-cheios'))[it.i] : it.line;
export const illuArt = async it => (await get('ilustra-' + it.cat))[it.i];

const STOP = new Set('de da do das dos com para pra em e o a os as um uma no na'.split(' '));
export const words = q => norm(q).split(/[^a-z0-9]+/).filter(w => w && !STOP.has(w));
/** Reduz o plural: cartões > cartao, flores > flor, sacolas > sacola. */
const stems = w => { const s = new Set([w]); if (w.length > 3) { if (w.endsWith('oes') || w.endsWith('aes')) s.add(w.slice(0, -3) + 'ao'); if (w.endsWith('ais')) s.add(w.slice(0, -2) + 'l'); if (w.endsWith('eis')) s.add(w.slice(0, -2) + 'l'); if (w.endsWith('ns')) s.add(w.slice(0, -2) + 'm'); if (/[rzs]es$/.test(w)) s.add(w.slice(0, -2)); if (w.endsWith('s')) s.add(w.slice(0, -1)); } return [...s]; };
export function rank(list, q) {
  const W = words(q).map(stems); if (!W.length) return list; const out = [];
  for (const it of list) {
    let t = 0; const T = it.T ||= it.terms.split(/[^a-z0-9]+/), K = it.K ||= it.weak.split(/[^a-z0-9]+/), n = it.N ||= norm(it.name).split(/[^a-z0-9]+/);
    for (const s of W) { let b = 0; for (const w of s) { const g = (a, full, part) => { for (const x of a) if (x === w) b = Math.max(b, full); else if (w.length > 2 && x.startsWith(w)) b = Math.max(b, part); }; g(n, 10, 6); g(T, 7, 4); g(K, 3, 0); } if (!b) { t = 0; break; } t += b; }
    if (t) out.push([t - n.length * .1, it]);
  }
  return out.sort((a, b) => b[0] - a[0]).map(x => x[1]);
}
/** Endereços de busca do Magnific, abertos em outra aba. A busca dentro do app depende da chave no servidor. */
export const magnificLinks = q => { const s = words(q).join('-'); return s ? [['Ícones', 'icones'], ['Vetores', 'vetores'], ['PSD e PNG', 'psd']].map(([n, p]) => [n, `https://www.magnific.com/br/${p}/${encodeURIComponent(s)}`]) : []; };
