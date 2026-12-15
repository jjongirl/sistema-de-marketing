/* ============================================================
   ABAS "CREATIVE STUDIO" E "CONVERSOR DE ARQUIVOS"
   ------------------------------------------------------------
   Cada ferramenta fica na própria pasta (studio/ e conversor/) e
   abre em um quadro dentro da aba. O quadro só é criado na
   primeira visita e continua vivo ao trocar de aba, então nada
   do que estava aberto se perde.
   As cores chegam pela ponte-tema.js.
============================================================ */
(function () {
  var ABAS = {
    studio:    { url: 'studio/index.html',    nome: 'Creative Studio' },
    conversor: { url: 'conversor/index.html', nome: 'Conversor de arquivos' }
  };
  function sec(p) { return document.getElementById('page-' + p); }

  function altura() {
    Object.keys(ABAS).forEach(function (p) {
      var s = sec(p); if (!s || !s.classList.contains('active')) return;
      if (s.classList.contains('est-cheia')) { s.style.height = ''; return; }
      var topo = s.getBoundingClientRect().top + window.scrollY;
      s.style.height = 'calc(100dvh - ' + Math.max(0, Math.round(topo)) + 'px)';
    });
  }

  function render(p) {
    var s = sec(p), a = ABAS[p]; if (!s || !a) return;
    if (location.protocol === 'file:') {   // aberto direto da pasta: o navegador bloqueia as ferramentas
      s.innerHTML = '<div class="est-aviso"><div class="card"><div class="section-title">' + a.nome + ' só abre no endereço do sistema</div>' +
        '<p>Você abriu o sistema direto de uma pasta do computador, e assim o navegador bloqueia esta ferramenta. ' +
        'Publique os arquivos (GitHub e Vercel) e entre pelo endereço do site.</p></div></div>';
      return;
    }
    if (!s.querySelector('iframe')) {
      s.innerHTML = '<div class="est-carregando"><i class="fa-solid fa-circle-notch fa-spin"></i>Abrindo ' + a.nome + '…</div>';
      var f = document.createElement('iframe');
      f.title = a.nome; f.allow = 'clipboard-read; clipboard-write; fullscreen'; f.src = a.url;
      f.addEventListener('load', function () { var c = s.querySelector('.est-carregando'); if (c) c.remove(); f.classList.add('on'); });
      s.appendChild(f);
    }
    window.scrollTo(0, 0); altura();
  }

  // Creative Studio ocupando a janela toda, sem menu nem topo
  function tela(ligar) {
    var s = sec('studio'); if (!s) return false;
    var on = ligar === undefined ? !s.classList.contains('est-cheia') : !!ligar;
    s.classList.toggle('est-cheia', on); document.documentElement.classList.toggle('est-sem-rolagem', on); altura();
    return on;
  }

  window.addEventListener('resize', altura);
  new MutationObserver(function () { requestAnimationFrame(altura); }).observe(document.documentElement, { attributes: true });
  window.EST = { render: render, tela: tela };
})();
