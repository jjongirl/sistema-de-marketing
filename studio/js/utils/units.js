export const UNITS = { px: 'px', mm: 'mm', cm: 'cm', in: 'pol', pt: 'pt' };
const IN = { mm: 25.4, cm: 2.54, in: 1, pt: 72 };
export const toPx = (v, unit, dpi) => unit === 'px' ? v : v / IN[unit] * dpi;
export const fromPx = (px, unit, dpi) => unit === 'px' ? px : px / dpi * IN[unit];
export const DEC = { px: 1, mm: 2, cm: 2, in: 3, pt: 1 };

const s = (id, name, w, h, type) => ({ id, name, w, h, unit: 'px', dpi: 96, bleed: 0, margin: 0, type });
const p = (id, name, w, h, type, dpi = 300, bleed = 3, margin = 5) => ({ id, name, w, h, unit: 'mm', dpi, bleed, margin, type });
export const PRESETS = [
  { group: 'Redes sociais', items: [s('post45', 'Post 4:5', 1080, 1350, 'Post'), s('carrossel', 'Carrossel 4:5', 1080, 1350, 'Carrossel'), s('quadrado', 'Post quadrado', 1080, 1080, 'Post'), s('story', 'Story e Reels', 1080, 1920, 'Story'), s('linkedin', 'Post LinkedIn', 1200, 627, 'Post'), s('facebook', 'Capa Facebook', 1640, 624, 'Banner'), s('youtube', 'Miniatura YouTube', 1280, 720, 'Banner'), s('pinterest', 'Pin Pinterest', 1000, 1500, 'Post')] },
  { group: 'Tela', items: [s('apresentacao', 'Apresentação 16:9', 1920, 1080, 'Apresentação'), s('bannersite', 'Banner de site', 1920, 600, 'Banner')] },
  { group: 'Impressão', items: [p('cartao', 'Cartão de visita', 90, 50, 'Impresso', 300, 3, 4), p('a6', 'A6, convite', 105, 148, 'Impresso'), p('a5', 'A5, flyer', 148, 210, 'Impresso'), p('a4', 'A4', 210, 297, 'Documento'), p('a3', 'A3, cartaz', 297, 420, 'Impresso'), p('folder', 'Folder aberto A4', 297, 210, 'Impresso'), p('adesivo', 'Adesivo 50 × 50', 50, 50, 'Impresso', 300, 2, 3), p('etiqueta', 'Etiqueta 100 × 50', 100, 50, 'Impresso', 300, 2, 3), p('banner', 'Banner 60 × 90 cm', 600, 900, 'Impresso', 150, 0, 20), p('rollup', 'Roll up 80 × 200 cm', 800, 2000, 'Impresso', 100, 0, 40)] },
];
export const ALL_PRESETS = PRESETS.flatMap(g => g.items);
export const TYPES = ['Post', 'Carrossel', 'Story', 'Apresentação', 'Banner', 'Documento', 'Impresso', 'Personalizado'];
export const QUICK = ['post45', 'carrossel', 'story', 'apresentacao', 'cartao', 'a4', 'bannersite'];
export const sizeLabel = d => d.unit === 'px' ? `${Math.round(d.w)} × ${Math.round(d.h)} px` : `${String(+fromPx(d.w, d.unit, d.dpi).toFixed(2)).replace('.', ',')} × ${String(+fromPx(d.h, d.unit, d.dpi).toFixed(2)).replace('.', ',')} ${UNITS[d.unit]}`;
