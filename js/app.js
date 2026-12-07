/* Forja de Heróis — página inicial, navegação e partida do app. */
window.APP = window.APP || {};
(function (A, D) {
  'use strict';
  const h = A.h;

  /* Onde os dados estão. qual = 'fichas' | 'mesas'; sem qual, segue a tela aberta. */
  A.statusTexto = function (qual) {
    const mesas = qual ? qual === 'mesas' : /^#mesa/.test(location.hash);
    switch (mesas ? A.mesas.estado() : A.store.estado) {
      case 'nuvem': return mesas ? 'Mesas salvas na sua conta do Claude. Só você vê.' : 'Salvas na sua conta do Claude. Só você vê estas fichas.';
      case 'conectando': return 'Conectando à sua conta…';
      case 'lento': return 'Sua conta ainda não respondeu; mostrando a cópia deste navegador.';
      case 'erro': return 'Não deu para falar com sua conta. As ' + (mesas ? 'mesas' : 'fichas') + ' estão salvas neste navegador.';
      case 'somente-leitura': return 'Sem permissão para salvar na conta: mudanças ficam neste navegador.';
      default: return mesas ? 'Mesas salvas neste navegador.' : 'Salvas neste navegador.';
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
  const PRECISA_LOJA = /^(inicio|fichas|ficha-|papel-|$)/;
  /* As telas que existem. Qualquer outro endereço (a tela de contas, que saiu do app, ou um link errado)
     volta para o início trocando o endereço: assim um F5 não cai de novo numa tela que não existe, e o
     início se atualiza quando as fichas chegam da conta do Claude. */
  const ROTAS = /^(inicio|criar|fichas|mesas|ao-vivo)$|^(ficha|nivel|ajustar|papel|mesa|mapa|ver)-/;
  /* troca o endereço sem criar mais um passo no "voltar" do navegador */
  function trocarEndereco(hash) {
    try { history.replaceState(null, '', hash); }
    catch (e) { try { location.replace(hash); } catch (e2) { /* fica o endereço antigo; a tela já é a certa */ } }
  }
  A.render = function () {
    const raiz = document.getElementById('app');
    let rota = location.hash.replace(/^#/, '') || 'inicio';
    if (rota.startsWith('grimorio-')) {
      /* o grimório em livreto saiu do app: o endereço antigo abre a ficha do personagem */
      A.aviso('O grimório em livreto saiu do app, então abri a ficha.');
      rota = 'ficha-' + rota.slice(9);
      trocarEndereco('#' + rota);
    }
    if (!ROTAS.test(rota)) {
      if (/^conta(-|$)/.test(rota)) A.aviso('A parte de contas saiu do app, então você voltou para o início. Suas fichas continuam salvas.');
      trocarEndereco('#inicio');
      rota = 'inicio';
    }
    document.querySelectorAll('.nav a').forEach(a => {
      const alvo = a.getAttribute('href').slice(1);
      if (alvo === rota || (alvo === 'fichas' && /^(ficha-|nivel-|ajustar-|papel-)/.test(rota)) || (alvo === 'mesas' && /^(mesa-|ver-|mapa-)/.test(rota))) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    raiz.classList.toggle('tela-larga', rota.startsWith('mapa-'));
    try {
      if (rota === 'inicio') A.telaInicio(raiz);
      else if (rota === 'criar') A.telaCriar(raiz);
      else if (rota === 'fichas') A.telaLista(raiz);
      else if (rota.startsWith('ficha-')) A.telaFicha(raiz, rota.slice(6));
      else if (rota.startsWith('nivel-')) A.telaNivel(raiz, rota.slice(6));
      else if (rota.startsWith('ajustar-')) A.telaAjustar(raiz, rota.slice(8));
      else if (rota.startsWith('papel-')) A.telaPapel(raiz, rota.slice(6));
      else if (rota === 'mesas') A.telaMesas(raiz);
      else if (rota.startsWith('mesa-')) A.telaMesa(raiz, rota.slice(5));
      else if (rota.startsWith('mapa-')) A.telaMapa(raiz, rota.slice(5));
      else if (rota === 'ao-vivo') A.telaVivo(raiz);
      else if (rota.startsWith('ver-')) A.telaVerFicha(raiz, rota.slice(4));
      else A.telaInicio(raiz);
    } catch (e) {
      console.error(e);
      A.trocar(raiz, h('section.vazio-tela', null, h('h1', null, 'Algo deu errado nesta tela'),
        h('p', null, 'Suas fichas e mesas continuam salvas. Volte ao início e tente de novo.'), h('a.btn.prim', { href: '#inicio' }, 'Ir para o início')));
    }
    const st = document.getElementById('status-armazem');
    if (st) st.textContent = A.statusTexto();
    if (A.vivo) A.vivo.barra();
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
    /* "Pular para o conteúdo" só leva o foco ao conteúdo: #app não é uma tela, e trocar o endereço tiraria a pessoa de onde está */
    const pular = document.querySelector('a.pular');
    if (pular) pular.addEventListener('click', e => { e.preventDefault(); document.getElementById('app').focus(); });

    A.armazem.iniciar();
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
