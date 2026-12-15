// Regras de projetos e pastas. O dashboard e o editor só falam com o banco por aqui.
import * as db from './database.js';
import { uid, clone, fileName } from './utils/helpers.js';
import { toPx } from './utils/units.js';
import { makeZip, readZip } from './utils/zip.js';
import { validateProject, MAX_ZIP } from './utils/validation.js';
import { addFile, usedAssets } from './assets.js';
export const FORMAT = 1;
const META = ['id', 'name', 'type', 'w', 'h', 'unit', 'dpi', 'folderId', 'favorite', 'trashedAt', 'createdAt', 'updatedAt', 'rev', 'owner', 'storage', 'brand', 'thumb'];
const metaOf = p => ({ ...Object.fromEntries(META.map(k => [k, p[k] ?? null])), pages: p.pages.length });
export const newPage = (o = {}) => ({ id: uid('p'), bg: { type: 'solid', color: '#FFFFFF' }, children: [], ...o });
export function buildProject({ name, type, w, h, unit = 'px', dpi = 96, bleed = 0, margin = 0, folderId = null, brand = null, pages }) {
  const now = Date.now(), X = v => Math.max(1, Math.round(toPx(v, unit, dpi)));
  return { id: uid('prj'), format: FORMAT, name, type, w: X(w), h: X(h), unit, dpi, bleed: Math.round(toPx(bleed, unit, dpi)), margin: Math.round(toPx(margin, unit, dpi)), guides: { x: [], y: [] }, folderId, brand, favorite: false, trashedAt: null, createdAt: now, updatedAt: now, rev: 1, owner: null, storage: 'local', thumb: null, pages: pages || [newPage()] };
}
export const saveProject = p => db.putMany([['projects', p], ['meta', metaOf(p)]]);
export const getProject = id => db.get('projects', id);
export const listMeta = () => db.all('meta');
export async function patchMeta(id, patch, touch = false) { const p = await getProject(id); if (!p) throw new Error('Projeto não encontrado.'); Object.assign(p, patch); if (touch) { p.updatedAt = Date.now(); p.rev++; } await saveProject(p); }
export async function duplicateProject(id, folderId) { const p = await getProject(id), now = Date.now(); p.id = uid('prj'); if (folderId === undefined) p.name += ' (cópia)'; else p.folderId = folderId; p.createdAt = p.updatedAt = now; p.rev = 1; p.favorite = false; await saveProject(p); return p; }
export async function deleteForever(ids) { const e = []; for (const id of ids) { e.push(['projects', id], ['meta', id]); for (const v of await db.versionsOf(id)) e.push(['versions', v.id]); } await db.delMany(e); }

/* Pastas */
export const listFolders = async () => (await db.all('folders')).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
export async function createFolder(name, parentId = null) { const f = { id: uid('f'), name, parentId, createdAt: Date.now() }; await db.put('folders', f); return f; }
export const saveFolder = f => db.put('folders', f);
export function descendants(folders, id) { const out = [id]; for (let i = 0; i < out.length; i++) folders.filter(f => f.parentId === out[i]).forEach(f => out.push(f.id)); return out; }
export async function duplicateFolder(id) {
  const folders = await listFolders(), meta = await listMeta(), map = new Map();
  for (const fid of descendants(folders, id)) { const s = folders.find(f => f.id === fid), n = await createFolder(fid === id ? s.name + ' (cópia)' : s.name, fid === id ? s.parentId : map.get(s.parentId)); map.set(fid, n.id); for (const m of meta.filter(m => m.folderId === fid && !m.trashedAt)) await duplicateProject(m.id, n.id); }
}
/** Apaga as pastas e manda os projetos delas para a lixeira, sem perder nada. */
export async function deleteFolder(id) { const ids = descendants(await listFolders(), id); for (const m of await listMeta()) if (ids.includes(m.folderId)) await patchMeta(m.id, { folderId: null, trashedAt: m.trashedAt || Date.now() }); await db.delMany(ids.map(i => ['folders', i])); }

/* Versões: guardam só a estrutura; as imagens ficam na biblioteca e não são repetidas. */
export async function saveVersion(p, label, auto = false) {
  const list = await db.versionsOf(p.id), data = JSON.stringify({ w: p.w, h: p.h, unit: p.unit, dpi: p.dpi, bleed: p.bleed, margin: p.margin, guides: p.guides, pages: p.pages });
  if (auto && list[0]?.data === data) return false;
  await db.put('versions', { id: uid('v'), projectId: p.id, at: Date.now(), label, auto, data });
  const old = list.filter(v => v.auto).slice(19); if (old.length) await db.delMany(old.map(v => ['versions', v.id])); return true;
}

/* Exportar e importar projeto */
export async function exportProjectZip(p) {
  const files = [], assets = [];
  for (const id of usedAssets(p.pages)) { if (id.startsWith('brand:')) continue; const a = await db.get('assets', id); if (!a) continue; const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg' }[a.type], path = `imagens/${id}.${ext}`; assets.push({ id, name: a.name, path }); files.push({ name: path, data: a.blob }); }
  return makeZip([{ name: 'projeto.json', data: JSON.stringify({ app: 'creative-studio', format: FORMAT, assets, project: { ...p, folderId: null } }, null, 1) }, ...files]);
}
export async function importProject(file, folderId = null) {
  if (file.size > MAX_ZIP) throw new Error('O arquivo passa do limite de 400 MB.');
  let j, zip = null; const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  if (head[0] === 0x50 && head[1] === 0x4B) { zip = await readZip(file); const f = zip.get('projeto.json'); if (!f) throw new Error('Este ZIP não é um projeto do Creative Studio.'); j = JSON.parse(new TextDecoder().decode(f)); }
  else { try { j = JSON.parse(await file.text()); } catch { throw new Error('O arquivo não é um projeto do Creative Studio.'); } }
  if (j.app !== 'creative-studio') throw new Error('O arquivo não é um projeto do Creative Studio.');
  if (j.format > FORMAT) throw new Error('Este projeto foi criado em uma versão mais nova do Creative Studio.');
  const s = validateProject(j.project), map = new Map(); let missing = 0;
  for (const a of j.assets || []) { const u = zip?.get(a.path); if (u) map.set(a.id, (await addFile(new File([u], String(a.name || 'imagem')))).id); else if (await db.get('assets', a.id)) map.set(a.id, a.id); else missing++; }
  const walk = l => l.forEach(o => { if (o.assetId && !o.assetId.startsWith('brand:')) o.assetId = map.get(o.assetId) || null; if (o.children) walk(o.children); }); s.pages.forEach(p => walk(p.children));
  const now = Date.now(), p = { ...buildProject({ name: 'Projeto', type: 'Personalizado', w: 1, h: 1 }), ...clone(s), id: uid('prj'), format: FORMAT, name: fileName(s.name), folderId, trashedAt: null, owner: null, storage: 'local', createdAt: now, updatedAt: now, rev: 1 };
  if (typeof p.thumb !== 'string' || !p.thumb.startsWith('data:image/')) p.thumb = null;
  p.guides = { x: (s.guides?.x || []).filter(Number.isFinite), y: (s.guides?.y || []).filter(Number.isFinite) };
  await saveProject(p); return { project: p, missing };
}
