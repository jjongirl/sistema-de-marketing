// Marcas do Grupo Impresul: cores e fontes do manual, logos oficiais.
export const BRANDS = [
  { id: 'click', name: 'Click Impresso', note: 'Navy, ciano e magenta como principais; amarelo em textos de apoio.',
    colors: [['Navy', '#132957'], ['Ciano', '#009FE3'], ['Magenta', '#E6007E'], ['Amarelo', '#FFED00'], ['Branco', '#FFFFFF']],
    styles: [{ label: 'Título', font: 'Heebo', weight: 800, upper: true, size: 45, lh: 1.16, color: '#132957' }, { label: 'Destaque', font: 'Sari', weight: 800, italic: true, size: 105, lh: 1, color: '#E6007E' }, { label: 'Texto', font: 'Heebo', weight: 500, size: 37, lh: 1.1, color: '#132957' }, { label: 'Anotação', font: 'Sari', weight: 300, italic: true, size: 38, lh: 1.1, color: '#132957' }],
    logos: [['Branco', 'click-branco.svg', 1], ['Navy', 'click-navy.svg'], ['Completo, fundo escuro', 'click-cor-branco.svg', 1], ['Completo, fundo claro', 'click-cor-preto.svg'], ['Atacado branco', 'click-atacado-branco.svg', 1], ['Atacado navy', 'click-atacado-azul.svg'], ['Arabesco branco', 'click-arabesco-branco.png', 1]] },
  { id: 'impresul', name: 'Impresul', note: 'No feed, só preto e branco. Os acentos CMYK ficam para o institucional.',
    colors: [['Quase-preto', '#1D1D1B'], ['Preto', '#000000'], ['Branco', '#FFFFFF'], ['Ciano', '#009FE3'], ['Magenta', '#E6007E'], ['Amarelo', '#FFED00']],
    styles: [{ label: 'Título', font: 'Circular Std', weight: 400, size: 65, lh: 1.077, ls: -1.95, color: '#1D1D1B' }, { label: 'Destaque', font: 'Circular Std', weight: 900, size: 65, lh: 1.077, ls: -1.95, color: '#1D1D1B' }, { label: 'Texto', font: 'Circular Std', weight: 400, size: 35, lh: 1.06, ls: -0.5, color: '#1D1D1B' }],
    logos: [['Branco', 'impresul-branco.svg', 1], ['Preto', 'impresul-preto.svg'], ['Colorido, fundo escuro', 'impresul-cor-branco.svg', 1], ['Colorido, fundo claro', 'impresul-cor-preto.svg'], ['Cabeçalho do feed branco', 'impresul-feed-branco.svg', 1], ['Cabeçalho do feed preto', 'impresul-feed-preto.svg']] },
];
export const brandById = id => BRANDS.find(b => b.id === id);
