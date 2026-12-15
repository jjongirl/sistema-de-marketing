// ZIP em JavaScript puro: grava sem compressão e lê arquivos com ou sem compressão.
const T = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
export function crc32(u8, c = 0xFFFFFFFF) { for (let i = 0; i < u8.length; i++) c = T[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
const enc = new TextEncoder(), dec = new TextDecoder();
/** files: [{ name, data: Blob | string | Uint8Array }] */
export async function makeZip(files) {
  const parts = [], cd = []; let off = 0;
  for (const f of files) {
    const u8 = f.data instanceof Uint8Array ? f.data : f.data instanceof Blob ? new Uint8Array(await f.data.arrayBuffer()) : enc.encode(f.data), n = enc.encode(f.name), crc = crc32(u8);
    const head = (sig, len) => { const b = new DataView(new ArrayBuffer(len)); b.setUint32(0, sig, true); return b; };
    const L = head(0x04034b50, 30); L.setUint16(4, 20, true); L.setUint16(6, 0x800, true); L.setUint16(12, 0x21, true); L.setUint32(14, crc, true); L.setUint32(18, u8.length, true); L.setUint32(22, u8.length, true); L.setUint16(26, n.length, true);
    const C = head(0x02014b50, 46); C.setUint16(4, 20, true); C.setUint16(6, 20, true); C.setUint16(8, 0x800, true); C.setUint16(14, 0x21, true); C.setUint32(16, crc, true); C.setUint32(20, u8.length, true); C.setUint32(24, u8.length, true); C.setUint16(28, n.length, true); C.setUint32(42, off, true);
    parts.push(L.buffer, n, u8); cd.push(C.buffer, n); off += 30 + n.length + u8.length;
  }
  const size = cd.reduce((s, x) => s + x.byteLength, 0), E = new DataView(new ArrayBuffer(22)); E.setUint32(0, 0x06054b50, true); E.setUint16(8, files.length, true); E.setUint16(10, files.length, true); E.setUint32(12, size, true); E.setUint32(16, off, true);
  return new Blob([...parts, ...cd, E.buffer], { type: 'application/zip' });
}
export async function readZip(blob) {
  const buf = await blob.arrayBuffer(), v = new DataView(buf), u8 = new Uint8Array(buf), out = new Map();
  let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('O arquivo não é um ZIP válido.');
  let p = v.getUint32(e + 16, true); const count = v.getUint16(e + 10, true); let total = 0;
  for (let i = 0; i < count; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('O ZIP está corrompido.');
    const m = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), us = v.getUint32(p + 24, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nl)); total += us; if (total > 1.5e9) throw new Error('O conteúdo do ZIP é grande demais.');
    const st = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true), raw = u8.slice(st, st + cs);
    if (!name.endsWith('/')) { if (m === 0) out.set(name, raw); else if (m === 8) out.set(name, new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())); else throw new Error('Compressão de ZIP não suportada.'); }
    p += 46 + nl + xl + cl;
  }
  return out;
}
