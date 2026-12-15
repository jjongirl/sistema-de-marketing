// Modelos: arquivos JSON do projeto mais os que a pessoa salva no navegador.
import * as db from '../database.js';
import { uid, clone } from '../utils/helpers.js';
import { build, renew, scaleObj, walk } from '../editor/objects.js';
import { S, commit, setPage } from '../editor/store.js';
import { buildProject, saveProject } from '../projects.js';
import { prepare } from '../editor/export.js';
import { thumb } from '../editor/render.js';
import { fitText } from '../editor/text.js';
const FILES = ['click-carrossel', 'click-foto-pilula', 'click-cartao', 'impresul-comparativo', 'impresul-split', 'click-story'];
let cache = null;
async function builtin() { return cache ||= Promise.all(FILES.map(async f => { const r = await fetch(`templates/${f}.json`); if (!r.ok) return null; const t = await r.json(); return { ...t, id: f, builtin: true }; })).then(l => l.filter(Boolean)).catch(() => { cache = null; return []; }); }
export async function allTemplates() { const b = await builtin(), u = await db.all('templates'); return [...u.sort((a, c) => c.createdAt - a.createdAt), ...b]; }
async function ready(t) { const pages = t.pages.map(p => ({ id: uid('p'), bg: clone(p.bg), children: t.builtin ? p.children.map(build) : p.children.map(renew) })); await prepare(t, pages); pages.forEach(p => walk(p.children, o => { if (o.type === 'text') fitText(o); })); return pages; }
const thumbs = new Map();
export const dims = t => { const p = buildProject({ ...t, pages: [] }); return t.builtin ? p : { ...t }; };
export async function templateThumb(t) { if (!thumbs.has(t.id)) thumbs.set(t.id, (async () => { const d = dims(t), pg = await ready(t); return thumb(d, pg[0], 320, 'url'); })()); const i = new Image(); i.alt = ''; i.src = await thumbs.get(t.id); return i; }
export async function applyTemplate(t) {
  const d = S.doc, src = dims(t), pages = await ready(t), s = Math.min(d.w / src.w, d.h / src.h); if (src.w !== d.w || src.h !== d.h) for (const p of pages) for (const o of p.children) { scaleObj(o, s); o.x += (d.w - src.w * s) / 2; o.y += (d.h - src.h * s) / 2; }
  const empty = d.pages.length === 1 && !d.pages[0].children.length, at = empty ? 0 : d.pages.findIndex(p => p.id === S.pageId) + 1; d.pages.splice(at, empty ? 1 : 0, ...pages); setPage(pages[0].id); commit('Aplicar modelo');
}
export async function projectFromTemplate(t, folderId = null) { const d = dims(t), pages = await ready(t), p = { ...buildProject({ name: t.name, type: t.type || 'Personalizado', w: 1, h: 1, folderId, brand: t.brand || null, pages }), w: d.w, h: d.h, unit: d.unit, dpi: d.dpi, bleed: d.bleed, margin: d.margin }; p.thumb = thumb(p, p.pages[0], 360, 'url'); await saveProject(p); return p; }
export async function saveAsTemplate(doc, name) { const t = { id: uid('t'), name, category: doc.type, type: doc.type, brand: doc.brand, w: doc.w, h: doc.h, unit: doc.unit, dpi: doc.dpi, bleed: doc.bleed, margin: doc.margin, createdAt: Date.now(), pages: clone(doc.pages) }; await db.put('templates', t); }
export const deleteTemplate = id => { thumbs.delete(id); return db.del('templates', id); };
