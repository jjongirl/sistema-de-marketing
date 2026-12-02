/* ============================================================
   ABA "PROTOCOLOS" — recibo de entrega e protocolo de aniversário
   ------------------------------------------------------------
   • Clientes ficam na coleção "protClientes" (Firebase), pelo
     mesmo caminho do resto do sistema (aparece no Registro).
     A planilha de aniversários vem em protocolos-dados.js e é
     carregada uma vez pelo botão "Carregar planilha".
   • Clicar num cliente coloca o protocolo dele na fila, já
     preenchido. Dá para mudar qualquer campo antes de imprimir
     (muda só o protocolo; o cadastro muda no lápis ✎).
   • Dois modelos:
       Entrega     → igual ao PROTOCOLO.html (À, A/c, Endereço,
                     Boletim nº, Data, assinatura)
       Aniversário → mesmo layout, com Material no lugar do Boletim
   • Folha A4 deitada, protocolo na metade esquerda. Logo da
     Impresul sempre, seja o cliente da Click ou da Impresul.
   • Imprimir (direto) ou baixar PDF (jsPDF, carregado na hora).
   Tudo dentro de window.PC.
============================================================ */
/* global DB, genId, firebaseCreate, firebaseUpdate, firebaseDelete, authNome, openModal, closeModal, showToast, save, fdb, COL, auditRegistrar, AUDIT_CAMPOS, AUDIT_ABAS */
(function () {
  var COLN = 'protClientes';
  var MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var EMPRESA = 'Impresul Serviço Gráfico e Editora Ltda.';
  var MODELO = {
    entrega: {
      nome: 'Entrega', icone: 'fa-truck-fast', titulo: 'Recibo de Entrega',
      intro: 'Recebi de ' + EMPRESA + ', o material no endereço abaixo discriminado:',
      campo: { k: 'bol', rot: 'Boletim nº', pdf: 'Boletim:' }, arquivo: 'protocolos_impresul.pdf'
    },
    aniv: {
      nome: 'Aniversário', icone: 'fa-cake-candles', titulo: 'Protocolo de Aniversário',
      intro: 'Recebi de ' + EMPRESA + ', o material de aniversário no endereço abaixo discriminado:',
      campo: { k: 'material', rot: 'Material', pdf: 'Material:' }, arquivo: 'protocolos_aniversario_impresul.pdf'
    }
  };

  var hoje0 = new Date();
  var ui = { tipo: 'aniv', mes: hoje0.getMonth() + 1, busca: '', fila: { entrega: [], aniv: [] } };

  // nomes amigáveis no Registro (roda quando a página termina de carregar)
  function registrarAudit() {
    try { if (typeof AUDIT_CAMPOS === 'object' && AUDIT_CAMPOS) Object.assign(AUDIT_CAMPOS, { agencia: 'agência', endereco: 'endereço', material: 'material', vendedor: 'vendedor', mes: 'mês', dia: 'dia', email: 'e-mail', obs: 'observações', ultimoAniv: 'último protocolo de aniversário', ultimaEntrega: 'último recibo de entrega', ultimoEmailAniv: 'último e-mail de aniversário' }); } catch (e) {}
    try { if (typeof AUDIT_ABAS === 'object' && AUDIT_ABAS) AUDIT_ABAS[COLN] = 'Protocolos'; } catch (e) {}
  }

  // ---------- utilidades ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function hojeIso() { return iso(new Date()); }
  function dataBr(s) { return s ? s.split('-').reverse().join('/') : ''; }
  function semFirebase() { return typeof fdb === 'undefined' || !fdb; }
  function lista() { return (typeof DB !== 'undefined' && DB[COLN]) || []; }
  function porId(id) { return lista().find(function (c) { return c.id === id; }); }
  function temPresente(c) { return /presente/i.test(c.material || ''); }
  function anoAtual() { return String(new Date().getFullYear()); }
  function geradoEsteAno(c, tipo) { var k = tipo === 'entrega' ? 'ultimaEntrega' : 'ultimoAniv'; return c[k] && c[k].slice(0, 4) === anoAtual(); }
  function m() { return MODELO[ui.tipo]; }
  function fila() { return ui.fila[ui.tipo]; }

  // dias até o próximo aniversário (0 = hoje)
  function diasAte(c) {
    if (!c.mes || !c.dia) return 999;
    var h = new Date(); h.setHours(0, 0, 0, 0);
    var a = new Date(h.getFullYear(), c.mes - 1, c.dia);
    if (a < h) a = new Date(h.getFullYear() + 1, c.mes - 1, c.dia);
    return Math.round((a - h) / 864e5);
  }

  // ---------- filtros ----------
  function filtrados() {
    var b = norm(ui.busca);
    var l = lista().filter(function (c) {
      if (ui.tipo === 'aniv') {
        if (!c.mes) return false;
        if (ui.mes && c.mes !== ui.mes) return false;
      }
      if (b && norm([c.name, c.agencia, c.endereco, c.vendedor, c.material, c.email].join(' ')).indexOf(b) === -1) return false;
      return true;
    });
    if (ui.tipo === 'aniv') l.sort(function (a, b) { return (a.mes - b.mes) || (a.dia - b.dia) || String(a.name).localeCompare(b.name, 'pt-BR'); });
    else l.sort(function (a, b) { return String(a.agencia || a.name).localeCompare(b.agencia || b.name, 'pt-BR') || String(a.name).localeCompare(b.name, 'pt-BR'); });
    return l;
  }

  // ---------- montagem ----------
  function montar() {
    var pg = document.getElementById('page-protocolos');
    if (!pg || pg.dataset.montado) return;
    pg.dataset.montado = '1';
    registrarAudit();
    pg.innerHTML =
      '<div class="section-header"><div>' +
        '<div class="section-title">Protocolos</div>' +
        '<div class="section-subtitle">Recibo de entrega e protocolo de aniversário · clique no cliente e o protocolo já sai preenchido</div>' +
      '</div><div class="pc-topo-acoes">' +
        '<button class="btn btn-secondary" onclick="PC.novoCliente()"><i class="fa-solid fa-user-plus"></i>Novo cliente</button>' +
        '<button class="btn btn-secondary" onclick="PC.emBranco()"><i class="fa-solid fa-file-circle-plus"></i>Protocolo em branco</button>' +
      '</div></div>' +
      '<div class="pc-barra">' +
        '<div class="pc-seg" id="pcTipo"></div>' +
        '<div class="search-bar pc-busca"><i class="fa-solid fa-magnifying-glass"></i><input id="pcBusca" placeholder="Buscar cliente, agência, endereço…" oninput="PC.buscar(this.value)"></div>' +
      '</div>' +
      '<div class="stat-grid" id="pcStats"></div>' +
      '<div class="pc-grid">' +
        '<div class="card pc-card-lista">' +
          '<div class="card-header"><div class="card-title"><i class="fa-solid fa-address-book"></i><span id="pcListaTit">Clientes</span></div>' +
            '<div class="pc-lista-acoes" id="pcListaAcoes"></div></div>' +
          '<div class="pc-meses" id="pcMeses"></div>' +
          '<div class="pc-lista" id="pcLista"></div>' +
        '</div>' +
        '<div class="card pc-card-fila">' +
          '<div class="card-header"><div class="card-title"><i class="fa-solid fa-file-signature"></i><span id="pcFilaTit">Para imprimir</span></div>' +
            '<div class="pc-fila-acoes">' +
              '<button class="btn btn-ghost btn-sm" onclick="PC.limpar()" title="Tirar todos da fila"><i class="fa-solid fa-broom"></i>Limpar</button>' +
              '<button class="btn btn-secondary btn-sm" id="pcBtnPdf" onclick="PC.pdf()"><i class="fa-solid fa-file-arrow-down"></i>Baixar PDF</button>' +
              '<button class="btn btn-primary btn-sm" onclick="PC.imprimir()"><i class="fa-solid fa-print"></i>Imprimir</button>' +
            '</div></div>' +
          '<div id="pcFila"></div>' +
        '</div>' +
      '</div>';
    pg.querySelector('#pcFila').addEventListener('input', aoDigitar);
    montarModal();
  }

  function montarModal() {
    if (document.getElementById('protClienteModal')) return;
    var md = document.createElement('div');
    md.className = 'modal-overlay'; md.id = 'protClienteModal';
    var opMes = '<option value="">Sem aniversário</option>' + MES.map(function (n, i) { return '<option value="' + (i + 1) + '">' + n + '</option>'; }).join('');
    md.innerHTML =
      '<div class="modal">' +
        '<div class="modal-header"><div class="modal-title" id="pcM_tit">Cliente</div><button class="modal-close" onclick="closeModal(\'protClienteModal\')"><i class="fa-solid fa-xmark"></i></button></div>' +
        '<input type="hidden" id="pcM_id">' +
        '<div class="form-group"><label class="form-label">Cliente (A/c) *</label><input class="form-control" id="pcM_name" placeholder="Nome da pessoa"></div>' +
        '<div class="form-group"><label class="form-label">Agência / empresa (À)</label><input class="form-control" id="pcM_agencia" list="pcDlAg"></div>' +
        '<div class="form-group"><label class="form-label">Endereço</label><input class="form-control" id="pcM_endereco"></div>' +
        '<div class="pc-form-2"><div class="form-group"><label class="form-label">Aniversário · dia</label><input class="form-control" id="pcM_dia" type="number" min="1" max="31" inputmode="numeric"></div>' +
          '<div class="form-group"><label class="form-label">Aniversário · mês</label><select class="form-control" id="pcM_mes">' + opMes + '</select></div></div>' +
        '<div class="pc-form-2"><div class="form-group"><label class="form-label">Material p/ enviar</label><input class="form-control" id="pcM_material" list="pcDlMat"></div>' +
          '<div class="form-group"><label class="form-label">Vendedor</label><input class="form-control" id="pcM_vendedor" list="pcDlVend"></div></div>' +
        '<div class="form-group"><label class="form-label">E-mail <span class="pc-opc">(opcional)</span></label><input class="form-control" id="pcM_email" type="email"></div>' +
        '<div class="form-group"><label class="form-label">Observações</label><textarea class="form-control" id="pcM_obs" rows="2"></textarea></div>' +
        '<datalist id="pcDlAg"></datalist><datalist id="pcDlMat"></datalist><datalist id="pcDlVend"></datalist>' +
        '<div class="modal-footer"><button class="btn btn-ghost pc-excluir" id="pcM_del" onclick="PC.excluirCliente()"><i class="fa-solid fa-trash"></i>Excluir</button>' +
          '<button class="btn btn-secondary" onclick="closeModal(\'protClienteModal\')">Cancelar</button>' +
          '<button class="btn btn-primary" onclick="PC.salvarCliente()"><i class="fa-solid fa-check"></i>Salvar</button></div>' +
      '</div>';
    document.body.appendChild(md);
    md.addEventListener('click', function (e) { if (e.target === md) closeModal('protClienteModal'); });
  }

  // ---------- render ----------
  function render() {
    montar();
    if (!document.getElementById('pcLista')) return;
    renderTopo();
    renderLista();
    // não redesenha a fila enquanto alguém digita nela (o Firebase re-renderiza a página a cada mudança)
    var fl = document.getElementById('pcFila');
    if (!(fl && fl.contains(document.activeElement))) renderFila();
  }

  function renderTopo() {
    document.getElementById('pcTipo').innerHTML = ['aniv', 'entrega'].map(function (t) {
      return '<button class="' + (ui.tipo === t ? 'on' : '') + '" onclick="PC.tipo(\'' + t + '\')"><i class="fa-solid ' + MODELO[t].icone + '"></i>' + MODELO[t].nome + '</button>';
    }).join('');
    var bi = document.getElementById('pcBusca'); if (bi && bi.value !== ui.busca) bi.value = ui.busca;

    var ms = document.getElementById('pcMeses');
    if (ui.tipo === 'aniv') {
      var cont = {}; lista().forEach(function (c) { if (c.mes) cont[c.mes] = (cont[c.mes] || 0) + 1; });
      ms.style.display = '';
      ms.innerHTML = MES3.map(function (n, i) {
        var k = i + 1;
        return '<button class="' + (ui.mes === k ? 'on' : '') + (k === hoje0.getMonth() + 1 ? ' atual' : '') + '" onclick="PC.mes(' + k + ')">' + n + '<em>' + (cont[k] || 0) + '</em></button>';
      }).join('') + '<button class="' + (ui.mes === 0 ? 'on' : '') + '" onclick="PC.mes(0)">todos</button>';
    } else { ms.style.display = 'none'; ms.innerHTML = ''; }

    // números (só no aniversário)
    var st = document.getElementById('pcStats');
    if (ui.tipo !== 'aniv' || !lista().length) { st.style.display = 'none'; st.innerHTML = ''; return; }
    st.style.display = '';
    var doMes = lista().filter(function (c) { return c.mes && (!ui.mes || c.mes === ui.mes); });
    var pres = doMes.filter(temPresente).length;
    var feitos = doMes.filter(function (c) { return geradoEsteAno(c, 'aniv'); }).length;
    var prox = lista().filter(function (c) { return diasAte(c) <= 7; });
    var rot = ui.mes ? MES[ui.mes - 1] : 'no ano';
    st.innerHTML =
      '<div class="stat-card magenta"><div class="stat-label"><i class="fa-solid fa-cake-candles"></i>Aniversariantes ' + (ui.mes ? 'de ' + rot : rot) + '</div><div class="stat-value">' + doMes.length + '</div><div class="stat-sub">' + (doMes.length - pres) + ' só cartão</div></div>' +
      '<div class="stat-card blue"><div class="stat-label"><i class="fa-solid fa-gift"></i>Cartão + presente</div><div class="stat-value">' + pres + '</div><div class="stat-sub">' + (doMes.length ? Math.round(pres / doMes.length * 100) : 0) + '% da lista</div></div>' +
      '<div class="stat-card green"><div class="stat-label"><i class="fa-solid fa-check-double"></i>Protocolos gerados</div><div class="stat-value">' + feitos + '<small class="pc-de">/' + doMes.length + '</small></div><div class="stat-sub">em ' + anoAtual() + '</div></div>' +
      '<div class="stat-card orange"><div class="stat-label"><i class="fa-solid fa-hourglass-half"></i>Próximos 7 dias</div><div class="stat-value">' + prox.length + '</div><div class="stat-sub">' +
        (prox.length ? '<button class="pc-link" onclick="PC.proximos()">colocar na fila</button>' : 'ninguém nesta semana') + '</div></div>';
  }

  function renderLista() {
    var el = document.getElementById('pcLista');
    var ac = document.getElementById('pcListaAcoes');
    var tit = document.getElementById('pcListaTit');

    if (!lista().length) {
      tit.textContent = 'Clientes';
      ac.innerHTML = '';
      el.innerHTML = '<div class="empty-state pc-vazio"><i class="fa-solid fa-address-book"></i>' +
        '<p>Ainda não tem nenhum cliente cadastrado.</p>' +
        '<button class="btn btn-primary" onclick="PC.carregarPlanilha()"><i class="fa-solid fa-file-excel"></i>Carregar planilha de aniversários (' + ((window.PC_SEED || []).length) + ' clientes)</button>' +
        '<button class="btn btn-ghost btn-sm" onclick="PC.novoCliente()">ou cadastrar um por um</button></div>';
      return;
    }

    var l = filtrados();
    var naFila = {}; fila().forEach(function (p) { if (p.clienteId) naFila[p.clienteId] = 1; });
    tit.textContent = ui.tipo === 'aniv' ? (ui.mes ? 'Aniversariantes de ' + MES[ui.mes - 1] : 'Aniversariantes do ano') : 'Clientes';
    ac.innerHTML = '<span class="pc-conta">' + l.length + '</span>' +
      (l.length && ui.tipo === 'aniv' ? '<button class="btn btn-ghost btn-sm" onclick="PC.emailTodos()" title="E-mail de aniversário para os clientes desta lista"><i class="fa-solid fa-envelopes-bulk"></i>E-mail para todos</button>' : '') +
      (l.length ? '<button class="btn btn-ghost btn-sm" onclick="PC.todos()" title="Coloca todos da lista na fila"><i class="fa-solid fa-layer-group"></i>Todos na fila</button>' : '');

    if (!l.length) {
      el.innerHTML = '<div class="pc-nada">' + (ui.busca ? 'Nada encontrado para “' + esc(ui.busca) + '”.' : 'Ninguém neste mês.') + '</div>';
      return;
    }
    el.innerHTML = l.map(function (c) {
      var d = ui.tipo === 'aniv' ? diasAte(c) : 999;
      var quando = d === 0 ? '<span class="badge badge-magenta">hoje 🎉</span>' : (d <= 7 ? '<span class="badge badge-orange">em ' + d + ' dia' + (d > 1 ? 's' : '') + '</span>' : '');
      var data = c.mes ? '<div class="pc-data"><b>' + String(c.dia).padStart(2, '0') + '</b><span>' + MES3[c.mes - 1] + '</span></div>'
                       : '<div class="pc-data pc-sem"><i class="fa-solid fa-building"></i></div>';
      var feito = geradoEsteAno(c, ui.tipo) ? '<span class="badge badge-green" title="Último protocolo: ' + dataBr(c[ui.tipo === 'entrega' ? 'ultimaEntrega' : 'ultimoAniv']) + '"><i class="fa-solid fa-check"></i> gerado</span>' : '';
      return '<div class="pc-cli' + (naFila[c.id] ? ' on' : '') + '" onclick="PC.clicar(\'' + esc(c.id) + '\')">' +
        data +
        '<div class="pc-cli-txt"><div class="pc-cli-nome">' + esc(c.name) + (c.agencia ? ' <span>· ' + esc(c.agencia) + '</span>' : '') + '</div>' +
          '<div class="pc-cli-end">' + (c.endereco ? esc(c.endereco) : '<i>sem endereço</i>') + '</div></div>' +
        '<div class="pc-cli-tags">' + quando +
          (ui.tipo === 'aniv' && c.material ? '<span class="badge ' + (temPresente(c) ? 'badge-magenta' : 'badge-gray') + '">' + (temPresente(c) ? '<i class="fa-solid fa-gift"></i> ' : '') + esc(c.material) + '</span>' : '') +
          (c.vendedor ? '<span class="badge badge-blue">' + esc(c.vendedor) + '</span>' : '') + feito + '</div>' +
        '<button class="pc-lapis" onclick="event.stopPropagation();PC.editarCliente(\'' + esc(c.id) + '\')" title="Editar cadastro"><i class="fa-solid fa-pen"></i></button>' +
        (ui.tipo === 'aniv' ? botaoEmail(c) : '<span></span>') +
        '<span class="pc-check"><i class="fa-solid ' + (naFila[c.id] ? 'fa-circle-check' : 'fa-circle-plus') + '"></i></span>' +
      '</div>';
    }).join('');
  }

  // depois de abrir/enviar o e-mail: grava a data (e o e-mail novo, se digitado) no cadastro
  function aoMandarEmail(c, up) {
    try { firebaseUpdate(COLN, c.id, up); } catch (e) {}
    clearTimeout(ui._tm); ui._tm = setTimeout(function () { renderTopo(); renderLista(); }, 120);
  }

  // botão ✉ do e-mail de aniversário (fica verde depois de mandado no ano)
  function botaoEmail(c) {
    var feito = c.ultimoEmailAniv && c.ultimoEmailAniv.slice(0, 4) === anoAtual();
    var tit = feito ? 'E-mail de aniversário mandado em ' + dataBr(c.ultimoEmailAniv) + ' · abrir de novo'
                    : 'E-mail de aniversário' + (c.email ? ' para ' + c.email : ' (sem e-mail no cadastro)');
    return '<button class="pc-mail' + (feito ? ' feito' : '') + (c.email ? '' : ' sem') + '" onclick="event.stopPropagation();PC.email(\'' + esc(c.id) + '\')" title="' + esc(tit) + '">' +
      '<i class="fa-solid ' + (feito ? 'fa-envelope-circle-check' : 'fa-envelope') + '"></i></button>';
  }

  // ---------- fila ----------
  function protocoloDe(c) {
    var p = { uid: genId(), clienteId: c ? c.id : '', data: hojeIso(), a: '', ac: '', end: '', bol: '', material: '' };
    if (c) {
      p.a = c.agencia || c.name || '';
      p.ac = c.agencia ? (c.name || '') : '';
      p.end = c.endereco || '';
      p.material = c.material || '';
    }
    return p;
  }

  function renderFila() {
    var el = document.getElementById('pcFila');
    var f = fila();
    document.getElementById('pcFilaTit').textContent = (ui.tipo === 'aniv' ? 'Protocolos de aniversário' : 'Recibos de entrega') + (f.length ? ' (' + f.length + ')' : '');
    if (!f.length) {
      el.innerHTML = '<div class="pc-fila-vazia"><div class="pc-mini pc-mini-fant">' + folha(protocoloDe(null), ui.tipo) + '</div>' +
        '<p>Clique num cliente da lista para gerar o protocolo dele.<br>Pode escolher vários e imprimir tudo de uma vez — sai uma folha por protocolo.</p></div>';
      return;
    }
    var cp = m().campo;
    el.innerHTML = f.map(function (p, i) {
      var c = p.clienteId ? porId(p.clienteId) : null;
      var campo = function (k, rot, tipo, larg) {
        return '<div class="form-group' + (larg ? ' pc-larg' : '') + '"><label class="form-label">' + rot + '</label>' +
          '<input class="form-control" data-uid="' + p.uid + '" data-k="' + k + '" type="' + (tipo || 'text') + '" value="' + esc(p[k]) + '"' +
          (k === 'material' ? ' list="pcDlMat"' : '') + '></div>';
      };
      return '<div class="pc-item" id="pcIt_' + p.uid + '">' +
        '<div class="pc-item-topo"><span class="pc-num">#' + (i + 1) + '</span><b>' + esc(c ? c.name : 'Protocolo em branco') + '</b>' +
          (c && c.vendedor ? '<span class="pc-vend">vendedor: ' + esc(c.vendedor) + '</span>' : '') +
          '<button class="pc-tirar" onclick="PC.tirar(\'' + p.uid + '\')" title="Tirar da fila"><i class="fa-solid fa-xmark"></i></button></div>' +
        '<div class="pc-item-corpo"><div class="pc-campos">' +
          campo('a', 'À', '', true) + campo('ac', 'A/c', '', true) + campo('end', 'Endereço', '', true) +
          campo(cp.k, cp.rot) + campo('data', 'Data', 'date') +
        '</div><div class="pc-mini" title="Prévia da folha (metade esquerda)" onclick="PC.ampliar(\'' + p.uid + '\')" id="pcMini_' + p.uid + '">' + folha(p, ui.tipo) + '</div></div>' +
      '</div>';
    }).join('');
  }

  function aoDigitar(e) {
    var t = e.target; if (!t || !t.dataset || !t.dataset.uid) return;
    var p = fila().find(function (x) { return x.uid === t.dataset.uid; }); if (!p) return;
    p[t.dataset.k] = t.value;
    var mini = document.getElementById('pcMini_' + p.uid);
    if (mini) mini.innerHTML = folha(p, ui.tipo);
  }

  // ---------- a folha (mesmo desenho na prévia, na impressão e no ampliar) ----------
  function folha(p, tipo) {
    var md = MODELO[tipo], v = function (s) { return s ? esc(s) : '&nbsp;'; };
    var extra = tipo === 'entrega' ? p.bol : p.material;
    return '<div class="pc-folha"><div class="protocolo-conteudo">' +
      '<div class="logo-wrap"><img src="' + (window.PC_LOGO || '') + '" alt="Impresul"></div>' +
      '<div class="titulo-recibo">' + md.titulo + '</div>' +
      '<p class="intro-texto">' + esc(md.intro) + '</p>' +
      '<div class="dest-row"><span class="dest-label">À:</span><span class="dest-value sem-linha">' + v(p.a) + '</span></div>' +
      '<div class="dest-row"><span class="dest-label">A/c:</span><span class="dest-value sem-linha">' + v(p.ac) + '</span></div>' +
      '<div class="dest-row"><span class="dest-label">Endereço:</span><span class="dest-value sem-linha">' + v(p.end) + '</span></div>' +
      '<div class="rodape">' +
        '<div class="dest-row"><span class="dest-label">' + md.campo.rot + ':</span><span class="dest-value">' + v(extra) + '</span></div>' +
        '<div class="dest-row"><span class="dest-label">Data:</span><span class="dest-value">' + v(dataBr(p.data)) + '</span></div>' +
        '<div class="assinatura-linha"></div>' +
        '<div class="assinatura-rot">Assinatura</div>' +
      '</div></div><div class="metade-vazia"></div></div>';
  }

  // CSS da folha, copiado do PROTOCOLO.html. "u" é a unidade: px na tela, pt no papel
  // (A4 deitado = 842 × 595 pt, a mesma medida da prévia em px → sai idêntico).
  function cssFolha(u, raiz) {
    var r = raiz || '';
    var x = function (n) { return n + u; };
    return r + ' .pc-folha{background:#fff;width:' + x(842) + ';height:' + x(594) + ';display:flex;overflow:hidden;font-family:Lato,Arial,sans-serif;color:#1a1a1a;text-align:left}' +
      r + ' .pc-folha *{box-sizing:border-box;margin:0;padding:0}' +
      r + ' .protocolo-conteudo{width:50%;height:100%;padding:' + x(45) + ' ' + x(60) + ';display:flex;flex-direction:column}' +
      r + ' .metade-vazia{width:50%}' +
      r + ' .logo-wrap{text-align:center;margin-bottom:' + x(10) + '}' +
      r + ' .logo-wrap img{height:' + x(70) + ';object-fit:contain}' +
      r + ' .titulo-recibo{font-size:' + x(22) + ';font-weight:700;margin-bottom:' + x(25) + ';text-align:center;color:#1a1a1a}' +
      r + ' .intro-texto{font-size:' + x(14) + ';margin-bottom:' + x(25) + ';line-height:1.5;color:#333}' +
      r + ' .dest-row{display:flex;align-items:flex-end;gap:' + x(10) + ';margin-bottom:' + x(15) + '}' +
      r + ' .dest-label{font-size:' + x(15) + ';font-weight:700;white-space:nowrap;color:#000}' +
      r + ' .dest-value{border-bottom:1px solid #bbb;flex:1;min-height:' + x(22) + ';font-size:' + x(14) + ';color:#000;line-height:1.35}' +
      r + ' .dest-value.sem-linha{border-bottom:none}' +
      r + ' .rodape{margin-top:auto;padding-bottom:' + x(10) + '}' +
      r + ' .assinatura-linha{border-bottom:1.5px solid #000;width:' + x(220) + ';margin:' + x(40) + ' auto ' + x(8) + '}' +
      r + ' .assinatura-rot{text-align:center;font-size:' + x(12) + ';color:#555}';
  }
  (function injetarCss() {
    var s = document.createElement('style');
    s.id = 'pcFolhaCss';
    s.textContent = '@import url("https://fonts.googleapis.com/css2?family=Lato:wght@400;700&display=swap");' + cssFolha('px', '.pc-mini') + cssFolha('px', '.pc-zoom');
    (document.head || document.documentElement).appendChild(s);
  })();

  // ---------- imprimir ----------
  function validar() {
    if (!fila().length) { showToast('Clique em pelo menos um cliente para gerar o protocolo', 'warning'); return false; }
    return true;
  }

  function imprimir() {
    if (!validar()) return;
    var t = ui.tipo, f = fila().slice();
    var doc = '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>' + MODELO[t].titulo + '</title>' +
      '<link href="https://fonts.googleapis.com/css2?family=Lato:wght@400;700&display=swap" rel="stylesheet">' +
      '<style>@page{size:A4 landscape;margin:0}*{box-sizing:border-box;margin:0;padding:0}' +
      'html,body{background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
      '.pagina{page-break-after:always;break-after:page}.pagina:last-child{page-break-after:auto;break-after:auto}' +
      cssFolha('pt', '') + '</style></head><body>' +
      f.map(function (p) { return '<div class="pagina">' + folha(p, t) + '</div>'; }).join('') + '</body></html>';

    var velho = document.getElementById('pcPrintFrame'); if (velho) velho.remove();
    var fr = document.createElement('iframe');
    fr.id = 'pcPrintFrame';
    fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(fr);
    var d = fr.contentWindow.document;
    d.open(); d.write(doc); d.close();
    var foi = false;
    var mandar = function () {
      if (foi) return; foi = true;
      try { fr.contentWindow.focus(); fr.contentWindow.print(); marcarGerados(t, f); }
      catch (e) { showToast('Não consegui abrir a impressão', 'error'); }
    };
    fr.onload = function () {
      try {
        var imgs = [].slice.call(fr.contentDocument.images).map(function (im) { return im.complete ? Promise.resolve() : new Promise(function (ok) { im.onload = im.onerror = ok; }); });
        Promise.all(imgs.concat([fr.contentDocument.fonts && fr.contentDocument.fonts.ready ? fr.contentDocument.fonts.ready : Promise.resolve()]))
          .then(function () { setTimeout(mandar, 150); });
      } catch (e) { setTimeout(mandar, 400); }
    };
    setTimeout(mandar, 2500); // garantia se a fonte demorar
  }

  // ---------- PDF (mesmas posições do PROTOCOLO.html) ----------
  function carregarJsPdf() {
    if (window.jspdf) return Promise.resolve();
    return new Promise(function (ok, erro) {
      var s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
      s.onload = ok; s.onerror = erro; document.head.appendChild(s);
    });
  }

  function pdf() {
    if (!validar()) return;
    var t = ui.tipo, f = fila().slice(), md = MODELO[t];
    var btn = document.getElementById('pcBtnPdf');
    var txtBtn = btn.innerHTML;
    btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>Gerando…';
    carregarJsPdf().then(function () {
      var doc = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
      var metadeW = 841.89 / 2, centroX = metadeW / 2;
      var logoW = 170, logoH = Math.round(logoW * (window.PC_LOGO_PROP || 0.376));
      f.forEach(function (p, i) {
        if (i > 0) doc.addPage();
        try { doc.addImage(window.PC_LOGO, 'PNG', centroX - logoW / 2, 40 + (64 - logoH) / 2, logoW, logoH); } catch (e) { console.error('logo', e); }
        doc.setTextColor(0);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(20);
        doc.text(md.titulo, centroX, 130, { align: 'center' });
        doc.setFontSize(12); doc.setFont('helvetica', 'normal');
        doc.text(doc.splitTextToSize(md.intro, metadeW - 120), 60, 170, { lineHeightFactor: 1.4 });

        var linha = function (rot, valor, y, comLinha) {
          doc.setFont('helvetica', 'bold'); doc.text(rot, 60, y);
          doc.setFont('helvetica', 'normal');
          var partes = doc.splitTextToSize(valor || '', metadeW - 60 - 120);
          doc.text(partes, 120, y);
          if (comLinha) { doc.setDrawColor(180); doc.setLineWidth(1); doc.line(120, y + 3, metadeW - 60, y + 3); }
          return partes.length;
        };
        var y = 230;
        y += 35 + (linha('À:', p.a, y, false) - 1) * 14;
        y += 35 + (linha('A/c:', p.ac, y, false) - 1) * 14;
        linha('End.:', p.end, y, false);

        linha(md.campo.pdf, t === 'entrega' ? p.bol : p.material, 460, true);
        linha('Data:', dataBr(p.data), 495, true);

        doc.setDrawColor(0); doc.setLineWidth(1.2);
        doc.line(centroX - 100, 545, centroX + 100, 545);
        doc.setFontSize(10);
        doc.text('Assinatura', centroX, 560, { align: 'center' });
      });
      doc.save(md.arquivo);
      marcarGerados(t, f);
    }).catch(function () {
      showToast('Não consegui carregar o gerador de PDF. Confira a internet ou use Imprimir → Salvar como PDF.', 'error');
    }).then(function () { btn.disabled = false; btn.innerHTML = txtBtn; });
  }

  // grava no cadastro a data do último protocolo (mostra o selo "gerado" na lista)
  function marcarGerados(tipo, f) {
    // grava tudo num lote só e deixa UMA linha no Registro (e não uma por cliente)
    var k = tipo === 'entrega' ? 'ultimaEntrega' : 'ultimoAniv', h = hojeIso(), vistos = {}, alvo = [];
    f.forEach(function (p) {
      var c = p.clienteId && porId(p.clienteId);
      if (!c || vistos[c.id]) return;
      vistos[c.id] = 1; c[k] = h; alvo.push(c);
    });
    if (!alvo.length) return;
    try { auditRegistrar(COLN, { id: 'protocolos-' + h, name: alvo.length + ' ' + (tipo === 'entrega' ? 'recibo(s) de entrega' : 'protocolo(s) de aniversário') + ' gerado(s)' }, 'criou', []); } catch (e) {}
    if (semFirebase()) { if (typeof save === 'function') save(); }
    else {
      var b = fdb.batch(), agora = Date.now(), quem = (typeof authNome === 'function') ? authNome() : '';
      alvo.forEach(function (c) { var up = { __updatedAt: agora, __updatedBy: quem }; up[k] = h; b.set(COL(COLN).doc(c.id), up, { merge: true }); });
      b.commit().catch(function (e) { console.warn('[Protocolos] marcar gerados', e); });
    }
    setTimeout(function () { renderTopo(); renderLista(); }, 60);
  }

  // ---------- ampliar a prévia ----------
  function ampliar(uid) {
    var p = fila().find(function (x) { return x.uid === uid; }); if (!p) return;
    var ov = document.createElement('div');
    ov.className = 'pc-zoom';
    var esc2 = Math.min(1.3, (window.innerHeight - 60) / 594, (window.innerWidth - 40) / 421);
    ov.innerHTML = '<div class="pc-zoom-folha" style="width:' + Math.round(421 * esc2) + 'px;height:' + Math.round(594 * esc2) + 'px">' +
      '<div style="transform:scale(' + esc2 + ');transform-origin:0 0">' + folha(p, ui.tipo) + '</div></div>' +
      '<button class="pc-zoom-x" title="Fechar"><i class="fa-solid fa-xmark"></i></button>';
    ov.addEventListener('click', function () { ov.remove(); });
    document.body.appendChild(ov);
  }

  // ---------- cadastro ----------
  function preencherListas() {
    var uniq = function (k) { var v = {}; lista().forEach(function (c) { if (c[k]) v[c[k]] = 1; }); return Object.keys(v).sort(function (a, b) { return a.localeCompare(b, 'pt-BR'); }); };
    var opt = function (arr) { return arr.map(function (s) { return '<option value="' + esc(s) + '">'; }).join(''); };
    document.getElementById('pcDlAg').innerHTML = opt(uniq('agencia'));
    var mats = uniq('material'); ['Cartão', 'Cartão + Presente'].forEach(function (s) { if (mats.indexOf(s) === -1) mats.unshift(s); });
    document.getElementById('pcDlMat').innerHTML = opt(mats);
    document.getElementById('pcDlVend').innerHTML = opt(uniq('vendedor'));
  }

  function abrirCliente(c) {
    montar();
    preencherListas();
    var s = function (k, v) { document.getElementById('pcM_' + k).value = v == null ? '' : v; };
    s('id', c ? c.id : ''); s('name', c && c.name); s('agencia', c && c.agencia); s('endereco', c && c.endereco);
    s('dia', c && c.dia ? c.dia : ''); s('mes', c && c.mes ? c.mes : (c ? '' : (ui.tipo === 'aniv' && ui.mes ? ui.mes : '')));
    s('material', c ? c.material : 'Cartão'); s('vendedor', c && c.vendedor); s('email', c && c.email); s('obs', c && c.obs);
    document.getElementById('pcM_tit').textContent = c ? 'Editar cliente' : 'Novo cliente';
    document.getElementById('pcM_del').style.display = c ? '' : 'none';
    openModal('protClienteModal');
    setTimeout(function () { document.getElementById('pcM_name').focus(); }, 60);
  }

  function salvarCliente() {
    var g = function (k) { return document.getElementById('pcM_' + k).value.trim(); };
    var nome = g('name');
    if (!nome) { showToast('Coloque o nome do cliente', 'error'); document.getElementById('pcM_name').focus(); return; }
    var mes = parseInt(g('mes'), 10) || 0, dia = parseInt(g('dia'), 10) || 0;
    if ((mes && !dia) || (dia && !mes)) { showToast('Para o aniversário, preencha dia e mês (ou deixe os dois vazios)', 'error'); return; }
    if (dia && (dia < 1 || dia > new Date(2024, mes, 0).getDate())) { showToast('Esse dia não existe em ' + MES[mes - 1], 'error'); return; }
    var id = g('id'), antigo = id ? porId(id) : null;
    var item = Object.assign({}, antigo || { id: genId() }, {
      name: nome, agencia: g('agencia'), endereco: g('endereco'), mes: mes, dia: dia,
      material: g('material'), vendedor: g('vendedor'), email: g('email'), obs: g('obs')
    });
    firebaseCreate(COLN, item);
    closeModal('protClienteModal');
    showToast(antigo ? 'Cadastro atualizado' : 'Cliente "' + nome + '" cadastrado', 'success');
    setTimeout(render, semFirebase() ? 30 : 400);
  }

  function excluirCliente() {
    var id = document.getElementById('pcM_id').value; var c = porId(id);
    if (!c || !confirm('Excluir "' + c.name + '" da lista de clientes?')) return;
    firebaseDelete(COLN, id);
    ['entrega', 'aniv'].forEach(function (t) { ui.fila[t] = ui.fila[t].filter(function (p) { return p.clienteId !== id; }); });
    closeModal('protClienteModal');
    showToast('Cliente excluído', 'success');
    setTimeout(render, 30);
  }

  // carrega a planilha embutida; ids fixos → rodar de novo só acrescenta quem falta
  function carregarPlanilha() {
    var seed = window.PC_SEED || [];
    var existe = {}; lista().forEach(function (c) { existe[c.id] = 1; });
    var novos = seed.filter(function (c) { return !existe[c.id]; });
    if (!novos.length) { showToast('Todos os clientes da planilha já estão na lista', 'info'); return; }
    if (!confirm('Carregar ' + novos.length + ' clientes da planilha de aniversários?')) return;
    var agora = Date.now(), quem = (typeof authNome === 'function') ? authNome() : '';
    var docs = novos.map(function (c, i) {
      return Object.assign({}, c, { __createdAt: agora - i, __updatedAt: agora, __createdBy: quem, __updatedBy: quem });
    });
    var fim = function () {
      try { auditRegistrar(COLN, { id: 'planilha', name: 'Planilha de aniversários (' + docs.length + ' clientes)' }, 'criou', []); } catch (e) {}
      showToast(docs.length + ' clientes carregados', 'success');
      setTimeout(render, 60);
    };
    if (semFirebase()) {
      DB[COLN] = docs.concat(lista());
      if (typeof save === 'function') save();
      fim(); return;
    }
    // em lotes de 400 (o Firestore aceita até 500 por lote)
    var lotes = [];
    for (var i = 0; i < docs.length; i += 400) lotes.push(docs.slice(i, i + 400));
    showToast('Carregando clientes…', 'info');
    Promise.all(lotes.map(function (lt) {
      var b = fdb.batch();
      lt.forEach(function (d) { b.set(COL(COLN).doc(d.id), d); });
      return b.commit();
    })).then(fim).catch(function (e) {
      console.error('[Protocolos] planilha', e);
      showToast('⚠️ Não consegui salvar a planilha: ' + (e.code === 'permission-denied' ? 'sem permissão — faça login de novo' : e.message), 'error');
    });
  }

  // ---------- ações ----------
  function adicionar(c) { fila().push(protocoloDe(c)); }
  function clicar(id) {
    var c = porId(id); if (!c) return;
    var f = fila(), i = f.findIndex(function (p) { return p.clienteId === id; });
    if (i >= 0) f.splice(i, 1); else adicionar(c);
    renderLista(); renderFila();
    if (i < 0 && window.matchMedia('(max-width:1100px)').matches) {
      var it = document.getElementById('pcIt_' + fila()[fila().length - 1].uid);
      if (it) it.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  window.PC = {
    render: render,
    tipo: function (t) { ui.tipo = t; render(); },
    mes: function (k) { ui.mes = k; render(); },
    buscar: function (t) { ui.busca = t; clearTimeout(ui._t); ui._t = setTimeout(function () { renderLista(); }, 150); },
    clicar: clicar,
    todos: function () {
      var ja = {}; fila().forEach(function (p) { if (p.clienteId) ja[p.clienteId] = 1; });
      var n = 0; filtrados().forEach(function (c) { if (!ja[c.id]) { adicionar(c); n++; } });
      showToast(n ? n + ' protocolo(s) na fila' : 'Todos já estavam na fila', n ? 'success' : 'info');
      renderLista(); renderFila();
    },
    proximos: function () {
      var ja = {}; ui.fila.aniv.forEach(function (p) { if (p.clienteId) ja[p.clienteId] = 1; });
      lista().filter(function (c) { return diasAte(c) <= 7 && !ja[c.id]; })
        .sort(function (a, b) { return diasAte(a) - diasAte(b); })
        .forEach(function (c) { ui.fila.aniv.push(protocoloDe(c)); });
      render();
    },
    tirar: function (uid) { ui.fila[ui.tipo] = fila().filter(function (p) { return p.uid !== uid; }); renderLista(); renderFila(); },
    limpar: function () { if (fila().length && confirm('Tirar todos os protocolos da fila?')) { ui.fila[ui.tipo] = []; renderLista(); renderFila(); } },
    emBranco: function () { montar(); adicionar(null); renderFila(); renderLista(); },
    imprimir: imprimir, pdf: pdf, ampliar: ampliar,
    novoCliente: function () { abrirCliente(null); },
    editarCliente: function (id) { abrirCliente(porId(id)); },
    email: function (id) {
      var c = porId(id);
      if (!c) return;
      if (!window.PC_EMAIL) { showToast('Falta carregar o arquivo protocolos-email.js', 'error'); return; }
      window.PC_EMAIL.abrir([c], aoMandarEmail, { modo: 'um' });
    },
    emailTodos: function () {
      if (!window.PC_EMAIL) { showToast('Falta carregar o arquivo protocolos-email.js', 'error'); return; }
      var l = filtrados();
      if (!l.length) { showToast('Ninguém nesta lista', 'info'); return; }
      window.PC_EMAIL.abrir(l, aoMandarEmail, { modo: 'lote' });
    },
    salvarCliente: salvarCliente, excluirCliente: excluirCliente,
    carregarPlanilha: carregarPlanilha
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar);
  else montar();
})();
