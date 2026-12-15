/* ============================================================
   PONTE DE TEMA — Creative Studio e Conversor de arquivos
   ------------------------------------------------------------
   As duas ferramentas abrem dentro do sistema, cada uma em um
   quadro próprio. Este arquivo lê as cores, letras e cantos que
   estão valendo no painel Aparência e repassa para elas. Mudou a
   aparência (ou o claro/escuro), as ferramentas mudam na hora.
============================================================ */
(function () {
  var pai = null, root = document.documentElement;
  try { if (window.parent !== window && window.parent.document.getElementById('page-conversor')) pai = window.parent; } catch (e) {}
  if (!pai) {                                       // só funciona dentro do sistema, depois do login
    if (location.protocol !== 'file:') location.replace('../index.html');
    return;
  }

  var pd = pai.document, praiz = pd.documentElement, amostra = null;
  var tela = document.createElement('canvas'); tela.width = tela.height = 1;
  var cx = tela.getContext('2d', { willReadFrequently: true });

  function medir(valor) {                           // qualquer cor do CSS → [r,g,b,a]
    amostra.style.backgroundColor = ''; amostra.style.backgroundColor = valor;
    cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = pai.getComputedStyle(amostra).backgroundColor; cx.fillRect(0, 0, 1, 1);
    var d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255];
  }
  function sobre(c, base) { return [0, 1, 2].map(function (i) { return c[i] * c[3] + base[i] * (1 - c[3]); }); }
  function mistura(a, b, t) { return a.map(function (v, i) { return v * t + b[i] * (1 - t); }); }
  function lum(c) { var l = c.map(function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * l[0] + .7152 * l[1] + .0722 * l[2]; }
  function contraste(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
  function legivel(c, fundo, alvo) {                 // aproxima do preto/branco até dar para ler
    var ponta = lum(fundo) > .35 ? [0, 0, 0] : [255, 255, 255], r = c;
    for (var t = 1; t >= 0 && contraste(r, fundo) < alvo; t -= .05) r = mistura(c, ponta, t);
    return r;
  }
  function rgb(c) { return 'rgb(' + c.map(Math.round).join(',') + ')'; }

  function aplicar() {
    if (!pd.body) return;
    if (!amostra) { amostra = pd.createElement('i'); amostra.setAttribute('aria-hidden', 'true'); amostra.style.cssText = 'position:absolute;width:0;height:0;visibility:hidden;transition:none'; }
    if (!amostra.isConnected) pd.body.appendChild(amostra);
    var est = pai.getComputedStyle(praiz), v = function (n) { return est.getPropertyValue(n).trim(); };
    var escuro = praiz.getAttribute('data-theme') !== 'light', chao = escuro ? [16, 17, 20] : [255, 255, 255];
    var base = sobre(medir('var(--bg-base)'), chao), card = sobre(medir('var(--bg-card)'), base), noCard = function (n) { return sobre(medir('var(' + n + ')'), card); };
    var tinta = legivel(noCard('--text-primary'), card, 7), acc = noCard('--accent-blue'), on = v('--on-accent') ? noCard('--on-accent') : [255, 255, 255];
    var cores = {
      base: base, card: card, tinta: tinta,
      tinta2: legivel(noCard('--text-secondary'), card, 5.5), tinta3: legivel(noCard('--text-muted'), card, 4.6),
      suave: mistura(tinta, card, .06), suave2: mistura(tinta, card, .12), linha: mistura(tinta, card, .15), tela: mistura(tinta, base, .07),
      acento: acc, no: on, 'acento-texto': legivel(acc, card, 4.6), 'acento-suave': mistura(acc, card, escuro ? .24 : .13),
      erro: legivel(noCard('--accent-red'), card, 4.6), ok: legivel(noCard('--accent-green'), card, 4.6)
    };
    for (var k in cores) root.style.setProperty('--s-' + k, rgb(cores[k]));
    root.style.setProperty('--s-destaque', v('--feat1-bg') || rgb(acc));
    root.style.setProperty('--s-destaque-no', v('--feat1-bg') ? (v('--feat1-fg') || '#fff') : rgb(on));
    var raio = parseFloat(v('--radius-md')); root.style.setProperty('--rk', isNaN(raio) ? 1 : Math.min(2, raio / 10));
    root.style.setProperty('--s-raio', v('--radius-lg') || '14px');
    root.style.setProperty('--s-fonte', v('--font-main') || 'sans-serif');
    var pg = pd.getElementById('page-tarefas'); if (pg) root.style.setProperty('--s-margem', pai.getComputedStyle(pg).paddingLeft);
    var t = pd.querySelector('#page-tarefas .section-title');
    if (t) { var e = pai.getComputedStyle(t); root.style.setProperty('--s-titulo', e.fontFamily); root.style.setProperty('--s-titulo-peso', e.fontWeight); root.style.setProperty('--s-titulo-tam', e.fontSize); root.style.setProperty('--s-titulo-esp', e.letterSpacing === 'normal' ? '0' : (parseFloat(e.letterSpacing) / parseFloat(e.fontSize)).toFixed(3) + 'em'); }
    root.setAttribute('data-sistema', escuro ? 'dark' : 'light');
    window.dispatchEvent(new Event('tema-sistema'));
  }
  // as mesmas letras do sistema (Google Fonts), sem repetir endereços aqui
  (function letras() {
    var urls = {};
    [].forEach.call(pd.styleSheets, function (f) {
      if (/fonts\.googleapis/.test(f.href || '')) { urls[f.href] = 1; return; }
      try { [].forEach.call(f.cssRules, function (r) { if (r.type === 3 && /fonts\.googleapis/.test(r.href)) urls[r.href] = 1; }); } catch (e) {}
    });
    Object.keys(urls).forEach(function (u) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = u; document.head.appendChild(l); });
  })();

  aplicar();
  var vez = 0, pedir = function () { cancelAnimationFrame(vez); vez = requestAnimationFrame(aplicar); };
  new MutationObserver(pedir).observe(praiz, { attributes: true });

  window.SISTEMA = {
    // crachá do login do sistema: prova para a função da Vercel que a pessoa é da equipe
    token: function () { try { var u = pai.firebase.auth().currentUser; return u ? u.getIdToken() : Promise.resolve(''); } catch (e) { return Promise.resolve(''); } },
    telaCheia: function (ligar) { return pai.EST ? pai.EST.tela(ligar) : false; }
  };
})();
