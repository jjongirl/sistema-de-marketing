// Ponto de entrada: tema, fontes, e rotas.
import { onRoute, start } from './router.js';
import { applyTheme } from './state.js';
import { loadUserFonts } from './fonts.js';
import { openDashboard } from './dashboard/dashboard.js';
import { openEditor, closeEditor } from './editor/editor.js';
import { toast, closeMenu, $$ } from './utils/helpers.js';
addEventListener('tema-sistema', applyTheme); // painel Aparência do sistema (ponte-tema.js)
applyTheme(); const app = document.getElementById('app'); let turn = Promise.resolve();
onRoute(r => { turn = turn.then(async () => { closeMenu(); $$('.modal-bg,.preview,.pop').forEach(e => e.remove()); closeEditor(); try { if (r.name === 'editor' && r.id) await openEditor(app, r.id); else { window.SISTEMA.telaCheia(false); await openDashboard(app, r); } } catch (e) { console.error(e); toast('Algo deu errado ao abrir esta tela: ' + e.message, { error: true }); } }); });
addEventListener('offline', () => toast('Sem internet. Criar, editar e exportar continuam funcionando.')); addEventListener('unhandledrejection', e => { console.error(e.reason); toast(e.reason?.name === 'QuotaExceededError' ? 'O navegador está sem espaço. Baixe um backup e apague o que não usa mais.' : 'Não foi possível concluir essa ação.', { error: true }); });
await loadUserFonts().catch(() => {}); start();
