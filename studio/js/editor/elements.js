// Painel Elementos: busca única em formas, gráficos, ícones, ilustrações e peças das marcas.
import { h, icon, toast, pickFiles, debounce, $$ } from '../utils/helpers.js';
import { S, page, emit } from './store.js';
import { insert, insertImage, place, refit } from './actions.js';
import { KINDS, solid, make, scaleObj, build } from './objects.js';
import { drawPage } from './render.js';
import { prepare } from './export.js';
import { aabb } from './geometry.js';
import { addFile } from '../assets.js';
import { parse } from '../utils/colors.js';
import { prefs, setPref } from '../state.js';
import { IMG_ACCEPT } from '../utils/validation.js';
import * as MG from '../modules/magnific.js';
import { iconList, illuList, pack, iconArt, illuArt, rank, words, magnificLinks, ILLU } from '../modules/library.js';
const NS = 'http://www.w3.org/2000/svg', TABS = [['all', 'Tudo'], ['click', 'Click'], ['impresul', 'Impresul'], ['icon', 'Ícones'], ['illu', 'Ilustrações'], ['gfx', 'Gráficos'], ['shape', 'Formas'], ['mg', 'Magnific']];
const SHAPES = [['rect', {}, 'Retângulo'], ['rect', { w: 240, h: 240, name: 'Quadrado' }, 'Quadrado'], ['rect', { radius: 32, name: 'Retângulo arredondado' }, 'Arredondado'], ['rect', { w: 360, h: 72, radius: 36, name: 'Pílula', fill: solid('#E6007E') }, 'Pílula'], ['ellipse', { name: 'Círculo' }, 'Círculo'], ['ellipse', { h: 160 }, 'Elipse'], ['triangle', {}, 'Triângulo'], ['diamond', {}, 'Losango'], ['polygon', { name: 'Hexágono' }, 'Polígono'], ['star', {}, 'Estrela'], ['balloon', {}, 'Balão'], ['arc', {}, 'Arco']];
const LINES = [['line', {}, 'Linha'], ['line', { end: 'arrow', name: 'Seta' }, 'Seta'], ['line', { start: 'arrow', end: 'arrow', name: 'Seta dupla' }, 'Seta dupla'], ['line', { dash: true, name: 'Linha tracejada' }, 'Tracejada']];
const shapeItems = [...SHAPES, ...LINES].map((s, i) => ({ id: 'sh' + i, kind: 'shape', s, name: s[2], terms: s[2].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase() + ' forma', weak: '' }));
const svg = (w, hh, parts, pad = 0) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', `${-pad} ${-pad} ${w + 2 * pad} ${hh + 2 * pad}`); for (const [d, f, x, y, eo, op] of parts) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('fill', f); if (x || y) p.setAttribute('transform', `translate(${x} ${y})`); if (eo) p.setAttribute('fill-rule', 'evenodd'); if (op < 1) p.setAttribute('opacity', op); s.append(p); } return s; };
export function glyph(o) { const s = document.createElementNS(NS, 'svg'), k = 40 / Math.max(o.w, o.h), K = KINDS[o.type]; scaleObj(o, k); o.strokeW = K.open ? 2.5 : 0; s.setAttribute('viewBox', `${o.w / 2 - 24} ${o.h / 2 - 24} 48 48`); const add = (d, f, st) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('fill', f); if (st) { p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', 2.5); if (o.dash) p.setAttribute('stroke-dasharray', '6 4'); } s.append(p); }; add(K.path(o), K.open ? 'none' : 'currentColor', K.open); const hd = K.heads?.(o); if (hd) add(hd, 'currentColor'); return s; }
/** Cor inicial do elemento: a principal da marca, ou branco quando o fundo da página é escuro. */
function ink() { const f = page().bg, l = (f.stops ? f.stops.map(s => s.c) : [f.color]).map(c => { const p = parse(c) || { r: 255, g: 255, b: 255 }; return (.3 * p.r + .59 * p.g + .11 * p.b) / 255; }); return l.reduce((a, b) => a + b, 0) / l.length < .4 ? '#FFFFFF' : S.doc.brand === 'impresul' ? '#1D1D1B' : '#132957'; }
const vec = (d, w, hh, color, p = {}) => ({ type: 'vector', d, vw: w, vh: hh, w, h: hh, fill: solid(color), ...p });
const size = (o, to) => { const k = to / Math.max(o.w, o.h); return scaleObj(o, k); };
async function run(it, opt, fill) {
  if (it.kind === 'shape') return insert(it.s[0], structuredClone(it.s[1]), opt);
  if (it.kind === 'icon') { const [w, hh, d] = await iconArt(it, fill); return place(size(make('vector', vec(d, w, hh, ink(), { name: it.name })), 220), opt); }
  if (it.kind === 'illu') { const P = await illuArt(it), g = build({ type: 'group', name: it.name, w: 32, h: 32, children: P.map(([c, x, y, w, hh, d, eo, op], i) => vec(d, w, hh, c, { x, y, name: 'Parte ' + (i + 1), ...(eo ? { eo: 1 } : {}), opacity: op })) }); return place(size(g, 420), opt); }
  if (it.kind === 'gfx' && it.d) return place(make('vector', vec(it.d, it.w, it.h, ink(), { name: it.name, ...(it.eo ? { eo: 1 } : {}) })), opt);
  return place(build(it.o), { ...opt, anchor: it.kind === 'brand', cover: it.cover, under: it.under });
}
/* Miniatura das peças das marcas: desenhada pelo próprio motor, recortada no elemento. */
const shots = new Map(); let queue = Promise.resolve();
const shot = it => { if (!shots.has(it.id)) shots.set(it.id, queue = queue.then(async () => {
  const o = build(it.o), pg = { bg: it.bg ? solid(it.bg) : { type: 'none' }, children: [o] }; await prepare(null, [pg]); refit(o); const b = aabb(o), full = it.under || b.h > 1000, p = Math.max(b.w, b.h) * .07, v = full ? { x: 0, y: 0, w: 1080, h: 1350 } : { x: b.x - p, y: b.y - p, w: b.w + 2 * p, h: b.h + 2 * p }, k = 260 / Math.max(v.w, v.h), c = document.createElement('canvas'); c.width = Math.ceil(v.w * k); c.height = Math.ceil(v.h * k); const x = c.getContext('2d');
  if (it.bg) { x.fillStyle = it.bg; x.fillRect(0, 0, c.width, c.height); } x.scale(k, k); x.translate(-v.x, -v.y); drawPage(x, { w: 1080, h: 1350 }, pg, { transparent: true, ui: true }); await new Promise(r => setTimeout(r)); return c.toDataURL('image/webp', .85);
}).catch(() => null)); return shots.get(it.id); };
let io = null; const seen = new WeakMap();
const lazy = (el, fn) => { seen.set(el, fn); io.observe(el); };
export function mountElements(b, { source, uploadFiles }) {
  io?.disconnect(); io = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); const f = seen.get(e.target); seen.delete(e.target); f?.(); } }), { root: b.closest('.left'), rootMargin: '300px' });
  let tab = TABS.some(t => t[0] === prefs.elTab) ? prefs.elTab : 'all', fill = prefs.elFill === true, job = 0, mgKind = MG.KINDS_MG.some(k => k[0] === prefs.mgKind) ? prefs.mgKind : 'icone', mgStyle = '', mgAbort = null, mgOn = false;
  const q = h('input', { class: 'inp', type: 'search', placeholder: 'Buscar: presente, seta, pílula…', 'aria-label': 'Buscar elementos' }), chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Tipo de elemento' }), out = h('div', { class: 'eres' });
  const order = S.doc.brand === 'impresul' ? ['all', 'impresul', 'click'] : ['all', 'click', 'impresul'], tabs = [...TABS].sort((a, c) => (order.indexOf(a[0]) + 9) % 9 - (order.indexOf(c[0]) + 9) % 9);
  const go = t => { tab = t; setPref('elTab', t); draw(); b.closest('.left').scrollTop = 0; };
  const tile = it => {
    const label = it.name, big = it.kind === 'brand' || !!it.o, bt = source(h('button', { type: 'button', class: big ? 'btile' : 'etile' + (it.kind === 'illu' ? ' illu' : ''), title: it.nota ? `${label}. ${it.nota}` : label, 'aria-label': 'Inserir ' + label }), async o => { try { await run(it, o, fill); } catch (e) { toast(e.message || 'Não foi possível inserir o elemento.', { error: true }); } });
    if (it.kind === 'shape') bt.append(glyph(make(it.s[0], structuredClone(it.s[1]))));
    else if (big) { const box = h('span', { class: 'bth', style: it.bg ? { background: it.bg } : {} }); bt.append(box, h('span', { class: 'btn-n' }, label)); lazy(bt, async () => { const u = await shot(it); if (u) box.append(h('img', { src: u, alt: '', draggable: false })); }); }
    else lazy(bt, async () => { try { if (it.kind === 'icon') { const [w, hh, d] = await iconArt(it, fill), p = Math.max(w, hh) * .14; bt.append(svg(w, hh, [[d, 'currentColor']], p)); } else if (it.kind === 'illu') bt.append(svg(32, 32, (await illuArt(it)).map(([c, x, y, , , d, eo, op]) => [d, c, x, y, eo, op]))); else bt.append(svg(it.w, it.h, [[it.d, 'currentColor', 0, 0, it.eo]], Math.max(it.w, it.h) * .08)); } catch { bt.disabled = true; } });
    return bt;
  };
  /* Grade que cresce sozinha ao rolar, sem criar mil botões de uma vez. */
  const grid = (list, step = 60) => { const big = list[0]?.kind === 'brand' || !!list[0]?.o, g = h('div', { class: big ? 'bgrid' : 'egrid' }); let n = 0; const more = () => { const s = list.slice(n, n + step); n += s.length; g.append(...s.map(tile)); if (n < list.length) lazy(g.lastChild.kind ? g.lastChild : sentinel(g), more); }; const sentinel = x => { x.querySelector('.sent')?.remove(); const s = h('i', { class: 'sent', 'aria-hidden': 'true' }); x.append(s); return s; }; more(); return g; };
  const sec = (title, list, t, max) => { if (!list.length) return []; const cut = max && list.length > max; return [h('div', { class: 'eh' }, h('h3', {}, title), cut ? h('button', { type: 'button', class: 'lk', 'aria-label': `Ver tudo em ${title}`, onClick: () => go(t) }, 'Ver tudo') : null), grid(cut ? list.slice(0, max) : list)]; };
  const byCat = list => { const m = new Map(); for (const i of list) { if (!m.has(i.cat)) m.set(i.cat, []); m.get(i.cat).push(i); } return [...m]; };
  const extras = () => [h('h3', {}, 'Desenho'), h('button', { type: 'button', class: 'btn wide', onClick: () => emit('tool', 'pencil') }, icon('pencil', 16), 'Desenhar à mão livre'), h('h3', {}, 'Moldura'), source(h('button', { type: 'button', class: 'btn wide' }, icon('upload', 16), 'Moldura para foto'), o => insert('image', { w: 480, h: 600, name: 'Moldura' }, o)), h('p', { class: 'hint' }, 'A moldura reserva o espaço. Selecione a moldura e clique em uma foto para preencher.')];
  const fills = () => h('div', { class: 'two', role: 'group', 'aria-label': 'Estilo do ícone' }, [['Traço', false], ['Cheio', true]].map(([n, v]) => h('button', { type: 'button', class: fill === v ? 'on' : '', 'aria-pressed': fill === v, onClick: () => { fill = v; setPref('elFill', v); draw(); } }, n)));
  /* Resultados do Magnific dentro do painel. Só existe quando o servidor está configurado. */
  const mgTile = (it, kind) => {
    const bt = source(h('button', { type: 'button', class: kind === 'icone' ? 'etile mgi' : 'utile', title: it.nome, 'aria-label': 'Inserir ' + it.nome }, h('img', { src: it.mini, alt: '', loading: 'lazy', draggable: false, referrerPolicy: 'no-referrer' })), async o => {
      if (bt.classList.contains('busy')) return; bt.classList.add('busy'); bt.setAttribute('aria-busy', 'true'); const doc = S.doc?.id;
      try { const a = await addFile(await MG.download(kind, it)); emit('assets'); if (S.doc?.id === doc) await insertImage(a, { ...(kind === 'icone' ? { fit: .22 } : {}), ...o }); else toast('A imagem ficou guardada em Uploads.'); } catch (e) { toast(e.message || 'Não foi possível trazer o elemento.', { error: true }); if (e.locked) draw(); } finally { bt.classList.remove('busy'); bt.removeAttribute('aria-busy'); }
    }); return bt;
  };
  const mgLock = () => h('div', { class: 'mgf' }, h('h3', {}, 'Busca do Magnific'), h('p', { class: 'hint' }, 'Não deu para confirmar o seu login. Saia do sistema, entre de novo e volte aqui.'), h('button', { type: 'button', class: 'btn wide', onClick: async () => { await MG.status(true); draw(); } }, 'Tentar de novo'));
  async function mgDraw(me, t, st) {
    if (!st.liberado) return out.replaceChildren(mgLock());
    const top = [h('div', { class: 'two three', role: 'group', 'aria-label': 'O que procurar no Magnific' }, MG.KINDS_MG.map(([k, n]) => h('button', { type: 'button', class: mgKind === k ? 'on' : '', 'aria-pressed': mgKind === k, onClick: () => { mgKind = k; setPref('mgKind', k); draw(); } }, n)))];
    if (mgKind === 'icone') { const s = h('select', { class: 'inp', 'aria-label': 'Estilo do ícone' }, MG.STYLES_MG.map(([v, n]) => h('option', { value: v }, n))); s.value = mgStyle; s.onchange = () => { mgStyle = s.value; draw(); }; top.push(s); }
    const note = h('p', { class: 'hint' }, 'Cada elemento inserido conta no limite diário de downloads da conta do Magnific.');
    if (t.trim().length < 2) return out.replaceChildren(...top, h('p', { class: 'hint' }, 'Digite na busca acima o que você procura.'), note);
    mgAbort?.abort(); const ab = mgAbort = new AbortController(), kind = mgKind, g = h('div', { class: kind === 'icone' ? 'egrid' : 'ugrid' }), msg = h('p', { class: 'hint', role: 'status' }, 'Buscando…'), foot = h('div'); out.replaceChildren(...top, msg, g, foot, note); let pg = 0;
    const more = async () => { foot.replaceChildren(); try { const r = await MG.search(kind, t.trim(), ++pg, mgStyle, ab.signal); if (me !== job) return; msg.remove(); g.append(...r.itens.map(i => mgTile(i, kind))); if (!g.children.length) foot.append(h('p', { class: 'hint' }, `O Magnific não achou nada com "${t.trim()}".`)); if (r.mais) foot.append(h('button', { type: 'button', class: 'btn wide', onClick: more }, 'Mostrar mais')); } catch (e) { if (e.name === 'AbortError' || me !== job) return; if (e.locked) return draw(); pg--; msg.remove(); foot.replaceChildren(h('p', { class: 'hint' }, e.message), h('button', { type: 'button', class: 'btn wide', onClick: more }, 'Tentar de novo')); } };
    await more();
  }
  const magnific = t => { if (mgOn) return h('section', { class: 'mag' }, h('button', { type: 'button', class: 'btn wide', onClick: () => go('mg') }, icon('search', 16), words(t).length ? `Ver "${t.trim().slice(0, 24)}" no Magnific` : 'Procurar no Magnific')); const l = magnificLinks(t), el = h('section', { class: 'mag' }, h('h3', {}, l.length ? `Procurar "${t.trim()}" no Magnific` : 'Magnific')); if (l.length) el.append(h('div', { class: 'btns' }, l.map(([n, u]) => h('a', { class: 'btn sm', href: u, target: '_blank', rel: 'noopener noreferrer' }, n)))); el.append(h('p', { class: 'hint' }, l.length ? 'Abre a busca em outra aba, com a sua conta. Baixe em PNG ou SVG e traga o arquivo para cá.' : 'Digite na busca acima e os atalhos para procurar a mesma palavra no Magnific aparecem aqui.'), l.length ? h('button', { type: 'button', class: 'btn sm', onClick: async () => { const f = await pickFiles(IMG_ACCEPT); if (f.length) await uploadFiles(f); } }, icon('import', 15), 'Trazer arquivo baixado') : null); return el; };
  async function draw() {
    const me = ++job, t = q.value, on = words(t).length > 0; $$('button', chips).forEach(c => { const a = c.dataset.t === tab; c.classList.toggle('on', a); c.setAttribute('aria-pressed', a); });
    if (tab === 'mg') { const st = await MG.status(); if (me !== job) return; if (st.configurado) return mgDraw(me, t, st); tab = 'all'; return draw(); }
    mgAbort?.abort(); const kids = [], all = tab === 'all'; try {
      const want = k => all || tab === k, r = l => on ? rank(l, t) : l;
      if (all && !on) {
        const [ic, il, gf, ck, im] = await Promise.all([iconList(), illuList(), pack('graficos'), pack('click'), pack('impresul')]); const B = { click: ck, impresul: im };
        for (const k of order.slice(1)) if (!S.doc.brand || S.doc.brand === k) { const p = B[k], pick = k === 'click' ? ['Título adesivo', 'Card navy', 'Pílula magenta', 'Anotação com seta'] : ['Título, fio e subtítulo preto', 'Split preto com foto', 'Tarja', 'Lista preto']; kids.push(...sec(k === 'click' ? 'Padrão Click' : 'Padrão Impresul', [...pick.map(n => p.find(x => x.name === n)), ...p.filter(x => !pick.includes(x.name))], k, 4)); }
        kids.push(...sec('Gráficos', gf.filter(x => x.d), 'gfx', 12), ...sec('Ícones', ic, 'icon', 12), ...sec('Ilustrações', il.filter(x => x.cat === 'festa'), 'illu', 12), ...sec('Formas', shapeItems, 'shape', 8));
      } else {
        for (const k of order.slice(1)) if (want(k)) { const l = r(await pack(k)); if (on) kids.push(...sec(k === 'click' ? 'Padrão Click' : 'Padrão Impresul', l, k, all ? 4 : 0)); else { kids.push(h('p', { class: 'hint' }, 'Cada peça entra na posição do padrão de 1080 × 1350 e continua editável: clique duas vezes para mexer dentro dela.')); for (const [c, x] of byCat(l)) kids.push(...sec(c, x)); } }
        if (want('gfx')) { const l = r(await pack('graficos')); if (on) kids.push(...sec('Gráficos', l.filter(x => x.d), 'gfx', all ? 12 : 0), ...sec('Gráficos compostos', l.filter(x => x.o), 'gfx')); else for (const [c, x] of byCat(l)) { kids.push(...sec(c, x.filter(y => y.d))); if (x.some(y => y.o)) kids.push(...(x.some(y => y.d) ? [grid(x.filter(y => y.o))] : sec(c, x))); } }
        if (want('shape')) { if (on) kids.push(...sec('Formas', r(shapeItems), 'shape')); else kids.push(...sec('Formas', shapeItems.slice(0, SHAPES.length)), ...sec('Linhas', shapeItems.slice(SHAPES.length)), ...extras()); }
        if (want('icon')) { const l = r(await iconList()); if (!all) kids.push(fills()); kids.push(...sec('Ícones', l, 'icon', all ? 16 : 0)); }
        if (want('illu')) { const l = r(await illuList()); if (on) kids.push(...sec('Ilustrações', l, 'illu', all ? 16 : 0)); else for (const [c, n] of ILLU) kids.push(...sec(n, l.filter(x => x.cat === c))); }
        if (on && !kids.some(k => k.classList?.contains('egrid') || k.classList?.contains('bgrid'))) kids.push(h('p', { class: 'hint' }, `Nada aqui com "${t.trim()}". Tente uma palavra mais simples${all ? '' : ', ou procure em Tudo'}.`));
      }
      if (['all', 'icon', 'illu', 'gfx'].includes(tab)) kids.push(magnific(t));
    } catch (e) { kids.push(h('p', { class: 'hint' }, e.message), h('button', { type: 'button', class: 'btn', onClick: draw }, 'Tentar de novo')); }
    if (me === job) out.replaceChildren(...kids);
  }
  chips.append(...tabs.map(([id, n]) => h('button', { type: 'button', class: 'chp', dataset: { t: id }, onClick: () => go(id) }, n)));
  const chip = $$('button', chips).find(c => c.dataset.t === 'mg'); chip.hidden = true;
  const soon = debounce(draw, 160), later = debounce(draw, 600); q.addEventListener('input', () => (tab === 'mg' ? later : soon)());
  b.append(h('div', { class: 'esr' }, q, chips), out); draw();
  MG.status().then(st => { if (!st.configurado || !out.isConnected) return; mgOn = true; chip.hidden = false; if (tab !== 'mg') draw(); });
}
