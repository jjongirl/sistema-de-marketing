// Rotas pelo hash, em nomes simples: #inicio, #recentes, #favoritos, #modelos, #marcas, #midia, #lixeira, #ajustes, #pasta-ID, #editor-ID
const subs = new Set();
export const route = () => { const s = location.hash.slice(1) || 'inicio', i = s.indexOf('-'); return i < 0 ? { name: s } : { name: s.slice(0, i), id: s.slice(i + 1) }; };
export const go = (name, id) => { const t = '#' + name + (id ? '-' + id : ''); if (location.hash === t) emit(); else location.hash = t; };
export const onRoute = f => subs.add(f);
const emit = () => subs.forEach(f => f(route()));
addEventListener('hashchange', emit);
export const start = emit;
