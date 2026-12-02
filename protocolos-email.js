/* ============================================================
   PROTOCOLOS — e-mail de aniversário para o cliente
   ------------------------------------------------------------
   • Botão ✉ no cliente → janela com o e-mail pronto (um cliente).
   • "E-mail para todos" → mesma janela com a lista do mês,
     "Marcar todos" e envio um por um (ou direto, de uma vez).
   • "Abrir no e-mail": copia o e-mail formatado e abre uma mensagem
     nova no programa de e-mail do computador (o padrão do Windows,
     ex.: Thunderbird) com destinatário e assunto; é só colar (Ctrl+V).
     O mailto: não aceita corpo formatado, por isso a colagem.
   • "Enviar direto": manda pelo e-mail do sistema (/api/send-email).
   • Modelos: o original (com texto editável) + modelos enviados
     em HTML pela equipe (coleção "protEmailModelos" no Firebase).
     Nos modelos: {{nome}}, {{nome_completo}} e {{agencia}}.
   Tudo dentro de window.PC_EMAIL.
============================================================ */
/* global DB, genId, firebaseCreate, firebaseUpdate, firebaseDelete, showToast, openModal, closeModal, authNome */
(function () {
  var COL_MOD = 'protEmailModelos';
  var ORIGINAL = '__original__';
  var IMG = { gif: 'email/aniversario-assoprando.gif', logo: 'email/logo-impresul-email.png' };
  var FONTE = "'Circular Std','Helvetica Neue',Helvetica,Arial,sans-serif";
  var ASSUNTO_PADRAO = 'Feliz aniversário, {{nome}}!';
  var LIMITE_MODELO = 900 * 1024; // o Firebase guarda até ~1 MB por documento

  // Texto do modelo original, adaptado para cliente (o template falava com alguém do time).
  var PADRAO = {
    p1: 'Hoje o calendário marca um dia muito especial: o seu aniversário!',
    p2: 'Mais do que um cliente, você é parte da nossa história. Cada projeto que construímos juntos ajuda a fazer da Impresul o que ela é hoje. Por isso, hoje a nossa pausa é para celebrar você.',
    destaque: 'Obrigado pela parceria!',
    p3: 'Ver grandes ideias ganhando vida é o que a gente faz todos os dias, e isso fica ainda melhor ao lado de parceiros como você.',
    p4: 'Que o seu dia seja celebrado com muita alegria, cercado de boas energias e de quem você ama.',
    assinatura: 'Equipe Impresul'
  };
  var CAMPOS_TEXTO = [
    ['p1', 'Abertura'], ['p2', 'Parágrafo principal'], ['destaque', 'Frase em destaque'],
    ['p3', 'Parágrafo 2'], ['p4', 'Fechamento'], ['assinatura', 'Assinatura']
  ];

  // estado da janela
  var st = null;          // { modo, itens:[{c,email,marcado,feito}], atual, aoMandar }
  // imagens do modelo original em data: (vêm de protocolos-email-imagens.js; vão dentro do e-mail)
  var imgData = (window.PC_EMAIL_IMG && window.PC_EMAIL_IMG.gif) ? window.PC_EMAIL_IMG : null;

  // ---------- utilidades ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function tx(s) { return esc(s).replace(/\n/g, '<br>'); }
  function $(id) { return document.getElementById(id); }
  function primeiroNome(n) { return String(n || '').trim().split(/\s+/)[0] || ''; }
  function emailValido(e) { return /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(String(e || '').trim()); }
  function siteNoAr() { return /^https?:$/.test(location.protocol) && !/^(localhost|127\.|\[::1\])/.test(location.hostname); }
  function urlAbs(p) { return new URL(p, location.href).href; }
  function hoje() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function modelos() { return ((typeof DB !== 'undefined' && DB[COL_MOD]) || []).slice().sort(function (a, b) { return String(a.name).localeCompare(b.name, 'pt-BR'); }); }
  function modeloPadraoId() { var m = modelos().find(function (x) { return x.padrao; }); return m ? m.id : ORIGINAL; }
  function modeloSel() { var id = $('pceModelo').value; return id === ORIGINAL ? null : modelos().find(function (m) { return m.id === id; }) || null; }
  function trocarVars(s, v, html) {
    return String(s || '').replace(/\{\{\s*(nome_completo|nome|agencia)\s*\}\}/gi, function (_, k) {
      var x = v[k.toLowerCase()] || ''; return html ? esc(x) : x;
    });
  }

  // carrega as imagens do modelo original como data: (vão dentro do e-mail colado)
  function precarregar() {
    if (imgData) return;
    Promise.all(['gif', 'logo'].map(function (k) {
      return fetch(IMG[k]).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) {
        return new Promise(function (ok) { var fr = new FileReader(); fr.onload = function () { ok(fr.result); }; fr.readAsDataURL(b); });
      });
    })).then(function (d) { imgData = { gif: d[0], logo: d[1] }; }).catch(function () {});
  }
  function srcImgs() {
    if (imgData) return imgData;
    return { gif: urlAbs(IMG.gif), logo: urlAbs(IMG.logo) };
  }

  // ---------- modelo original (mesmo HTML do template, textos trocáveis) ----------
  function corpoOriginal(d, src) {
    var p = function (m, size, lh, peso, t, extra) {
      return '<p style="margin:' + m + '; font-size:' + size + 'px; line-height:' + lh + 'px; font-weight:' + peso + ';' + (extra || '') + '">' + t + '</p>';
    };
    var desejo = function (cor, forte, resto) {
      return '<tr><td width="6" style="background:' + cor + '; font-size:0;">&nbsp;</td>' +
        '<td style="padding:14px 0 14px 18px; font-size:16px; line-height:24px; font-weight:300;"><strong style="font-weight:900;">' + forte + '</strong> ' + resto + '</td></tr>';
    };
    var esp = '<tr><td colspan="2" height="10" style="font-size:0; line-height:0;">&nbsp;</td></tr>';
    var bola = function (cor) { return '<td width="14" height="14" style="width:14px; height:14px; background:' + cor + '; border-radius:7px; font-size:0; line-height:0;">&nbsp;</td>'; };
    var gap = '<td width="8" style="font-size:0;">&nbsp;</td>';
    var faixa = function (cor) { return '<td width="25%" height="6" style="background:' + cor + '; font-size:0; line-height:0;">&nbsp;</td>'; };

    return '<div style="display:none; max-height:0; overflow:hidden; font-size:1px; line-height:1px; color:#EDEDEB;">Hoje a pausa é para celebrar você. Feliz aniversário!</div>' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#EDEDEB; border-collapse:collapse;"><tr><td align="center" style="padding:32px 12px;">' +
      '<table role="presentation" class="container" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px; max-width:600px; background:#FFFFFF; border-collapse:collapse;">' +
      '<tr><td class="px" style="background:#1D1D1B; padding:56px 56px 48px 56px; font-family:' + FONTE + ';">' +
        '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>' + bola('#009FE3') + gap + bola('#E6007E') + gap + bola('#FFED00') + '</tr></table>' +
        p('40px 0 6px 0', 20, 24, 300, 'Tenha um feliz', ' letter-spacing:4px; color:#FFFFFF; text-transform:uppercase;') +
        '<p class="hero-big" style="margin:0; font-size:60px; line-height:58px; font-weight:900; letter-spacing:-1.5px; color:#FFFFFF; text-transform:uppercase;">Aniver&shy;sário!</p>' +
      '</td></tr>' +
      '<tr><td style="font-size:0; line-height:0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>' +
        faixa('#009FE3') + faixa('#E6007E') + faixa('#FFED00') + faixa('#1D1D1B') + '</tr></table></td></tr>' +
      '<tr><td class="px" style="padding:48px 56px 8px 56px; font-family:' + FONTE + '; color:#1D1D1B;">' +
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px 0;"><tr><td align="center">' +
          '<img src="' + src.gif + '" width="300" alt="Ilustração: personagem assoprando a vela do bolinho" style="display:block; width:300px; max-width:100%; height:auto; margin:0 auto; border:0;">' +
        '</td></tr></table>' +
        p('0 0 20px 0', 28, 32, 900, 'Olá, ' + esc(d.nome) + '!') +
        p('0 0 18px 0', 16, 26, 300, tx(d.p1)) +
        p('0 0 36px 0', 16, 26, 300, tx(d.p2)) +
        p('0 0 20px 0', 13, 18, 900, 'Desejamos que este novo ciclo seja repleto de:', ' letter-spacing:2px; text-transform:uppercase;') +
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 36px 0;">' +
          desejo('#009FE3', 'Novas perspectivas', 'para enxergar o mundo;') + esp +
          desejo('#E6007E', 'Criatividade de sobra', 'para tirar todos os planos do papel;') + esp +
          desejo('#FFED00', 'Muitas cores', 'para pintar uma história de sucesso.') +
        '</table>' +
        p('0 0 18px 0', 20, 26, 900, tx(d.destaque)) +
        p('0 0 18px 0', 16, 26, 300, tx(d.p3)) +
        p('0 0 36px 0', 16, 26, 300, tx(d.p4)) +
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>' +
          '<td style="border-top:1px solid #1D1D1B; border-bottom:1px solid #1D1D1B; padding:22px 0; text-align:center; font-size:22px; line-height:28px; font-weight:900; text-transform:uppercase; letter-spacing:1px;">Um brinde ao seu novo ano!</td>' +
        '</tr></table>' +
        p('36px 0 4px 0', 15, 22, 300, 'Com carinho,') +
        p('0 0 48px 0', 15, 22, 900, tx(d.assinatura)) +
      '</td></tr>' +
      '<tr><td class="px" align="center" style="background:#1D1D1B; padding:32px 56px; font-family:' + FONTE + ';">' +
        '<img src="' + src.logo + '" width="180" alt="Impresul" style="display:block; width:180px; max-width:180px; height:auto; border:0; color:#FFFFFF; font-size:20px; font-weight:900;">' +
        '<p style="margin:14px 0 0 0; font-size:11px; line-height:16px; font-weight:300; letter-spacing:2px; color:#9A9A98; text-transform:uppercase;">Desde 1968 &middot; Porto Alegre/RS</p>' +
      '</td></tr>' +
      '</table></td></tr></table>';
  }
  function docOriginal(corpo) {
    return '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">' +
      '<meta name="color-scheme" content="light"><title>Feliz aniversário!</title>' +
      '<style>body{margin:0;padding:0;background:#EDEDEB}table{border-collapse:collapse}img{border:0;display:block}' +
      '@media only screen and (max-width:620px){.container{width:100%!important}.px{padding-left:28px!important;padding-right:28px!important}.hero-big{font-size:46px!important;line-height:46px!important}}</style>' +
      '</head><body style="margin:0; padding:0; background:#EDEDEB;">' + corpo + '</body></html>';
  }

  // ---------- montar o e-mail de um cliente ----------
  function varsDe(item) {
    var nome = (st.modo === 'um' && $('pceNome').value.trim()) || primeiroNome(item.c.name);
    return { nome: nome, nome_completo: item.c.name || '', agencia: item.c.agencia || '' };
  }
  // devolve { doc: HTML completo, corpo: o que vai na colagem, texto: versão sem formatação }
  function montarEmail(item, paraColar) {
    var v = varsDe(item), m = modeloSel();
    if (!m) {
      var d = { nome: v.nome };
      CAMPOS_TEXTO.forEach(function (c) { d[c[0]] = trocarVars($('pce_' + c[0]).value.trim() || PADRAO[c[0]], v); });
      var corpo = corpoOriginal(d, srcImgs());
      return { doc: docOriginal(corpo), corpo: corpo, texto: textoDoHtml(corpo) };
    }
    var html = trocarVars(m.html, v, true);
    var corpoM = html, mb = html.match(/<body[^>]*>([\s\S]*)<\/body>/i), estilos = (html.match(/<style[\s\S]*?<\/style>/gi) || []).join('');
    if (mb) corpoM = estilos + mb[1];
    return { doc: /<html/i.test(html) ? html : docOriginal(html), corpo: corpoM, texto: textoDoHtml(corpoM) };
  }
  function textoDoHtml(h) {
    var div = document.createElement('div');
    div.innerHTML = h.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<(br|\/p|\/tr|\/h\d)[^>]*>/gi, '$&\n');
    return div.textContent.replace(/[ \t]+/g, ' ').replace(/\n\s*\n\s*\n+/g, '\n\n').trim();
  }
  function assuntoDe(item) { return trocarVars($('pceAssunto').value.trim() || ASSUNTO_PADRAO, varsDe(item)); }

  // ---------- janela ----------
  function montar() {
    if ($('protEmailModal')) return;
    var md = document.createElement('div');
    md.className = 'modal-overlay'; md.id = 'protEmailModal';
    md.innerHTML =
      '<div class="modal pce-modal">' +
        '<div class="modal-header"><div class="modal-title" id="pceTitulo"><i class="fa-solid fa-envelope-open-text"></i> E-mail de aniversário</div>' +
          '<button class="modal-close" onclick="closeModal(\'protEmailModal\')"><i class="fa-solid fa-xmark"></i></button></div>' +
        '<div class="pce-grid">' +
          '<div class="pce-form">' +
            '<div class="pce-modelo"><div class="form-group"><label class="form-label">Modelo</label><select class="form-control" id="pceModelo" onchange="PC_EMAIL._trocouModelo()"></select></div>' +
              '<button class="btn btn-ghost btn-sm" onclick="PC_EMAIL.modelos()" title="Adicionar, trocar ou excluir modelos"><i class="fa-solid fa-layer-group"></i>Modelos</button></div>' +
            // um cliente
            '<div id="pceUm">' +
              '<div class="pce-quem" id="pceQuem"></div>' +
              '<div class="form-group"><label class="form-label">Para</label><input class="form-control" id="pceTo" type="email" placeholder="email@cliente.com.br"></div>' +
              '<label class="pce-salvar" id="pceSalvarBox"><input type="checkbox" id="pceSalvar" checked> Salvar este e-mail no cadastro do cliente</label>' +
            '</div>' +
            // vários clientes
            '<div id="pceLote">' +
              '<div class="pce-lote-topo"><label class="pce-todos"><input type="checkbox" id="pceTodos" onchange="PC_EMAIL._marcarTodos(this.checked)"> Marcar todos</label><span id="pceLoteConta"></span></div>' +
              '<div class="pce-lote" id="pceLoteLista"></div>' +
            '</div>' +
            '<div class="form-group"><label class="form-label">Assunto</label><input class="form-control" id="pceAssunto"></div>' +
            '<div class="form-group" id="pceNomeBox"><label class="form-label">Nome na saudação</label><input class="form-control" id="pceNome"></div>' +
            '<details class="pce-texto" id="pceTextoBox"><summary><i class="fa-solid fa-pen"></i> Mudar o texto do e-mail</summary>' +
              CAMPOS_TEXTO.map(function (c) {
                return '<div class="form-group"><label class="form-label">' + c[1] + '</label><textarea class="form-control" rows="' + (c[0] === 'p2' || c[0] === 'p3' ? 3 : 2) + '" id="pce_' + c[0] + '"></textarea></div>';
              }).join('') +
              '<button class="btn btn-ghost btn-sm" onclick="PC_EMAIL.restaurar()"><i class="fa-solid fa-rotate-left"></i>Voltar ao texto padrão</button>' +
            '</details>' +
            '<div class="pce-ajuda"><b>{{nome}}</b> vira o primeiro nome do cliente.</div>' +
            '<div class="pce-aviso" id="pceAviso"></div>' +
          '</div>' +
          '<div class="pce-previa"><div class="pce-previa-tit" id="pcePreviaTit">Prévia</div><div class="pce-previa-caixa"><div class="pce-escala" id="pceEscala"><iframe id="pcePrevia" title="Prévia do e-mail" scrolling="no"></iframe></div></div></div>' +
        '</div>' +
        '<div class="pce-dica" id="pceDica"></div>' +
        '<div class="modal-footer pce-acoes">' +
          '<button class="btn btn-ghost" onclick="PC_EMAIL.copiar()" title="Copia o e-mail pronto para colar onde quiser"><i class="fa-regular fa-copy"></i>Copiar</button>' +
          '<button class="btn btn-secondary" id="pceBtnEnviar" onclick="PC_EMAIL.enviar()"><i class="fa-solid fa-paper-plane"></i><span>Enviar direto</span></button>' +
          '<button class="btn btn-primary" id="pceBtnAbrir" onclick="PC_EMAIL.abrirNoEmail()"><i class="fa-solid fa-envelope"></i><span>Abrir no e-mail</span></button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(md);
    md.addEventListener('click', function (e) { if (e.target === md) closeModal('protEmailModal'); });
    md.addEventListener('input', function (e) {
      var id = e.target && e.target.id;
      if (!id || !st) return;
      if (id === 'pceTo') { st.itens[0].email = e.target.value.trim(); atualizarSalvar(); }
      if (id === 'pceNome' || id === 'pceAssunto' || id.indexOf('pce_') === 0) agendarPrevia();
    });
    montarModalModelos();
  }

  function agendarPrevia() { clearTimeout(st._t); st._t = setTimeout(previa, 180); }

  function preencherModelos(sel) {
    var ms = modelos(), pad = modeloPadraoId();
    $('pceModelo').innerHTML = '<option value="' + ORIGINAL + '">Aniversário Impresul (original)' + (pad === ORIGINAL ? ' · padrão' : '') + '</option>' +
      ms.map(function (m) { return '<option value="' + esc(m.id) + '">' + esc(m.name) + (m.padrao ? ' · padrão' : '') + '</option>'; }).join('');
    $('pceModelo').value = sel && (sel === ORIGINAL || ms.some(function (m) { return m.id === sel; })) ? sel : pad;
  }

  function aplicarModelo() {
    var m = modeloSel();
    $('pceTextoBox').style.display = m ? 'none' : '';
    $('pceAssunto').value = m ? (m.assunto || ASSUNTO_PADRAO) : ASSUNTO_PADRAO;
  }

  function atualizarSalvar() {
    var it = st.itens[0], novo = (it.email || '').trim();
    $('pceSalvarBox').style.display = (novo && novo !== (it.c.email || '') && emailValido(novo)) ? '' : 'none';
  }

  // cliente que aparece na prévia / o próximo a abrir no lote
  function proximo() {
    if (st.modo === 'um') return st.itens[0];
    return st.itens.find(function (i) { return i.marcado && !i.feito && emailValido(i.email); }) || null;
  }

  function previa() {
    var it = (st.modo === 'lote' && st.ver != null ? st.itens[st.ver] : null) || proximo() || st.itens.find(function (i) { return i.marcado; }) || st.itens[0];
    if (!it) return;
    $('pcePreviaTit').textContent = st.modo === 'lote' ? 'Prévia · ' + (it.c.name || '') : 'Prévia';
    var fr = $('pcePrevia');
    var html = montarEmail(it, false).doc;
    fr.srcdoc = html.replace(/<head[^>]*>/i, '$&<base href="' + esc(urlAbs('.')) + '">');
    fr.onload = function () {
      try { var h = fr.contentDocument.documentElement.scrollHeight; fr.style.height = h + 'px'; $('pceEscala').style.height = Math.round(h * 0.58) + 'px'; } catch (e) {}
    };
  }

  function dica(html, tipo) {
    var el = $('pceDica');
    el.className = 'pce-dica' + (html ? ' on ' + (tipo || '') : '');
    el.innerHTML = html || '';
  }

  // ---------- lista do lote ----------
  function renderLote() {
    var marc = st.itens.filter(function (i) { return i.marcado; });
    var semEmail = marc.filter(function (i) { return !emailValido(i.email); }).length;
    var feitos = marc.filter(function (i) { return i.feito; }).length;
    $('pceTodos').checked = marc.length === st.itens.length && st.itens.length > 0;
    $('pceTodos').indeterminate = marc.length > 0 && marc.length < st.itens.length;
    $('pceLoteConta').innerHTML = marc.length + ' de ' + st.itens.length + ' marcados' +
      (feitos ? ' · <span class="pce-ok">' + feitos + ' feito' + (feitos > 1 ? 's' : '') + '</span>' : '') +
      (semEmail ? ' · <span class="pce-falta">' + semEmail + ' sem e-mail</span>' : '');
    $('pceLoteLista').innerHTML = st.itens.map(function (it, k) {
      var c = it.c, ok = emailValido(it.email);
      return '<div class="pce-li' + (it.marcado ? '' : ' off') + (it.feito ? ' feito' : '') + (st.ver === k ? ' ver' : '') + '" onclick="PC_EMAIL._ver(' + k + ',event)">' +
        '<input type="checkbox"' + (it.marcado ? ' checked' : '') + ' onchange="PC_EMAIL._marcar(' + k + ',this.checked)" onclick="event.stopPropagation()">' +
        '<div class="pce-li-txt"><b>' + esc(c.name) + '</b>' + (c.mes ? ' <span>' + String(c.dia).padStart(2, '0') + '/' + String(c.mes).padStart(2, '0') + '</span>' : '') +
          (c.agencia ? '<em>' + esc(c.agencia) + '</em>' : '') + '</div>' +
        '<input class="form-control pce-li-mail' + (it.email && !ok ? ' erro' : '') + '" type="email" placeholder="falta o e-mail" value="' + esc(it.email) + '" onclick="event.stopPropagation()" oninput="PC_EMAIL._email(' + k + ',this)">' +
        '<span class="pce-li-st">' + (it.feito ? '<i class="fa-solid fa-circle-check" title="' + (it.feito === 'enviado' ? 'Enviado' : 'Aberto no e-mail') + '"></i>' : '') + '</span>' +
      '</div>';
    }).join('');
    atualizarBotoes();
  }

  function atualizarBotoes() {
    var a = $('pceBtnAbrir').querySelector('span'), e = $('pceBtnEnviar').querySelector('span');
    if (st.modo === 'um') { a.textContent = 'Abrir no e-mail'; e.textContent = 'Enviar direto'; return; }
    var fila = st.itens.filter(function (i) { return i.marcado && emailValido(i.email); });
    var faltam = fila.filter(function (i) { return !i.feito; });
    var p = proximo();
    a.textContent = p ? 'Abrir no e-mail · ' + primeiroNome(p.c.name) + ' (' + (fila.length - faltam.length + 1) + ' de ' + fila.length + ')' : 'Abrir no e-mail';
    $('pceBtnAbrir').disabled = !p;
    e.textContent = 'Enviar direto' + (faltam.length ? ' para ' + faltam.length : '');
    $('pceBtnEnviar').disabled = !faltam.length;
  }

  // ---------- abrir a janela ----------
  function abrir(clientes, aoMandar, opcoes) {
    montar();
    precarregar();
    var lote = (opcoes && opcoes.modo) === 'lote';
    st = {
      modo: lote ? 'lote' : 'um', aoMandar: aoMandar, ver: null,
      itens: clientes.map(function (c) { return { c: c, email: (c.email || '').trim(), marcado: true, feito: '' }; })
    };
    if (!st.itens.length) { showToast('Nenhum cliente nesta lista', 'info'); return; }
    $('pceTitulo').innerHTML = '<i class="fa-solid fa-envelope-open-text"></i> ' + (lote ? 'E-mail de aniversário para vários clientes' : 'E-mail de aniversário');
    $('pceUm').style.display = lote ? 'none' : '';
    $('pceLote').style.display = lote ? '' : 'none';
    $('pceNomeBox').style.display = lote ? 'none' : '';
    preencherModelos();
    aplicarModelo();
    CAMPOS_TEXTO.forEach(function (c) { $('pce_' + c[0]).value = PADRAO[c[0]]; });
    if (!lote) {
      var c = clientes[0];
      $('pceQuem').innerHTML = '<b>' + esc(c.name) + '</b>' + (c.agencia ? ' · ' + esc(c.agencia) : '') +
        (c.mes ? '<span class="badge badge-magenta">' + String(c.dia).padStart(2, '0') + '/' + String(c.mes).padStart(2, '0') + '</span>' : '');
      $('pceTo').value = st.itens[0].email;
      $('pceNome').value = primeiroNome(c.name);
      $('pceSalvar').checked = true;
      atualizarSalvar();
    } else {
      // começa marcando só quem ainda não recebeu neste ano
      var ano = String(new Date().getFullYear());
      st.itens.forEach(function (i) { if (i.c.ultimoEmailAniv && i.c.ultimoEmailAniv.slice(0, 4) === ano) i.marcado = false; });
      renderLote();
    }
    $('pceAviso').innerHTML = siteNoAr() ? '' :
      '<i class="fa-solid fa-triangle-exclamation"></i> Você está usando o sistema fora do site publicado: o envio direto não funciona aqui.';
    atualizarBotoes();
    dica(lote ? '<i class="fa-solid fa-circle-info"></i> Clientes que já receberam o e-mail este ano começam desmarcados. Para quem está sem e-mail, digite na lista: ele fica salvo no cadastro.' : '', 'info');
    previa();
    openModal('protEmailModal');
    if (!lote) setTimeout(function () { ($('pceTo').value ? $('pceAssunto') : $('pceTo')).focus(); }, 80);
  }

  // ---------- registrar no cadastro ----------
  function registrar(it, como) {
    it.feito = como;
    var up = { ultimoEmailAniv: hoje() };
    var novo = (it.email || '').trim();
    var salvar = st.modo === 'lote' || $('pceSalvar').checked;
    if (novo && emailValido(novo) && novo !== (it.c.email || '') && salvar) up.email = novo;
    if (typeof st.aoMandar === 'function') st.aoMandar(it.c, up);
  }

  // copia o e-mail formatado (síncrono: precisa acontecer no clique, antes de abrir o programa de e-mail)
  function copiarHTML(it) {
    var m = montarEmail(it, true), ok = false;
    var h = function (e) { e.clipboardData.setData('text/html', m.corpo); e.clipboardData.setData('text/plain', m.texto); e.preventDefault(); ok = true; };
    document.addEventListener('copy', h);
    try { document.execCommand('copy'); } catch (e) {}
    document.removeEventListener('copy', h);
    return ok;
  }

  function abrirMailto(email, assunto) {
    var a = document.createElement('a');
    a.href = 'mailto:' + encodeURIComponent(email).replace(/%40/g, '@') + '?subject=' + encodeURIComponent(assunto);
    document.body.appendChild(a); a.click(); a.remove();
  }

  // envio pelo e-mail do sistema (mesma API do sendRealEmail, sem um aviso por e-mail)
  function enviarApi(to, subject, html) {
    return fetch('/api/send-email', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: to, subject: subject, html: html, from: '"Grupo Impresul — Marketing" <' + (window.__ENV_SMTP_USER || 'marketing@impresul.com.br') + '>' })
    }).then(function (r) { return r.json().then(function (d) { if (!r.ok || !d.success) throw new Error(d.error || 'erro'); return d; }); });
  }

  // ---------- janela de modelos ----------
  function montarModalModelos() {
    if ($('protModelosModal')) return;
    var md = document.createElement('div');
    md.className = 'modal-overlay'; md.id = 'protModelosModal';
    md.innerHTML =
      '<div class="modal pcm-modal">' +
        '<div class="modal-header"><div class="modal-title"><i class="fa-solid fa-layer-group"></i> Modelos de e-mail de aniversário</div>' +
          '<button class="modal-close" onclick="closeModal(\'protModelosModal\')"><i class="fa-solid fa-xmark"></i></button></div>' +
        '<div class="pcm-lista" id="pcmLista"></div>' +
        '<div class="pcm-novo">' +
          '<div class="pcm-novo-tit"><i class="fa-solid fa-plus"></i> Novo modelo</div>' +
          '<div class="pcm-form-2"><div class="form-group"><label class="form-label">Nome do modelo *</label><input class="form-control" id="pcmNome" placeholder="Ex.: Aniversário festivo de fim de ano"></div>' +
            '<div class="form-group"><label class="form-label">Assunto</label><input class="form-control" id="pcmAssunto"></div></div>' +
          '<div class="form-group"><label class="form-label">Arquivo do e-mail (.html)</label><input class="form-control" id="pcmArquivo" type="file" accept=".html,.htm,text/html"></div>' +
          '<details class="pcm-colar"><summary>ou colar o código HTML</summary><textarea class="form-control" id="pcmHtml" rows="5" placeholder="<!DOCTYPE html> …"></textarea></details>' +
          '<div class="pcm-ajuda">Use <b>{{nome}}</b> onde entra o primeiro nome do cliente (também valem <b>{{nome_completo}}</b> e <b>{{agencia}}</b>). ' +
            'Se o arquivo tiver um “Olá, Fulano!”, eu troco sozinho pelo nome. As imagens precisam estar dentro do arquivo (como no modelo atual) ou ser links da internet.</div>' +
          '<div class="pcm-acoes"><button class="btn btn-primary" onclick="PC_EMAIL._salvarModelo()"><i class="fa-solid fa-check"></i>Salvar modelo</button></div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(md);
    md.addEventListener('click', function (e) { if (e.target === md) closeModal('protModelosModal'); });
  }

  function renderModelos() {
    var pad = modeloPadraoId();
    var linha = function (id, nome, sub, apagavel) {
      var ehPad = pad === id;
      return '<div class="pcm-item' + (ehPad ? ' padrao' : '') + '">' +
        '<div class="pcm-item-txt"><b>' + esc(nome) + '</b>' + (ehPad ? ' <span class="badge badge-green">padrão</span>' : '') + '<em>' + esc(sub) + '</em></div>' +
        '<div class="pcm-item-acoes">' +
          '<button class="btn btn-ghost btn-sm" onclick="PC_EMAIL._usarModelo(\'' + esc(id) + '\')" title="Usar agora nesta janela"><i class="fa-solid fa-eye"></i>Usar</button>' +
          (ehPad ? '' : '<button class="btn btn-ghost btn-sm" onclick="PC_EMAIL._padrao(\'' + esc(id) + '\')" title="Passa a abrir sempre com este"><i class="fa-solid fa-star"></i>Deixar como padrão</button>') +
          (apagavel ? '<button class="btn btn-ghost btn-sm pcm-del" onclick="PC_EMAIL._excluirModelo(\'' + esc(id) + '\')" title="Excluir"><i class="fa-solid fa-trash"></i></button>' : '') +
        '</div></div>';
    };
    $('pcmLista').innerHTML = linha(ORIGINAL, 'Aniversário Impresul (original)', 'Com o texto editável na janela do e-mail', false) +
      modelos().map(function (m) { return linha(m.id, m.name, 'Assunto: ' + (m.assunto || ASSUNTO_PADRAO), true); }).join('');
  }

  function lerArquivo(f) {
    return new Promise(function (ok, erro) { var r = new FileReader(); r.onload = function () { ok(String(r.result)); }; r.onerror = erro; r.readAsText(f, 'utf-8'); });
  }

  function salvarModelo() {
    var nome = $('pcmNome').value.trim();
    if (!nome) { showToast('Dê um nome para o modelo', 'error'); $('pcmNome').focus(); return; }
    var f = $('pcmArquivo').files[0];
    (f ? lerArquivo(f) : Promise.resolve($('pcmHtml').value)).then(function (html) {
      html = String(html || '').trim();
      if (!/<(table|div|p|body|img)\b/i.test(html)) { showToast('Escolha o arquivo .html do e-mail (ou cole o código)', 'error'); return; }
      var avisos = [];
      if (!/\{\{\s*nome/i.test(html)) {
        var antes = html;
        html = html.replace(/(Ol[áa],?\s*)([^<!\n]{1,40})(!)/i, '$1{{nome}}$3');
        if (html !== antes) avisos.push('troquei o “Olá, …!” pelo nome do cliente');
        else avisos.push('não achei onde entra o nome: o e-mail vai sair igual para todos');
      }
      var soltas = (html.match(/<img[^>]+src=["']([^"']+)["']/gi) || []).map(function (t) { return t.replace(/.*src=["']([^"']+)["'].*/i, '$1'); })
        .filter(function (s) { return !/^(data:|https?:|cid:)/i.test(s) && s.indexOf('{{') < 0; });
      if (soltas.length) avisos.push(soltas.length + ' imagem(ns) apontam para arquivos do seu computador e não vão aparecer (' + soltas.slice(0, 2).join(', ') + ')');
      var tam = new Blob([html]).size;
      if (tam > LIMITE_MODELO) { showToast('O modelo tem ' + Math.round(tam / 1024) + ' KB e o limite é 900 KB. Diminua as imagens dele e tente de novo.', 'error'); return; }
      var item = { id: genId(), name: nome, assunto: $('pcmAssunto').value.trim() || ASSUNTO_PADRAO, html: html, padrao: false };
      firebaseCreate(COL_MOD, item);
      $('pcmNome').value = ''; $('pcmAssunto').value = ASSUNTO_PADRAO; $('pcmArquivo').value = ''; $('pcmHtml').value = '';
      showToast('Modelo "' + nome + '" salvo' + (avisos.length ? ' — ' + avisos.join('; ') : ''), avisos.some(function (a) { return /não/.test(a); }) ? 'warning' : 'success');
      setTimeout(function () { renderModelos(); if ($('protEmailModal').classList.contains('open') && st) { preencherModelos(item.id); aplicarModelo(); previa(); } }, 300);
    }).catch(function () { showToast('Não consegui ler o arquivo', 'error'); });
  }

  function definirPadrao(id) {
    // só um modelo fica como padrão (o original = nenhum marcado)
    modelos().forEach(function (m) {
      var deve = m.id === id;
      if (!!m.padrao !== deve) firebaseUpdate(COL_MOD, m.id, { padrao: deve });
    });
    showToast('Modelo padrão trocado', 'success');
    setTimeout(function () { renderModelos(); if (st) { preencherModelos($('pceModelo').value); } }, 300);
  }

  // ---------- API ----------
  window.PC_EMAIL = {
    abrir: abrir,
    restaurar: function () { CAMPOS_TEXTO.forEach(function (c) { $('pce_' + c[0]).value = PADRAO[c[0]]; }); previa(); },
    modelos: function () { montar(); renderModelos(); $('pcmAssunto').value = ASSUNTO_PADRAO; openModal('protModelosModal'); },

    copiar: function () {
      var it = proximo() || st.itens[0];
      if (copiarHTML(it)) dica('<i class="fa-solid fa-circle-check"></i> E-mail ' + (st.modo === 'lote' ? 'de ' + esc(primeiroNome(it.c.name)) + ' ' : '') + 'copiado. Cole (Ctrl+V) no corpo de uma mensagem nova.');
      else showToast('O navegador não deixou copiar. Tente de novo.', 'error');
    },

    abrirNoEmail: function () {
      var it = proximo();
      if (!it) { showToast(st.modo === 'lote' ? 'Nenhum cliente marcado com e-mail para abrir' : 'Coloque o e-mail do cliente', 'error'); if (st.modo === 'um') $('pceTo').focus(); return; }
      if (!emailValido(it.email)) { showToast('Esse e-mail parece incompleto', 'error'); $('pceTo').focus(); return; }
      if (!imgData && !modeloSel()) showToast('As imagens ainda estão carregando; se não aparecerem no e-mail, clique de novo.', 'warning');
      var copiou = copiarHTML(it);
      abrirMailto(it.email, assuntoDe(it));
      registrar(it, 'aberto');
      st.ver = null;
      var prox = st.modo === 'lote' ? proximo() : null;
      dica(copiou
        ? '<i class="fa-solid fa-circle-check"></i> Abri uma mensagem nova para <b>' + esc(it.email) + '</b> no seu programa de e-mail. <b>Clique no corpo da mensagem e aperte Ctrl+V</b> para colar o e-mail e depois envie.' +
          (prox ? '<br>Quando terminar, volte aqui e clique em <b>Abrir no e-mail</b> para o próximo: ' + esc(prox.c.name) + '.' : (st.modo === 'lote' ? '<br>Esse era o último da lista. 🎉' : ''))
        : '<i class="fa-solid fa-triangle-exclamation"></i> Abri a mensagem, mas o navegador não deixou copiar. Clique em <b>Copiar</b> aqui e cole na mensagem.', copiou ? '' : 'alerta');
      if (st.modo === 'lote') { renderLote(); previa(); }
    },

    enviar: function () {
      if (!siteNoAr()) { showToast('O envio direto só funciona no site publicado', 'error'); return; }
      var alvo = st.modo === 'um' ? [st.itens[0]] : st.itens.filter(function (i) { return i.marcado && !i.feito && emailValido(i.email); });
      if (!alvo.length) { showToast(st.modo === 'lote' ? 'Nenhum cliente marcado com e-mail' : 'Coloque o e-mail do cliente', 'error'); return; }
      if (st.modo === 'um' && !emailValido(alvo[0].email)) { showToast('Esse e-mail parece incompleto', 'error'); $('pceTo').focus(); return; }
      var msg = alvo.length === 1 ? 'Enviar agora o e-mail de aniversário para ' + alvo[0].email + '?' : 'Enviar agora o e-mail de aniversário para ' + alvo.length + ' clientes, cada um com o próprio nome?';
      if (!confirm(msg + '\n\nSai pelo e-mail do sistema (Grupo Impresul — Marketing).')) return;
      var btn = $('pceBtnEnviar'); btn.disabled = true;
      var ok = 0, falhas = [];
      var passo = function (k) {
        if (k >= alvo.length) {
          btn.disabled = false;
          if (st.modo === 'lote') renderLote(); else atualizarBotoes();
          dica(falhas.length
            ? '<i class="fa-solid fa-triangle-exclamation"></i> Enviados: ' + ok + '. Não foram: ' + falhas.map(esc).join(', ') + '.'
            : '<i class="fa-solid fa-circle-check"></i> ' + (ok === 1 ? 'E-mail enviado!' : ok + ' e-mails enviados!'), falhas.length ? 'alerta' : '');
          if (!falhas.length && st.modo === 'um') setTimeout(function () { closeModal('protEmailModal'); showToast('E-mail enviado para ' + alvo[0].email, 'success'); }, 600);
          return;
        }
        var it = alvo[k];
        dica('<i class="fa-solid fa-spinner fa-spin"></i> Enviando ' + (k + 1) + ' de ' + alvo.length + ': ' + esc(it.c.name) + '…');
        enviarApi(it.email, assuntoDe(it), montarEmail(it, true).doc)
          .then(function () { ok++; registrar(it, 'enviado'); })
          .catch(function (e) { falhas.push(it.c.name + (e && e.message ? ' (' + e.message + ')' : '')); })
          .then(function () { passo(k + 1); });
      };
      passo(0);
    },

    // internos (chamados pelo HTML da janela)
    _trocouModelo: function () { aplicarModelo(); previa(); },
    _marcarTodos: function (v) { st.itens.forEach(function (i) { i.marcado = v; }); renderLote(); previa(); },
    _marcar: function (k, v) { st.itens[k].marcado = v; renderLote(); previa(); },
    _ver: function (k, ev) { if (ev && ev.target && ev.target.tagName === 'INPUT') return; st.ver = k; renderLote(); previa(); },
    _email: function (k, el) {
      st.itens[k].email = el.value.trim();
      el.classList.toggle('erro', !!el.value.trim() && !emailValido(el.value));
      clearTimeout(st._te); st._te = setTimeout(function () {
        var marc = st.itens.filter(function (i) { return i.marcado; });
        var semEmail = marc.filter(function (i) { return !emailValido(i.email); }).length;
        $('pceLoteConta').innerHTML = marc.length + ' de ' + st.itens.length + ' marcados' + (semEmail ? ' · <span class="pce-falta">' + semEmail + ' sem e-mail</span>' : '');
        atualizarBotoes();
      }, 250);
    },
    _usarModelo: function (id) { closeModal('protModelosModal'); if (st && $('protEmailModal').classList.contains('open')) { preencherModelos(id); aplicarModelo(); previa(); } },
    _padrao: definirPadrao,
    _salvarModelo: salvarModelo,
    _excluirModelo: function (id) {
      var m = modelos().find(function (x) { return x.id === id; });
      if (!m || !confirm('Excluir o modelo "' + m.name + '"?')) return;
      firebaseDelete(COL_MOD, id);
      setTimeout(function () { renderModelos(); if (st) { preencherModelos(); aplicarModelo(); previa(); } }, 300);
    }
  };
})();
