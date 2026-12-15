// Monta o editor e liga os módulos: prancheta, painéis, páginas, atalhos e salvamento.
import { h, icon, iconBtn, toast, menu, debounce, isTyping, confirmBox, clamp, $$ } from '../utils/helpers.js';
import { S, on, emit, clearSubs, select, setScope, setPage, scopeInfo, scopeList, page, resetHistory, undo, redo, jump, H, touch, commit, selected } from './store.js';
import * as stage from './stage.js';
import * as A from './actions.js';
import { mountProps } from './properties.js';
import { mountPanel, show, TABS, dropAt, uploadFiles } from './panels.js';
import { objMenu } from './layers.js';
import { exportDialog, versionsDialog, shortcutsDialog, preview, resizeDialog } from './dialogs.js';
import { prepare } from './export.js';
import { thumb } from './render.js';
import { fitText } from './text.js';
import { walk } from './objects.js';
import { closePop } from './controls.js';
import { getProject, saveVersion } from '../projects.js';
import { createAutosave } from '../autosave.js';
import { onAssetReady, releaseAll } from '../assets.js';
import { saveAsTemplate } from '../modules/templates.js';
import { promptBox } from '../utils/helpers.js';
import { go } from '../router.js';
import { prefs, setPref, applyTheme } from '../state.js';
import { isMemory } from '../database.js';
let off = [];
const listen = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); off.push(() => t.removeEventListener(ev, fn, o)); };
const STATE = { pending: ['Alterações pendentes', 'p'], saving: ['Salvando…', 'p'], saved: ['Salvo', 'ok'], error: ['Erro ao salvar, tentando de novo', 'er'], full: ['Sem espaço no navegador', 'er'] };
export async function openEditor(root, id) {
  const doc = await getProject(id); if (!doc) { toast('Esse projeto não foi encontrado neste navegador.', { error: true }); return go('inicio'); }
  clearSubs(); Object.assign(S, { doc, pageId: doc.pages[0].id, sel: new Set(), scope: null, tool: 'select', editing: null, crop: null, view: { z: 1, x: 0, y: 0 } });
  const name = h('input', { class: 'dname', value: doc.name, 'aria-label': 'Nome do projeto', maxLength: 120 }), state = h('span', { class: 'sstate ok', role: 'status' }, h('i'), h('span', {}, 'Salvo')), bU = iconBtn('undo', 'Desfazer (Ctrl Z)', undo), bR = iconBtn('redo', 'Refazer (Ctrl Shift Z)', redo), zoomB = h('button', { type: 'button', class: 'zoomb', title: 'Zoom' }), el = h('div', { class: 'stage', tabIndex: 0, 'aria-label': 'Prancheta' }), panel = h('aside', { class: 'left', 'aria-label': 'Biblioteca' }), right = h('aside', { class: 'right', 'aria-label': 'Propriedades' }), strip = h('div', { class: 'strip' }), tools = h('div', { class: 'stagebar', role: 'toolbar', 'aria-label': 'Ferramentas' });
  const setState = s => { const [t, c] = !navigator.onLine && s === 'saved' ? ['Salvo, sem internet', 'ok'] : isMemory() ? ['Só nesta aba, exporte para guardar', 'er'] : STATE[s]; state.className = 'sstate ' + c; state.lastChild.textContent = t; state.dataset.s = s; };
  const save = createAutosave({ getDoc: () => S.doc, beforeSave: d => { try { d.thumb = thumb(d, d.pages[0], 360, 'url'); } catch { /* mantém a miniatura anterior */ } }, onState: setState });
  off.push(() => { stage.endText(); if (S.crop) { S.crop = null; commit('Recortar imagem'); } save.stop(); stage.unmount(); clearSubs(); closePop(); releaseAll(); S.doc = null; });
  const rail = h('nav', { class: 'rail', 'aria-label': 'Painéis' }, TABS.map(([k, l, i]) => h('button', { type: 'button', dataset: { tab: k }, onClick: () => { const open = shell.classList.contains('lopen'); if (innerWidth < 900 && open && prefs.panel === k) return shell.classList.remove('lopen'); shell.classList.add('lopen'); shell.classList.remove('lclosed', 'ropen'); show(k); } }, icon(i, 20), h('span', {}, l))));
  const shell = h('div', { class: 'editor' },
    h('header', { class: 'etop' }, h('div', { class: 'tl' }, h('button', { type: 'button', class: 'ib', title: 'Voltar ao início', 'aria-label': 'Voltar ao início', onClick: () => go('inicio') }, icon('back')), name, state), h('div', { class: 'tc' }, bU, bR, iconBtn('clock', 'Histórico', e => histMenu(e.currentTarget))), h('div', { class: 'tr' }, iconBtn('sliders', 'Propriedades', () => { shell.classList.toggle('ropen'); shell.classList.remove('lopen'); }, 'monly'), zoomB, iconBtn('full', 'Esconder ou mostrar o menu do sistema', e => { e.currentTarget.classList.toggle('on', window.SISTEMA.telaCheia()); setTimeout(() => stage.fit(), 120); }), iconBtn('play', 'Visualizar em tela cheia', () => preview()), iconBtn('more', 'Mais opções', e => moreMenu(e.currentTarget)), h('button', { type: 'button', class: 'btn primary', onClick: () => { stage.endText(); exportDialog(); } }, icon('export', 16), h('span', {}, 'Exportar')))),
    rail, panel, h('main', { class: 'mid' }, el, strip), right); root.replaceChildren(shell);
  document.title = doc.name + ', Creative Studio'; await prepare(doc, doc.pages); if (S.doc !== doc) return; doc.pages.forEach(p => walk(p.children, o => { if (o.type === 'text') fitText(o); }));
  let dragP = null; const thumbs = debounce(() => { if (!S.doc) return; for (const c of $$('.pg', strip)) { const p = S.doc.pages.find(x => x.id === c.dataset.id); if (p && (p.id === S.pageId || !c._ok)) { c._ok = true; c.querySelector('.pt').replaceChildren(thumb(S.doc, p, 130)); } } }, 160); off.push(() => thumbs.cancel());
  pages(); stage.mount(el); el.append(tools); resetHistory(); drawTools(); mountPanel(panel); mountProps(right); stage.fit(); hist(); zoom();
  if (new Date() - (await lastVersion()) > 6e5) saveVersion(S.doc, 'Ao abrir', true).catch(() => {});

  on('view', () => { zoom(); stage.placeText(); }); on('change', stage.placeText); on('history', hist); on('commit', () => { save.touch(); thumbs(); }); on('page', pages); on('edittext', id => stage.editText(id)); on('tool', setTool); off.push(onAssetReady(() => { stage.invalidate(); thumbs(); }));
  name.addEventListener('change', () => { S.doc.name = name.value.trim() || 'Sem título'; name.value = S.doc.name; document.title = S.doc.name + ', Creative Studio'; commit('Renomear projeto'); }); name.addEventListener('keydown', e => { if (e.key === 'Enter') name.blur(); });
  on('history', () => { if (document.activeElement !== name) name.value = S.doc.name; });
  listen(window, 'online', () => setState(state.dataset.s || 'saved')); listen(window, 'offline', () => setState(state.dataset.s || 'saved'));
  listen(window, 'cs-theme', () => stage.invalidate());
  const vt = setInterval(() => { if (S.doc && H.i > 0) saveVersion(S.doc, 'Automática', true).catch(() => {}); }, 6e5); off.push(() => clearInterval(vt));
  async function lastVersion() { const { versionsOf } = await import('../database.js'); return (await versionsOf(doc.id))[0]?.at || 0; }

  /* Barra superior */
  function hist() { bU.disabled = H.i <= 0; bR.disabled = H.i >= H.list.length - 1; }
  function histMenu(at) { const l = H.list.map((x, i) => ({ label: x.label, icon: i === H.i ? 'check' : i > H.i ? 'redo' : 'clock', run: () => jump(i) })).slice(-30).reverse(); menu(at, [{ icon: 'copy', label: 'Versões salvas', run: () => versionsDialog(save.flush) }, '-', { head: 'Desta sessão' }, ...l]); }
  function moreMenu(at) { menu(at, [{ icon: 'copy', label: 'Versões salvas', run: () => versionsDialog(save.flush) }, { icon: 'swap', label: 'Alterar tamanho', run: resizeDialog }, { icon: 'templates', label: 'Salvar como modelo', run: async () => { const n = await promptBox('Salvar como modelo', S.doc.name, 'Nome do modelo'); if (n) { await saveAsTemplate(S.doc, n); toast('Modelo salvo.'); if (prefs.panel === 'templates') show('templates'); } } }, { icon: 'export', label: 'Salvar agora', key: 'Ctrl S', run: () => { save.touch(); save.flush(); } }, '-', { head: 'Tema' }, ...[['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']].map(([v, l]) => ({ label: l, on: prefs.theme === v, run: () => { setPref('theme', v); applyTheme(); } })), '-', { icon: 'keyboard', label: 'Atalhos de teclado', key: '?', run: shortcutsDialog }]); }
  function zoom() { zoomB.textContent = Math.round(S.view.z * 100) + '%'; }
  zoomB.onclick = () => menu(zoomB, [{ label: 'Ver a página inteira', key: 'Ctrl 0', run: () => stage.fit() }, { label: 'Aproximar a seleção', disabled: !S.sel.size || !!S.scope, run: () => stage.fit(boxOf()) }, '-', ...[25, 50, 100, 200, 400].map(v => ({ label: v + '%', run: () => stage.zoomTo(v / 100) }))]);
  const boxOf = () => { const l = selected().map(o => ({ x: o.x, y: o.y, X: o.x + o.w, Y: o.y + o.h })); const x = Math.min(...l.map(b => b.x)), y = Math.min(...l.map(b => b.y)); return { x, y, w: Math.max(...l.map(b => b.X)) - x, h: Math.max(1, Math.max(...l.map(b => b.Y)) - y) }; };

  /* Ferramentas da prancheta */
  function drawTools() { tools.replaceChildren(...[['select', 'cursor', 'Selecionar (V)'], ['hand', 'hand', 'Mover a vista (H)'], ['text', 'text', 'Texto (T)'], ['rect', 'rect', 'Retângulo (R)'], ['ellipse', 'ellipse', 'Elipse (O)'], ['line', 'line', 'Linha (L)'], ['arrow', 'arrow', 'Seta (A)'], ['pencil', 'pencil', 'Lápis (P)']].map(([t, i, l]) => { const b = iconBtn(i, l, () => setTool(t), S.tool === t ? 'on' : ''); b.setAttribute('aria-pressed', S.tool === t); return b; })); }
  function setTool(t) { stage.endText(); S.tool = t; drawTools(); stage.cursor(); stage.invalidate(2); if (t === 'pencil') toast('Desenhe na prancheta. V volta para a seleção.'); }

  /* Páginas */
  function pages() {
    const old = new Map($$('.pg', strip).map(c => [c.dataset.id, c]));
    strip.replaceChildren(...S.doc.pages.map((p, i) => { const pt = old.get(p.id)?.querySelector('.pt') || h('div', { class: 'pt' }); const c = h('div', { class: 'pg' + (p.id === S.pageId ? ' on' : ''), dataset: { id: p.id }, draggable: true, tabIndex: 0, role: 'button', 'aria-label': `Página ${i + 1}`, 'aria-current': p.id === S.pageId ? 'page' : null, onClick: () => { stage.endText(); if (p.id !== S.pageId) setPage(p.id); }, onKeydown: e => { if (e.target !== e.currentTarget) return; if (e.key === 'Enter') setPage(p.id); if (e.key === 'Delete') { e.stopPropagation(); A.delPage(p.id); } }, onContextmenu: e => { e.preventDefault(); pgMenu(p, i, { x: e.clientX, y: e.clientY }); },
      onDragstart: e => { dragP = p.id; e.dataTransfer.setData('text/plain', ''); e.dataTransfer.effectAllowed = 'move'; }, onDragend: () => { dragP = null; $$('.pg', strip).forEach(x => x.classList.remove('ov')); }, onDragover: e => { if (dragP && dragP !== p.id) { e.preventDefault(); $$('.pg', strip).forEach(x => x.classList.remove('ov')); c.classList.add('ov'); } }, onDrop: e => { if (dragP) { e.preventDefault(); A.movePage(dragP, i); } } }, pt, h('span', {}, String(i + 1)), iconBtn('more', `Opções da página ${i + 1}`, e => { e.stopPropagation(); pgMenu(p, i, e.currentTarget); })); c._ok = !!old.get(p.id) && p.id !== S.pageId; return c; }), h('button', { type: 'button', class: 'addpg', title: 'Adicionar página', 'aria-label': 'Adicionar página', onClick: () => A.addPage() }, icon('plus'))); thumbs(); strip.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  const pgMenu = (p, i, at) => menu(at, [{ icon: 'plus', label: 'Adicionar depois', run: () => A.addPage(i + 1) }, { icon: 'copy', label: 'Duplicar', run: () => A.dupPage(p.id) }, { icon: 'back', label: 'Mover para antes', disabled: !i, run: () => A.movePage(p.id, i - 1) }, { icon: 'right', label: 'Mover para depois', disabled: i === S.doc.pages.length - 1, run: () => A.movePage(p.id, i + 1) }, '-', { icon: 'trash', label: 'Excluir página', danger: true, disabled: S.doc.pages.length < 2, run: () => A.delPage(p.id) }]);

  /* Arrastar, soltar, copiar e colar */
  el.addEventListener('dragover', e => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }); el.addEventListener('drop', e => { e.preventDefault(); const f = [...(e.dataTransfer.files || [])]; if (f.length) uploadFiles(f, stage.toPage(e.clientX, e.clientY)); else dropAt(e); });
  listen(window, 'dragover', e => e.preventDefault()); listen(window, 'drop', e => e.preventDefault());
  el.addEventListener('contextmenu', e => { e.preventDefault(); if (S.sel.size) menu({ x: e.clientX, y: e.clientY }, objMenu()); });
  const busy = () => document.querySelector('.modal-bg,.preview') || isTyping(document.activeElement);
  listen(document, 'copy', e => { if (busy() || getSelection()?.toString()) return; const d = A.copy(); if (d) { e.clipboardData.setData('text/plain', d); e.preventDefault(); } });
  listen(document, 'cut', e => { if (busy()) return; const d = A.copy(); if (d) { e.clipboardData.setData('text/plain', d); e.preventDefault(); A.remove(); } });
  listen(document, 'paste', e => { if (busy()) return; const c = e.clipboardData, f = [...c.files].filter(x => x.type.startsWith('image/')); e.preventDefault(); if (f.length) return uploadFiles(f); const t = c.getData('text/plain'); if (t.startsWith('{"creativeStudio"')) return A.paste(t); if (t.trim()) A.insert('text', { text: t.trim().slice(0, 20000), size: 40, weight: 400, lh: 1.3, w: 700 }, { label: 'Colar texto' }); else A.paste(); });

  /* Atalhos */
  let nudged = null; listen(document, 'keydown', e => {
    if (busy()) return; const k = e.key.toLowerCase(), m = e.ctrlKey || e.metaKey, did = () => e.preventDefault();
    if (k === ' ' && !document.activeElement?.closest('button,a,[role=button]')) { did(); if (!e.repeat) stage.setSpace(true); return; }
    if (m) { const f = { z: () => e.shiftKey ? redo() : undo(), y: redo, d: () => A.duplicate(), g: () => e.shiftKey ? A.ungroup() : A.group(), a: () => select(scopeList().filter(o => !o.locked && !o.hidden).map(o => o.id)), s: () => { save.touch(); save.flush(); }, e: () => exportDialog(), ']': () => A.order(e.shiftKey ? 'front' : 'up'), '[': () => A.order(e.shiftKey ? 'back' : 'down'), '0': () => stage.fit(), '1': () => stage.zoomTo(1), '+': () => stage.zoomTo(S.view.z * 1.25), '=': () => stage.zoomTo(S.view.z * 1.25), '-': () => stage.zoomTo(S.view.z / 1.25) }[k]; if (f) { did(); f(); } return; }
    if (k === 'delete' || k === 'backspace') { if (S.sel.size) { did(); A.remove(); } return; }
    if (k === 'escape') { if (stage.cancelDrag()) return; if (S.crop) { S.crop = null; commit('Recortar imagem'); emit('select'); } else if (S.tool !== 'select') setTool('select'); else if (S.scope) { const id = S.scope; setScope(scopeInfo().path.at(-1)?.id || null); select(id); } else select([]); return; }
    if (k === 'enter' && S.sel.size === 1 && !document.activeElement?.closest('button,[role=button]')) { const o = selected()[0]; if (o?.type === 'text') { did(); stage.editText(o.id); } else if (o?.type === 'group') setScope(o.id); else if (o?.type === 'image' && o.assetId) stage.startCrop(o.id); return; }
    if (k.startsWith('arrow') && S.sel.size) { did(); const n = e.shiftKey ? 10 : 1; A.nudge(k === 'arrowleft' ? -n : k === 'arrowright' ? n : 0, k === 'arrowup' ? -n : k === 'arrowdown' ? n : 0); nudged = true; return; }
    if (k === 'pagedown' || k === 'pageup') { did(); const i = S.doc.pages.findIndex(p => p.id === S.pageId); setPage(S.doc.pages[clamp(i + (k === 'pagedown' ? 1 : -1), 0, S.doc.pages.length - 1)].id); return; }
    if (k === '?') return shortcutsDialog(); if (e.altKey || e.repeat) return; const t = { v: 'select', h: 'hand', t: 'text', r: 'rect', o: 'ellipse', l: 'line', a: 'arrow', p: 'pencil' }[k]; if (t) setTool(t);
  });
  listen(document, 'keyup', e => { if (e.key === ' ') stage.setSpace(false); if (nudged && e.key.startsWith('Arrow')) { nudged = null; commit('Mover'); emit('props'); } }); listen(window, 'blur', () => stage.setSpace(false));
}
export function closeEditor() { const l = off; off = []; l.reverse().forEach(f => f()); }
export { confirmBox, touch, page };
