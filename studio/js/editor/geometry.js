// Geometria: matrizes, caixas e conversão entre página, grupo e objeto.
export const rad = d => d * Math.PI / 180;
export const rot = (x, y, deg) => { const a = rad(deg), c = Math.cos(a), s = Math.sin(a); return { x: x * c - y * s, y: x * s + y * c }; };
export const center = o => ({ x: o.x + o.w / 2, y: o.y + o.h / 2 });
/** Matriz do objeto: coordenadas internas (0,0 a w,h) para as coordenadas do pai. */
export function matrix(o, flip = true) { const m = new DOMMatrix().translateSelf(o.x + o.w / 2, o.y + o.h / 2).rotateSelf(o.rot || 0); if (flip && (o.flipX || o.flipY)) m.scaleSelf(o.flipX ? -1 : 1, o.flipY ? -1 : 1); return m.translateSelf(-o.w / 2, -o.h / 2); }
export const apply = (m, x, y) => ({ x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f });
export const corners = o => { const m = matrix(o, false); return [apply(m, 0, 0), apply(m, o.w, 0), apply(m, o.w, o.h), apply(m, 0, o.h)]; };
export function bounds(pts) { let x = Infinity, y = Infinity, X = -Infinity, Y = -Infinity; for (const p of pts) { x = Math.min(x, p.x); y = Math.min(y, p.y); X = Math.max(X, p.x); Y = Math.max(Y, p.y); } return { x, y, w: X - x, h: Y - y }; }
export const aabb = o => bounds(corners(o));
export const unionBox = l => l.length ? bounds(l.flatMap(b => [{ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y + b.h }])) : null;
export const overlaps = (a, b) => a.x <= b.x + b.w && a.x + a.w >= b.x && a.y <= b.y + b.h && a.y + a.h >= b.y;
/** Recalcula a caixa do grupo a partir dos filhos, sem mover nada na tela. */
export function refitGroup(g) {
  if (!g.children.length) return; const b = unionBox(g.children.map(aabb)), m = matrix(g);
  if (Math.abs(b.x) + Math.abs(b.y) + Math.abs(b.w - g.w) + Math.abs(b.h - g.h) < .001) return;
  const c = apply(m, b.x + b.w / 2, b.y + b.h / 2); for (const o of g.children) { o.x -= b.x; o.y -= b.y; } g.w = b.w; g.h = b.h; g.x = c.x - b.w / 2; g.y = c.y - b.h / 2;
}
