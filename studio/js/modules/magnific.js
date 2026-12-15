// Busca do Magnific. Conversa só com /api/magnific; a chave nunca chega ao navegador.
const URLB = '/api/magnific?';
/** Crachá do login do sistema. O servidor confere a assinatura antes de usar a chave. */
const cracha = async () => { const t = await window.SISTEMA?.token().catch(() => ''); return { 'X-Creative-Studio': '1', ...(t ? { Authorization: 'Bearer ' + t } : {}) }; };
export const KINDS_MG = [['icone', 'Ícones'], ['vetor', 'Vetores'], ['foto', 'Fotos']];
export const STYLES_MG = [['', 'Todos os estilos'], ['outline', 'Traço'], ['fill', 'Cheio'], ['lineal-color', 'Traço colorido'], ['hand-drawn', 'Feito à mão']];
let state = null;
/** { configurado, liberado }. Sem servidor (arquivo local, sem internet), devolve configurado: false. */
export const status = (again = false) => { if (again) state = null; return state ||= (async () => { try { const r = await fetch(URLB + 'acao=status', { cache: 'no-store', headers: await cracha() }), j = r.ok && /json/.test(r.headers.get('content-type') || '') ? await r.json() : null; if (j?.app === 'creative-studio') return j; } catch { state = null; } return { configurado: false, liberado: false }; })(); };
async function call(qs, opt = {}) {
  let r; try { r = await fetch(URLB + new URLSearchParams(qs), { ...opt, headers: await cracha(), cache: 'no-store' }); } catch (e) { if (e.name === 'AbortError') throw e; throw new Error('Sem conexão com o servidor. Confira a internet e tente de novo.'); }
  if (r.ok) return r; const j = await r.json().catch(() => ({})), e = new Error(j.erro || 'O servidor não respondeu como esperado. Tente de novo.'); if (r.status === 401) { state = null; e.locked = true; } throw e;
}
export const search = async (tipo, termo, pagina, estilo, signal) => (await call({ acao: 'buscar', tipo, termo, pagina, ...(tipo === 'icone' && estilo ? { estilo } : {}) }, { signal })).json();
/** Cada uso pede um download novo, como exige a licença. Repetir em 24 horas não conta de novo no limite. */
export async function download(tipo, it) { const r = await call({ acao: 'baixar', tipo, id: it.id }), b = await r.blob(); return new File([b], `${it.nome.slice(0, 80)}.${r.headers.get('x-extensao') || 'png'}`, { type: b.type }); }
