import { clamp } from './helpers.js';
export function parse(hex) { const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex || '').trim()); if (!m) return null; let s = m[1]; if (s.length === 3) s = [...s].map(c => c + c).join(''); return { r: parseInt(s.slice(0, 2), 16), g: parseInt(s.slice(2, 4), 16), b: parseInt(s.slice(4, 6), 16) }; }
export const toHex = ({ r, g, b }) => '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('').toUpperCase();
export const rgba = (hex, a = 1) => { const c = parse(hex) || { r: 0, g: 0, b: 0 }; return `rgba(${c.r},${c.g},${c.b},${a})`; };
export function rgb2hsv({ r, g, b }) { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), d = M - Math.min(r, g, b); let H = 0; if (d) H = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return { h: (H * 60 + 360) % 360, s: M ? d / M : 0, v: M }; }
export function hsv2rgb({ h, s, v }) { const f = n => { const k = (n + h / 60) % 6; return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))); }; return { r: f(5), g: f(3), b: f(1) }; }
/** Conversão matemática, sem perfil ICC. Serve de referência, não de prova de cor. */
export function rgb2cmyk({ r, g, b }) { const k = 1 - Math.max(r, g, b) / 255; if (k >= 1) return { c: 0, m: 0, y: 0, k: 100 }; const f = v => Math.round(100 * (1 - v / 255 - k) / (1 - k)); return { c: f(r), m: f(g), y: f(b), k: Math.round(k * 100) }; }
