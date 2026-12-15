// Painel esquerdo: só aparecem as áreas que já funcionam.
import { h, icon, iconBtn, toast, pickFiles, norm, confirmBox, $$ } from '../utils/helpers.js';
import { S, on, emit, page, touch, commit, selected } from './store.js';
import { insert, insertImage } from './actions.js';
import { solid } from './objects.js';
import { mountElements } from './elements.js';
import { fonts, importFont } from '../fonts.js';
import { BRANDS, brandById } from '../modules/brands.js';
import { allTemplates, applyTemplate, templateThumb } from '../modules/templates.js';
import { addFile, load } from '../assets.js';
import { IMG_ACCEPT } from '../utils/validation.js';
import { mountLayers } from './layers.js';
import { swatches } from './controls.js';
import { prefs, setPref } from '../state.js';
import * as db from '../database.js';
import { toPage } from './stage.js';
export const TABS = [['templates', 'Modelos', 'templates'], ['elements', 'Elementos', 'shapes'], ['text', 'Texto', 'text'], ['uploads', 'Uploads', 'upload'], ['brand', 'Marcas', 'brand'], ['bg', 'Fundo', 'back2'], ['layers', 'Camadas', 'layers']];
let root, dropImpl = null;
export function mountPanel(el) { root = el; on.layers(); on('assets fonts', () => { if (['uploads', 'text'].includes(prefs.panel)) show(prefs.panel); }); show(TABS.some(t => t[0] === prefs.panel) ? prefs.panel : 'elements'); }
export function show(id) { setPref('panel', id); $$('.rail button').forEach(b => { const a = b.dataset.tab === id; b.classList.toggle('on', a); b.setAttribute('aria-pressed', a); }); const body = h('div', { class: 'pbody' }); root.replaceChildren(h('h2', {}, TABS.find(t => t[0] === id)[1]), body); PANELS[id](body); }
/** Clique insere no centro; arrastar solta no ponto da prancheta. */
function source(el, run) { el.draggable = true; el.addEventListener('click', async () => { await run({}); document.querySelector('.stage')?.focus({ preventScroll: true }); }); el.addEventListener('dragstart', e => { dropImpl = run; e.dataTransfer.setData('text/plain', ''); e.dataTransfer.effectAllowed = 'copy'; }); el.addEventListener('dragend', () => { dropImpl = null; }); return el; }
export function dropAt(e) { if (!dropImpl) return false; dropImpl({ at: toPage(e.clientX, e.clientY) }); dropImpl = null; return true; }
export async function uploadFiles(files, at = null, place = true) {
  let ok = 0, lastA; for (const f of files) try { const a = await addFile(f); lastA = a; ok++; if (place) await insertImage(a, at ? { at: files.length > 1 ? { x: at.x + ok * 20, y: at.y + ok * 20 } : at } : {}); } catch (e) { toast(e?.name === 'QuotaExceededError' ? 'O navegador está sem espaço para guardar mais imagens.' : e.message, { error: true }); } if (ok) { emit('assets'); if (!place) toast(ok > 1 ? `${ok} imagens adicionadas.` : 'Imagem adicionada.'); } return lastA;
}
const PANELS = {
  async templates(b) {
    const q = h('input', { class: 'inp', type: 'search', placeholder: 'Buscar modelo', 'aria-label': 'Buscar modelo' }), g = h('div', { class: 'tgrid' }); b.append(q, h('p', { class: 'hint' }, 'Aplicar um modelo acrescenta as páginas dele a este projeto, ajustadas ao tamanho atual.'), g); const list = await allTemplates();
    const draw = () => { const l = list.filter(t => norm(t.name + t.category + (brandById(t.brand)?.name || '')).includes(norm(q.value))); g.replaceChildren(...(l.length ? l.map(t => { const bt = h('button', { type: 'button', class: 'tcard', onClick: async () => { await applyTemplate(t); toast(`Modelo aplicado: ${t.name}.`); } }, h('div', { class: 'tth' }), h('b', {}, t.name), h('span', {}, t.pages.length > 1 ? `${t.pages.length} páginas` : t.category)); templateThumb(t).then(c => bt.firstChild.append(c)); return bt; }) : [h('p', { class: 'hint' }, 'Nenhum modelo encontrado.')])); }; q.oninput = draw; draw();
  },
  elements(b) { mountElements(b, { source, uploadFiles }); },
  text(b) {
    const un = 1, br = brandById(S.doc.brand); const add = (p, o) => insert('text', p, { label: 'Inserir texto', ...o });
    const tt = (label, p, st) => source(h('button', { type: 'button', class: 'ttile', style: st }, label), o => add({ ...p, ...(p.color ? { fill: solid(p.color) } : {}), color: undefined, label: undefined }, o));
    b.append(tt('Adicionar título', { text: 'Adicione um título', size: 88 * un, weight: 800, w: 800, name: 'Título' }, { font: '800 25px Heebo' }), tt('Adicionar subtítulo', { text: 'Adicione um subtítulo', size: 48, weight: 600, w: 640, name: 'Subtítulo' }, { font: '600 18px Heebo' }), tt('Adicionar texto corrido', { text: 'Escreva aqui o texto corrido. Ele quebra a linha sozinho conforme a largura da caixa.', size: 32, weight: 400, lh: 1.35, w: 620 }, { font: '400 15px Heebo' }));
    for (const x of br ? [br] : BRANDS) b.append(h('h3', {}, 'Estilos ' + x.name), ...x.styles.map(s => tt(s.label, { ...s, text: s.upper ? 'Seu título aqui' : s.label === 'Destaque' ? 'destaque' : 'Seu texto aqui', w: 700, name: s.label }, { font: `${s.italic ? 'italic ' : ''}${s.weight} ${s.size > 60 ? 26 : 19}px "${s.font}"`, textTransform: s.upper ? 'uppercase' : 'none' })));
    const user = fonts.filter(f => f.user); b.append(h('h3', {}, 'Fontes'), h('button', { type: 'button', class: 'btn wide', onClick: async () => { let n = 0; for (const f of await pickFiles('.ttf,.otf,.woff,.woff2')) try { await importFont(f); n++; } catch (e) { toast(e.message, { error: true }); } if (n) { toast(n > 1 ? `${n} fontes importadas.` : 'Fonte importada.'); show('text'); emit('props'); } } }, icon('import', 16), 'Importar fontes'), h('p', { class: 'hint' }, user.length ? 'Importadas: ' + user.map(f => f.name).join(', ') + '.' : 'TTF, OTF, WOFF ou WOFF2. Confira se a licença permite o uso. Elas ficam guardadas neste navegador.'));
  },
  async uploads(b) {
    const q = h('input', { class: 'inp', type: 'search', placeholder: 'Buscar imagem', 'aria-label': 'Buscar imagem' }), g = h('div', { class: 'ugrid' }); b.append(h('button', { type: 'button', class: 'btn primary wide', onClick: async () => { const f = await pickFiles(IMG_ACCEPT); if (f.length) await uploadFiles(f, null, false); } }, icon('upload', 16), 'Enviar imagens'), q, g);
    const list = (await db.all('assets')).sort((a, c) => c.createdAt - a.createdAt); let max = 60;
    const draw = () => { const l = list.filter(a => norm(a.name).includes(norm(q.value))); g.replaceChildren(...(l.length ? l.slice(0, max).map(a => { const bt = source(h('button', { type: 'button', class: 'utile', title: `${a.name}, ${a.w} × ${a.h}` }), o => insertImage(a, o)); const u = URL.createObjectURL(a.blob), im = h('img', { alt: a.name, loading: 'lazy', draggable: false }); im.onload = im.onerror = () => URL.revokeObjectURL(u); im.src = u; bt.append(im); return h('div', { class: 'uwrap' }, bt, iconBtn('trash', 'Excluir ' + a.name, async () => { if (await confirmBox('Excluir imagem?', `"${a.name}" sai da biblioteca. Projetos que usam essa imagem vão mostrar um aviso no lugar dela.`)) { await db.del('assets', a.id); list.splice(list.indexOf(a), 1); draw(); } })); }) : [h('p', { class: 'hint' }, q.value ? 'Nenhuma imagem com esse nome.' : 'PNG, JPG, WEBP, GIF ou SVG, até 40 MB cada. Você também pode arrastar arquivos para a prancheta ou colar com Ctrl V.')])); if (l.length > max) g.append(h('button', { type: 'button', class: 'btn wide', onClick: () => { max += 60; draw(); } }, 'Mostrar mais')); }; q.oninput = draw; draw();
  },
  brand(b) {
    const sel = h('select', { class: 'inp', 'aria-label': 'Marca do projeto' }, [['', 'Todas as marcas'], ...BRANDS.map(x => [x.id, x.name])].map(([v, l]) => h('option', { value: v }, l))); sel.value = S.doc.brand || ''; sel.onchange = () => { S.doc.brand = sel.value || null; emit('commit'); show('brand'); emit('props'); }; b.append(sel, h('p', { class: 'hint' }, 'Com uma marca escolhida, o seletor de cor e os estilos de texto mostram só o que é dela.'));
    for (const x of BRANDS.filter(x => !S.doc.brand || x.id === S.doc.brand)) b.append(h('h3', {}, x.name), h('p', { class: 'hint' }, x.note), swatches(x.colors, null, c => { const l = selected().filter(o => o.fill); if (!l.length) return toast('Selecione um texto ou uma forma para aplicar a cor.'); l.forEach(o => { if (o.fill.type === 'none' && o.strokeW) o.stroke = solid(c); else o.fill = solid(c); }); touch(); commit('Cor da marca'); emit('props'); }), h('div', { class: 'lgrid' }, x.logos.map(([n, f, dark]) => source(h('button', { type: 'button', class: 'ltile' + (dark ? ' dark' : ''), title: 'Logo ' + n }, h('img', { src: 'assets/brands/' + f, alt: `${x.name}, ${n}`, draggable: false, loading: 'lazy' }), h('span', {}, n)), async o => { const a = await load('brand:' + f); if (!a.img) return toast('Não foi possível carregar o logo.', { error: true }); insertImage({ id: 'brand:' + f, w: a.w, h: a.h, name: `${x.name} ${n.toLowerCase()}` }, { fit: .35, ...o }); }))));
  },
  bg(b) {
    const set = f => { page().bg = f; touch(); commit('Fundo da página'); emit('props'); }; for (const x of BRANDS.filter(x => !S.doc.brand || x.id === S.doc.brand)) b.append(h('h3', {}, x.name), swatches(x.colors, null, c => set(solid(c))));
    const G = [['#132957', '#009FE3'], ['#009FE3', '#E6007E'], ['#E6007E', '#FFED00'], ['#1D1D1B', '#4A4A47'], ['#FFFFFF', '#DCE3EA'], ['#132957', '#E6007E']]; b.append(h('h3', {}, 'Gradientes'), h('div', { class: 'ggrid' }, G.map(([p, q]) => h('button', { type: 'button', class: 'gt', 'aria-label': `Gradiente de ${p} a ${q}`, style: { background: `linear-gradient(135deg,${p},${q})` }, onClick: () => set({ type: 'linear', angle: 45, stops: [{ o: 0, c: p }, { o: 1, c: q }] }) }))), h('p', { class: 'hint' }, 'Para uma foto de fundo, insira a imagem, estique até as bordas e use "Fundo" em Aparência. Sem nada selecionado, o painel da direita ajusta a cor livremente.'));
  },
  layers(b) { const l = h('div', { class: 'lys' }); b.append(l); mountLayers(l); },
};
