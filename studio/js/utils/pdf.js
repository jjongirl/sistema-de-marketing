// PDF simples: cada página leva a arte como imagem JPEG em RGB, na medida física correta,
// com MediaBox, BleedBox e TrimBox e, se pedido, marcas de corte em todas as tintas.
const enc = new TextEncoder();
/** pages: [{ jpeg: Uint8Array, iw, ih }]; medidas em pontos */
export function makePDF(pages, { trimW, trimH, bleed = 0, marks = false, title = '' }) {
  const chunks = [], xref = []; let off = 0;
  const put = d => { const u = typeof d === 'string' ? enc.encode(d) : d; chunks.push(u); off += u.length; };
  const obj = (n, body) => { xref[n] = off; put(`${n} 0 obj\n`); for (const b of [].concat(body)) put(b); put('\nendobj\n'); };
  const f = v => +v.toFixed(3), slug = marks ? 20 : 0, m = bleed + slug, W = trimW + 2 * m, H = trimH + 2 * m, N = pages.length;
  put('%PDF-1.5\n%\xE2\xE3\xCF\xD3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Count ${N} /Kids [${pages.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}] >>`);
  const hex = [...('﻿' + title)].map(c => { const k = c.codePointAt(0); return (k > 0xFFFF ? 0x20 : k).toString(16).padStart(4, '0'); }).join('');
  obj(3, `<< /Title <${hex}> /Creator (Creative Studio) /Producer (Creative Studio) >>`);
  pages.forEach((p, i) => {
    const id = 4 + i * 3;
    let c = `q ${f(trimW + 2 * bleed)} 0 0 ${f(trimH + 2 * bleed)} ${slug} ${slug} cm /I Do Q\n`;
    if (marks) { const a = m, b = m + trimW, d = m + trimH, g = slug - 4; c += 'q 0.25 w 1 1 1 1 K\n' + [[a, 0, a, g], [b, 0, b, g], [a, H, a, H - g], [b, H, b, H - g], [0, a, g, a], [0, d, g, d], [W, a, W - g, a], [W, d, W - g, d]].map(l => `${f(l[0])} ${f(l[1])} m ${f(l[2])} ${f(l[3])} l S`).join('\n') + '\nQ\n'; }
    obj(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(W)} ${f(H)}] /BleedBox [${f(slug)} ${f(slug)} ${f(W - slug)} ${f(H - slug)}] /TrimBox [${f(m)} ${f(m)} ${f(m + trimW)} ${f(m + trimH)}] /Resources << /XObject << /I ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`);
    obj(id + 1, `<< /Length ${enc.encode(c).length} >>\nstream\n${c}\nendstream`);
    obj(id + 2, [`<< /Type /XObject /Subtype /Image /Width ${p.iw} /Height ${p.ih} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`, p.jpeg, '\nendstream']);
  });
  const n = 4 + N * 3, at = off;
  put(`xref\n0 ${n}\n0000000000 65535 f \n` + Array.from({ length: n - 1 }, (_, i) => String(xref[i + 1]).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${n} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${at}\n%%EOF`);
  return new Blob(chunks, { type: 'application/pdf' });
}
