/* Forja de Heróis — página inicial, navegação e partida do app. */
window.APP = window.APP || {};
(function (A, D) {
  'use strict';
  const h = A.h;

  /* Onde os dados estão. qual = 'fichas' | 'mesas'; sem qual, segue a tela aberta. */
  A.statusTexto = function (qual) {
    const mesas = qual ? qual === 'mesas' : /^#mesa/.test(location.hash);
    const email = A.armazem.modo() === 'nuvem';      /* conta de e-mail e senha (fora do Claude) */
    switch (mesas ? A.mesas.estado() : A.store.estado) {
      case 'nuvem':
        if (email) return mesas ? 'Mesas salvas na sua conta. Só você vê.' : 'Salvas na sua conta: aparecem em qualquer aparelho em que você entrar. Só você vê.';
        return mesas ? 'Mesas salvas na sua conta do Claude. Só você vê.' : 'Salvas na sua conta do Claude. Só você vê estas fichas.';
      case 'conectando': return 'Conectando à sua conta…';
      case 'lento': return 'Sua conta ainda não respondeu; mostrando a cópia deste navegador.';
      case 'erro': return 'Não deu para falar com sua conta. As ' + (mesas ? 'mesas' : 'fichas') + ' estão salvas neste navegador.';
      case 'offline': return 'Sem internet: o que você muda fica neste aparelho e sobe para a conta quando a conexão voltar.';
      case 'sessao': return 'Sua sessão terminou: entre de novo (botão de conta, no topo) para sincronizar. Até lá, as mudanças ficam neste aparelho.';
      case 'somente-leitura': return 'Sem permissão para salvar na conta: mudanças ficam neste navegador.';
      default:
        if (A.nuvem && A.nuvem.configurada() && A.armazem.modo() === 'local') return (mesas ? 'Mesas salvas' : 'Salvas') + ' só neste navegador. Entre numa conta (no topo) para levar para outros aparelhos.';
        return mesas ? 'Mesas salvas neste navegador.' : 'Salvas neste navegador.';
    }
  };

  A.iniciarCriacao = function () {
    const r = A.rascunho.ler();
    const temRascunho = r && (r.p.nome.trim() || r.p.niveis.length || r.p.especie);
    const comecar = () => { A.novaFicha(); if (location.hash === '#criar') A.render(); else location.hash = '#criar'; };
    if (!temRascunho) { comecar(); return; }
    A.dialogo({
      titulo: 'Você tem uma ficha em criação',
      corpo: h('p', null, (r.p.nome.trim() ? '"' + r.p.nome.trim() + '"' : 'Uma ficha sem nome') + ' ainda não foi salva. Quer continuar de onde parou ou começar outra do zero?'),
      acoes: [{ txt: 'Começar do zero', cls: 'sec', fn: comecar },
        { txt: 'Continuar', cls: 'prim', fn: () => { A.cria = r; if (location.hash === '#criar') A.render(); else location.hash = '#criar'; } }]
    });
  };

  A.telaInicio = function (raiz) {
    const n = A.armazem.lista().length, nm = A.mesas.lista().length;
    const r = A.rascunho.ler();
    const temRascunho = r && (r.p.nome.trim() || r.p.niveis.length || r.p.especie);
    A.trocar(raiz, h('section.inicio', null,
      A.d20('heroi'),
      h('h1.titulo-site', null, 'Forja de Heróis'),
      h('p.lema', null, 'Fichas de D&D 5.5 (regras de 2024), passo a passo, com cada escolha explicada.'),
      h('div.inicio-botoes', null,
        h('button.btn.prim.grande', { type: 'button', onclick: A.iniciarCriacao }, A.icone('mais'), 'Criar ficha'),
        h('a.btn.sec.grande', { href: '#fichas' }, A.icone('lista'), 'Ver fichas criadas', n ? h('span.contagem', { 'aria-label': A.plural(n, 'ficha', 'fichas') }, String(n)) : null),
        h('a.btn.sec.grande', { href: '#mesas' }, A.icone('coroa'), 'Painel do Mestre', nm ? h('span.contagem', { 'aria-label': A.plural(nm, 'mesa', 'mesas') }, String(nm)) : null),
        h('a.btn.sec.grande', { href: '#ao-vivo' }, A.icone('aovivo'), 'Mesa ao vivo')),
      D.codigo ? h('p.inicio-codigo', null, 'Recebeu o código de uma ficha?',
        h('button.link', { type: 'button', onclick: () => A.colarCodigo() }, A.icone('colar'), 'Colar código')) : null,
      temRascunho ? h('p.rascunho', null, A.icone('editar'), 'Ficha em criação: ', h('strong', null, r.p.nome.trim() || 'sem nome'), ' · ',
        h('a', { href: '#criar', onclick: () => { A.cria = r; } }, 'continuar')) : null));
  };

  /* ---------- roteador ---------- */
  const PRECISA_LOJA = /^(inicio|fichas|ficha-|$)/;
  A.render = function () {
    const raiz = document.getElementById('app');
    const rota = location.hash.replace(/^#/, '') || 'inicio';
    document.querySelectorAll('.nav a').forEach(a => {
      const alvo = a.getAttribute('href').slice(1);
      if (alvo === rota || (alvo === 'fichas' && /^(ficha-|nivel-|ajustar-)/.test(rota)) || (alvo === 'mesas' && /^(mesa-|ver-|mapa-)/.test(rota))) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    raiz.classList.toggle('tela-larga', rota.startsWith('mapa-'));
    try {
      if (rota === 'inicio') A.telaInicio(raiz);
      else if (rota === 'criar') A.telaCriar(raiz);
      else if (rota === 'fichas') A.telaLista(raiz);
      else if (rota.startsWith('ficha-')) A.telaFicha(raiz, rota.slice(6));
      else if (rota.startsWith('nivel-')) A.telaNivel(raiz, rota.slice(6));
      else if (rota.startsWith('ajustar-')) A.telaAjustar(raiz, rota.slice(8));
      else if (rota === 'mesas') A.telaMesas(raiz);
      else if (rota.startsWith('mesa-')) A.telaMesa(raiz, rota.slice(5));
      else if (rota.startsWith('mapa-')) A.telaMapa(raiz, rota.slice(5));
      else if (rota === 'ao-vivo') A.telaVivo(raiz);
      else if (rota.startsWith('ver-')) A.telaVerFicha(raiz, rota.slice(4));
      else if (rota === 'conta') A.telaConta(raiz);
      else A.telaInicio(raiz);
    } catch (e) {
      console.error(e);
      A.trocar(raiz, h('section.vazio-tela', null, h('h1', null, 'Algo deu errado nesta tela'),
        h('p', null, 'Suas fichas e mesas continuam salvas. Volte ao início e tente de novo.'), h('a.btn.prim', { href: '#inicio' }, 'Ir para o início')));
    }
    const st = document.getElementById('status-armazem');
    if (st) st.textContent = A.statusTexto();
    if (A.vivo) A.vivo.barra();
    if (A.conta) A.conta.pintar();
  };

  function iniciar() {
    A.tema.aplicar(A.tema.atual());
    const btnTema = document.getElementById('btn-tema');
    const rotTema = { auto: 'Tema: automático', claro: 'Tema: claro', escuro: 'Tema: escuro' };
    const icTema = { auto: 'auto', claro: 'sol', escuro: 'lua' };
    const pintarTema = () => { const t = A.tema.atual(); btnTema.replaceChildren(A.icone(icTema[t])); btnTema.setAttribute('aria-label', rotTema[t]); btnTema.title = rotTema[t]; };
    btnTema.addEventListener('click', () => { A.tema.alternar(); pintarTema(); });
    pintarTema();
    document.getElementById('logo').prepend(A.d20('logo-d20'));
    document.getElementById('nav-criar').addEventListener('click', e => { e.preventDefault(); A.iniciarCriacao(); });

    A.armazem.iniciar();
    A.conta.iniciar();
    A.armazem.ouvir(mudou => {
      const rota = location.hash.replace(/^#/, '');
      const st = document.getElementById('status-armazem');
      if (st) st.textContent = A.statusTexto();
      if (PRECISA_LOJA.test(rota) && !document.querySelector('dialog[open]')) A.render();
      else if (mudou && rota.startsWith('mesa-')) A.render();   /* a mesa mostra as fichas ligadas */
    });
    /* Mesas: a lista redesenha sempre; a mesa aberta só quando a conta trouxe mudança de verdade
       (o eco do que a própria tela salvou não atrapalha quem está digitando). */
    A.mesas.ouvir(mudou => {
      const rota = location.hash.replace(/^#/, '');
      const st = document.getElementById('status-armazem');
      if (st) st.textContent = A.statusTexto();
      if (/^(inicio|mesas|$)/.test(rota)) { if (!document.querySelector('dialog[open]')) A.render(); }
      else if (mudou && rota.startsWith('mesa-')) A.render();
    });
    /* Mapas: a aba da campanha e o editor acompanham o que vem da conta (o editor troca só os dados, sem perder a vista). */
    A.mapas.ouvir(mudou => {
      const rota = location.hash.replace(/^#/, '');
      if (rota.startsWith('mapa-')) { if (mudou || A.mapas.obter(rota.slice(5))) A.telaMapa(document.getElementById('app'), rota.slice(5)); }
      else if (rota.startsWith('mesa-') && A.ui.mesa && A.ui.mesa.aba === 'mapas' && !document.querySelector('dialog[open]')) A.render();
    });
    window.addEventListener('hashchange', () => {
      A.render();
      window.scrollTo(0, 0);
      const t = document.querySelector('#app h1');
      if (t) { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
    });
    A.render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})(window.APP, window.DND);
