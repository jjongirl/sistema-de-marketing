// Lista de camadas: a ordem de cima para baixo é a mesma da frente para o fundo.
import { h, icon, iconBtn, menu, $$ } from '../utils/helpers.js';
import { S, on, page, find, reveal, commit, emit } from './store.js';
import { KINDS, objLabel } from './objects.js';
import * as A from './actions.js';
const closed = new Set(); let root, dragId = null, q = 0;
export function mountLayers(el) { root = el; draw(); }
on.layers = () => { on('select change page', () => { if (root?.isConnected && !q) q = requestAnimationFrame(() => { q = 0; if (root?.isConnected && !root.querySelector('input')) draw(); }); }); };
function rename(o, line) { const i = h('input', { class: 'inp', value: objLabel(o), 'aria-label': 'Nome da camada' }); line.querySelector('.ln').replaceWith(i); i.focus(); i.select(); let ok = true; const end = () => { if (!ok) return; ok = false; const v = i.value.trim(); i.remove(); if (v && v !== objLabel(o)) { o.name = v; commit('Renomear camada'); } draw(); }; i.addEventListener('blur', end); i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') end(); if (e.key === 'Escape') { ok = false; i.remove(); draw(); } }); }
function draw() {
  const rows = [], go = (l, d) => { for (let i = l.length - 1; i >= 0; i--) { const o = l[i]; rows.push(line(o, l, i, d)); if (o.children && !closed.has(o.id)) go(o.children, d + 1); } }; go(page().children, 0);
  root.replaceChildren(...(rows.length ? rows : [h('p', { class: 'hint' }, 'Tudo o que você inserir na página aparece aqui, um item por camada.')]));
}
function line(o, list, i, depth) {
  const act = (p, a, b, i1, i2) => iconBtn(o[p] ? i1 : i2, o[p] ? a : b, e => { e.stopPropagation(); o[p] = !o[p]; commit(o[p] ? b : a); emit('select'); }, o[p] ? 'keep' : '');
  const el = h('div', { class: 'ly' + (S.sel.has(o.id) ? ' on' : '') + (o.hidden ? ' off' : ''), tabIndex: 0, role: 'button', draggable: true, dataset: { id: o.id }, style: { paddingLeft: 8 + depth * 16 + 'px' }, 'aria-pressed': S.sel.has(o.id),
    onClick: e => { reveal(o.id, e.shiftKey || e.ctrlKey || e.metaKey); }, onDblclick: () => rename(o, $$('.ly', root).find(x => x.dataset.id === o.id)),
    onKeydown: e => { if (e.target !== e.currentTarget) return; if (e.key === 'Enter') reveal(o.id); if (e.key === 'F2') rename(o, e.currentTarget); },
    onContextmenu: e => { e.preventDefault(); if (!S.sel.has(o.id)) reveal(o.id); menu({ x: e.clientX, y: e.clientY }, objMenu(() => rename(o, $$('.ly', root).find(x => x.dataset.id === o.id)))); },
    onDragstart: e => { dragId = o.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); }, onDragend: () => { dragId = null; $$('.ly', root).forEach(x => x.classList.remove('db', 'da')); },
    onDragover: e => { if (!dragId || !list.some(x => x.id === dragId)) return; e.preventDefault(); const r = el.getBoundingClientRect(), b = e.clientY > r.top + r.height / 2; $$('.ly', root).forEach(x => x.classList.remove('db', 'da')); el.classList.add(b ? 'da' : 'db'); },
    onDrop: e => { const f = dragId && list.find(x => x.id === dragId); if (!f || f === o) return; e.preventDefault(); const r = el.getBoundingClientRect(), below = e.clientY > r.top + r.height / 2; list.splice(list.indexOf(f), 1); list.splice(list.indexOf(o) + (below ? 0 : 1), 0, f); commit('Reordenar camadas'); } },
    o.children ? h('button', { type: 'button', class: 'tw', 'aria-label': closed.has(o.id) ? 'Abrir grupo' : 'Fechar grupo', onClick: e => { e.stopPropagation(); closed.has(o.id) ? closed.delete(o.id) : closed.add(o.id); draw(); } }, icon(closed.has(o.id) ? 'right' : 'down', 13)) : null,
    icon(KINDS[o.type].icon, 15), h('span', { class: 'ln' }, objLabel(o)), act('locked', 'Desbloquear', 'Bloquear', 'lock', 'unlock'), act('hidden', 'Exibir', 'Ocultar', 'eyeoff', 'eye'));
  return el;
}
export function objMenu(ren) { const l = [...S.sel].map(i => find(i)?.o).filter(Boolean), g = l.some(o => o.type === 'group'), lock = l.length && l.every(o => o.locked), hid = l.length && l.every(o => o.hidden); return [ren && { icon: 'pencil', label: 'Renomear', key: 'F2', run: ren }, { icon: 'copy', label: 'Duplicar', key: 'Ctrl D', run: () => A.duplicate() }, '-', { icon: 'up', label: 'Trazer para frente', key: 'Ctrl ]', run: () => A.order('up') }, { icon: 'dn', label: 'Enviar para trás', key: 'Ctrl [', run: () => A.order('down') }, '-', l.length > 1 && { icon: 'group', label: 'Agrupar', key: 'Ctrl G', run: A.group }, g && { icon: 'group', label: 'Desagrupar', key: 'Ctrl Shift G', run: A.ungroup }, { icon: lock ? 'unlock' : 'lock', label: lock ? 'Desbloquear' : 'Bloquear', run: () => A.toggle('locked') }, { icon: hid ? 'eye' : 'eyeoff', label: hid ? 'Exibir' : 'Ocultar', run: () => A.toggle('hidden') }, '-', { icon: 'trash', label: 'Excluir', key: 'Del', danger: true, run: A.remove }].filter(Boolean); }
