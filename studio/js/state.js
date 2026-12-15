// Preferências pequenas (tema, visual da lista, painéis). Só isto usa LocalStorage.
const KEY = 'creative-studio.prefs';
const base = { layout: 'grid', sort: 'updated', rulers: true, grid: false, gridSize: 50, margins: true, bleed: true, snap: true, panel: 'elements', author: '' };
let p = { ...base }; try { p = { ...base, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* sem armazenamento */ }
export const prefs = p;
export function setPref(k, v) { p[k] = v; try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* sem armazenamento */ } }
// As cores e o claro/escuro vêm do painel Aparência do sistema (../ponte-tema.js).
export function applyTheme() { document.documentElement.dataset.mode = document.documentElement.dataset.sistema === 'light' ? 'light' : 'dark'; dispatchEvent(new Event('cs-theme')); }
