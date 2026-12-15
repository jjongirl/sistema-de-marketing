// Utilidades de interface e de dados usadas por todos os módulos.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const uid = (p = 'o') => p + '_' + (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 14) : Math.random().toString(36).slice(2, 16));
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const round = (v, d = 2) => { const k = 10 ** d; return Math.round(v * k) / k; };
export const clone = o => JSON.parse(JSON.stringify(o));
export const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const debounce = (fn, ms) => { let t; const f = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; f.cancel = () => clearTimeout(t); return f; };
export const isTyping = t => !!t && (t.isContentEditable || /^(TEXTAREA|SELECT)$/.test(t.tagName) || (t.tagName === 'INPUT' && !/^(checkbox|radio|range|button)$/.test(t.type)));
export const num = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
export const fmtNum = (v, d = 2) => String(round(v, d)).replace('.', ',');

/** Cria elementos. Texto entra sempre como texto, nunca como HTML. */
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style' && typeof v === 'object') for (const [a, b] of Object.entries(v)) a.startsWith('--') ? e.style.setProperty(a, b) : (e.style[a] = b);
    else if (k === 'dataset') Object.assign(e.dataset, v);
    else if (k.startsWith('on')) e.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k in e && !['list', 'form', 'type', 'width', 'height'].includes(k)) e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}

// Ícones próprios, em grade de 24 com traço único.
const I = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', files: 'M7 3h7l5 5v13H7zM14 3v5h5M4 7v14', star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.500 9.700l5.900-.8z', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  folder: 'M3 6h6l2 2h10v11H3z', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5', more: 'M4.500 12h1M11.500 12h1M18.500 12h1', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', list: 'M4 6h16M4 12h16M4 18h16',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5', back: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', down: 'M6 9l6 6 6-6', undo: 'M8 5L4 9l4 4M4 9h10a6 6 0 010 12h-3', redo: 'M16 5l4 4-4 4M20 9H10a6 6 0 000 12h3', clock: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 8v4.500l3 2',
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', play: 'M7 5l12 7-12 7z', export: 'M12 15V4M8 8l4-4 4 4M5 14v6h14v-6', import: 'M12 4v11M8 11l4 4 4-4M5 14v6h14v-6', close: 'M6 6l12 12M18 6L6 18', check: 'M5 12.500l4.500 4.500L19 7.500',
  cursor: 'M6 3.500l12 9-5.500 1L15 20l-2.500 1-2.600-6.300L6 18z', hand: 'M8 12V6.500a1.500 1.500 0 013 0V11V5a1.500 1.500 0 013 0v6V6.500a1.500 1.500 0 013 0V15c0 4-2.500 6-5.500 6S7 19.500 5.500 16.500L4 13.500a1.500 1.500 0 012.600-1.400L8 14', text: 'M5 7V5h14v2M12 5v14M9 19h6', rect: 'M4 6h16v12H4z', ellipse: 'M12 5a8 7 0 100 14 8 7 0 000-14z', line: 'M5 19L19 5', arrow: 'M5 19L19 5M10 5h9v9', pencil: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4',
  templates: 'M4 4h16v6H4zM4 13h7v7H4zM14 13h6v7h-6z', shapes: 'M4 13h7v7H4zM17.500 13a3.500 3.500 0 100 7 3.500 3.500 0 000-7zM12 3l4.500 7h-9z', upload: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 4M15.500 9h.01', brand: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM16.500 13v7M13 16.500h7', back2: 'M4 4h16v16H4zM4 14L14 4M4 20L20 4M10 20L20 10', layers: 'M12 4l9 5-9 5-9-5zM3 14l9 5 9-5',
  eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5z', eyeoff: 'M4 4l16 16M9.500 6A9 9 0 0112 5.500c6 0 9.500 6.500 9.500 6.500a16 16 0 01-3 3.800M6 8a16 16 0 00-3.500 4S6 18.500 12 18.500c1.200 0 2.300-.2 3.300-.6', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 017 0v3', unlock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 016.700-1.500', copy: 'M8 8h12v12H8zM4 16V4h12', group: 'M4 4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 8V4M9 9h6v6H9z',
  al: 'M4 3v18M8 6h12v4H8zM8 14h7v4H8z', ac: 'M12 3v18M5 6h14v4H5zM8 14h8v4H8z', ar: 'M20 3v18M4 6h12v4H4zM9 14h7v4H9z', at: 'M3 4h18M6 8h4v12H6zM14 8h4v7h-4z', am: 'M3 12h18M6 5h4v14H6zM14 8h4v8h-4z', ab: 'M3 20h18M6 4h4v12H6zM14 9h4v7h-4z', dh: 'M4 3v18M20 3v18M9.500 7h5v10h-5z', dv: 'M3 4h18M3 20h18M7 9.500h10v5H7z',
  tl: 'M4 6h16M4 10h10M4 14h16M4 18h10', tc: 'M4 6h16M7 10h10M4 14h16M7 18h10', tr: 'M4 6h16M10 10h10M4 14h16M10 18h10', bold: 'M7 5h6a3.500 3.500 0 010 7H7zM7 12h7a3.500 3.500 0 010 7H7z', italic: 'M10 5h7M7 19h7M14 5l-4 14', under: 'M7 4v7a5 5 0 0010 0V4M5 20h14', strike: 'M4 12h16M16.500 7.500C16 5.500 14 5 12 5c-3 0-4.500 1.500-4.500 3.300M7.500 16c.5 2.200 2.300 3 4.500 3 3 0 4.700-1.500 4.700-3.500', upper: 'M3 18L7.500 6 12 18M4.500 14h6M15 18v-6a3 3 0 016 0v6M15 15h6', bullets: 'M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01', numbers: 'M10 6h10M10 12h10M10 18h10M4 4.500l1.500-.5v4.500M4 15.500c1-1.500 3-.5 2 1L4 19h2.500',
  fliph: 'M12 3v18M9 7L3 17h6zM15 7l6 10h-6z', flipv: 'M3 12h18M7 9l10-6v6zM7 15l10 6v-6z', up: 'M12 19V5M6 11l6-6 6 6', dn: 'M12 5v14M6 13l6 6 6-6', crop: 'M7 2v15h15M2 7h15v15', swap: 'M4 8h14l-3-3M20 16H6l3 3', drop: 'M14 5l5 5M16 3a2.800 2.800 0 014.500 3.500L17 10l-3.500-3.500zM14.500 8L6 16.500 4 20l3.500-2L16 9.500', sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5 5l1.500 1.500M17.500 17.500L19 19M19 5l-1.500 1.500M6.500 17.500L5 19', info: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 11v5M12 8h.01', menu: 'M4 7h16M4 12h16M4 17h16', keyboard: 'M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M8 14h8', sliders: 'M6 4v16M12 4v16M18 4v16M4 9h4M10 15h4M16 8h4',
};
export function icon(name, size = 18) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', I[name] || I.info); s.append(p); return s;
}
export const iconBtn = (name, label, onClick, cls = '') => h('button', { class: 'ib ' + cls, type: 'button', title: label, 'aria-label': label, onClick }, icon(name));

/* ---------- Avisos ---------- */
export function toast(msg, { error = false, action = null } = {}) {
  let box = $('#toasts'); if (!box) document.body.append(box = h('div', { id: 'toasts', role: 'status', 'aria-live': 'polite' }));
  const t = h('div', { class: 'toast' + (error ? ' err' : '') }, h('span', {}, msg), action && h('button', { type: 'button', onClick: () => { t.remove(); action.run(); } }, action.label));
  box.append(t); setTimeout(() => t.remove(), error || action ? 7000 : 3200);
}

/* ---------- Janelas ---------- */
export function modal({ title, body, actions = [], wide = false, onClose }) {
  const prev = document.activeElement;
  const close = () => { if (!bg.isConnected) return; bg.remove(); document.removeEventListener('keydown', key, true); prev?.focus?.(); onClose?.(); };
  const key = e => {
    if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); }
    if (e.key === 'Tab') { const f = $$('button,input,select,textarea,a[href]', box).filter(x => !x.disabled && x.offsetParent); if (!f.length) return; const a = document.activeElement; if (e.shiftKey && (a === f[0] || !box.contains(a))) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && (a === f.at(-1) || !box.contains(a))) { e.preventDefault(); f[0].focus(); } }
  };
  const box = h('div', { class: 'modal' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('header', {}, h('h2', {}, title), iconBtn('close', 'Fechar', () => close())),
    h('div', { class: 'mbody' }, body),
    actions.length ? h('footer', {}, actions.map(a => h('button', { type: 'button', class: 'btn ' + (a.kind || ''), onClick: async () => { if (await a.run?.() !== false) close(); } }, a.label))) : null);
  const bg = h('div', { class: 'modal-bg', onPointerdown: e => { if (e.target === bg) close(); } }, box);
  document.body.append(bg); document.addEventListener('keydown', key, true);
  (box.querySelector('[autofocus],.mbody input:not([type=checkbox]),.mbody select') || box.querySelector('footer .primary,footer button,header button'))?.focus();
  return { close, box };
}
export const confirmBox = (title, text, label = 'Excluir', danger = true) => new Promise(res => {
  let ok = false; modal({ title, body: h('p', {}, text), actions: [{ label: 'Cancelar' }, { label, kind: danger ? 'danger' : 'primary', run: () => { ok = true; } }], onClose: () => res(ok) });
});
export const promptBox = (title, value = '', label = 'Nome') => new Promise(res => {
  let out = null; const inp = h('input', { class: 'inp', value, maxLength: 120, autofocus: true });
  const m = modal({ title, body: h('label', { class: 'field' }, h('span', {}, label), inp), actions: [{ label: 'Cancelar' }, { label: 'Salvar', kind: 'primary', run: () => { if (!inp.value.trim()) { inp.focus(); return false; } out = inp.value.trim(); } }], onClose: () => res(out) });
  inp.select(); inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (inp.value.trim()) { out = inp.value.trim(); m.close(); } } });
});

/* ---------- Menus ---------- */
let openMenu = null;
export function closeMenu() { openMenu?.(); openMenu = null; }
export function menu(at, items) {
  closeMenu();
  const el = h('div', { class: 'menu', role: 'menu' }, items.filter(Boolean).map(i => i === '-' ? h('hr') : i.head ? h('div', { class: 'mh' }, i.head) :
    h('button', { type: 'button', role: 'menuitem', class: i.danger ? 'danger' : '', disabled: !!i.disabled, onClick: () => { closeMenu(); i.run(); } }, i.icon ? icon(i.icon, 16) : null, h('span', {}, i.label), i.key ? h('kbd', {}, i.key) : i.on ? icon('check', 15) : null)));
  document.body.append(el);
  const r = at.getBoundingClientRect ? at.getBoundingClientRect() : { left: at.x, right: at.x, bottom: at.y, top: at.y };
  const w = el.offsetWidth, ht = el.offsetHeight;
  el.style.left = clamp(r.left + w > innerWidth - 8 ? r.right - w : r.left, 8, Math.max(8, innerWidth - w - 8)) + 'px';
  el.style.top = (r.bottom + 4 + ht > innerHeight - 8 ? Math.max(8, r.top - ht - 4) : r.bottom + 4) + 'px';
  const out = e => { if (!el.contains(e.target)) closeMenu(); };
  const key = e => { const b = $$('button:not(:disabled)', el), i = b.indexOf(document.activeElement); if (e.key === 'Escape') { e.stopPropagation(); closeMenu(); at.focus?.(); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); b[(i + (e.key === 'ArrowDown' ? 1 : -1) + b.length) % b.length]?.focus(); } };
  setTimeout(() => document.addEventListener('pointerdown', out, true)); document.addEventListener('keydown', key, true);
  openMenu = () => { el.remove(); document.removeEventListener('pointerdown', out, true); document.removeEventListener('keydown', key, true); };
  el.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
}

export const fmtDate = ts => { const d = new Date(ts), n = new Date(), day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), k = Math.round((day(n) - day(d)) / 864e5), t = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); return k === 0 ? `hoje, ${t}` : k === 1 ? `ontem, ${t}` : d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: d.getFullYear() === n.getFullYear() ? undefined : 'numeric' }); };
export const fileName = s => String(s || 'projeto').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) || 'projeto';
export function pickFiles(accept, multiple = true) { return new Promise(res => { const i = h('input', { type: 'file', accept, multiple, style: { display: 'none' } }); i.addEventListener('change', () => { res([...i.files]); i.remove(); }); i.addEventListener('cancel', () => { res([]); i.remove(); }); document.body.append(i); i.click(); }); }

/** Salva um arquivo: dentro do Claude usa a permissão da página; fora dele, o download normal do navegador. */
export async function saveFile(blob, name) {
  if (window.claude?.use) {
    const d = await window.claude.use('downloads');
    if (!d) { toast('Esta visualização não permite baixar arquivos. Abra a página no navegador.', { error: true }); return false; }
    try { await d.save({ filename: name, data: blob }); return true; }
    catch (e) { if (e?.code !== 'declined') toast('Não foi possível salvar o arquivo: ' + (e?.message || e?.code || 'erro'), { error: true }); return false; }
  }
  const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); return true;
}
