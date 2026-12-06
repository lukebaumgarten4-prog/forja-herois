/* Forja de Heróis — Painel do Mestre (telas).
   #mesas: lista de mesas · #mesa-<id>: a mesa, com as abas Visão geral, Jogadores, NPCs,
   Combate, Mapas (js/mapaui.js), Missões, Sessões e Notas. Dados e contas em js/mesa.js; a mesa é guardada por
   A.mesas (js/armazem.js), igual às fichas: na conta do Claude ou neste navegador.
   Os jogadores podem vir das fichas da Forja ("Puxar das minhas fichas"). */
window.APP = window.APP || {};
(function (A, D) {
  'use strict';
  const h = A.h, M = D.mesa;
  const ABAS = [['visao', 'Visão geral'], ['jogadores', 'Jogadores'], ['npcs', 'NPCs'], ['combate', 'Combate'], ['mapas', 'Mapas'], ['missoes', 'Missões'], ['sessoes', 'Sessões'], ['notas', 'Notas']];
  const ICONE_TIPO = { pj: 'grupo', npc: 'mascara', criatura: 'caveira' };
  const LIMITE_CONTA = 240 * 1024;
  const nomeMesa = m => m.nome.trim() || 'Mesa sem nome';
  const nomeDe = (x, pad) => String(x.nome != null ? x.nome : x.titulo || '').trim() || pad;
  const subtitulo = m => [m.sistema.trim() || 'Sistema livre', m.cenario.trim(), m.proxima.trim() ? 'próxima sessão: ' + m.proxima.trim() : ''].filter(Boolean).join(' · ');
  const chipDe = (lista, v) => { const f = lista.find(x => x[0] === v) || lista[0]; return A.chip(f[1], f[2] || null); };
  const rotulado = (rot, campo) => h('label.campo-bloco', null, h('span.campo-rot', null, rot), campo);
  const botaoApagar = (rot, fn) => h('button.btn.icone-so.fantasma', { type: 'button', 'aria-label': rot, title: rot, onclick: fn }, A.icone('lixo'));
  const barraPV = (pv, max) => {
    const p = max > 0 ? Math.max(0, Math.min(1, pv / max)) : 0;
    return h('div.barra-pv.' + (p > .5 ? 'cheia' : p > .25 ? 'meia' : 'baixa'), { 'aria-hidden': 'true' }, h('i', { style: { width: Math.round(p * 100) + '%' } }));
  };
  const vazio = (ico, titulo, texto) => h('div.mesa-vazia', null, A.icone(ico), h('p.mesa-vazia-t', null, titulo), texto ? h('p', null, texto) : null);
  const resumoFicha = f => {
    try { const d = D.derivar(f); return 'Nível ' + d.nivel + ' · ' + (d.classes.map(x => x.c.n + ' ' + x.n).join(' / ') || 'sem classe'); }
    catch (e) { return ''; }
  };
  const contaIni = r => (r.dados.length > 1 ? 'd20 com vantagem: ' + r.dados.join(' e ') + ', fica ' + r.dado : 'd20: ' + r.dado) + ' ' + A.sinal(r.mod);
  const bytes = s => { try { return new TextEncoder().encode(s).length; } catch (e) { return s.length * 2; } };
  const exportarMesa = m => A.baixar('mesa-' + (D.slug(nomeMesa(m)) || 'campanha') + '.json', M.exportar(m));

  /* ---------- lista de mesas ---------- */
  A.telaMesas = function (raiz) {
    const todas = A.mesas.lista();
    const cartao = m => {
      const nome = nomeMesa(m), ativas = m.missoes.filter(q => q.status === 'ativa').length;
      return h('article.ficha-cartao', null,
        h('a.ficha-cartao-link', { href: '#mesa-' + m.id },
          A.icone('coroa'),
          h('span.fc-txt', null,
            h('strong.fc-n', null, nome),
            h('span.fc-sub', null, m.sistema.trim() || 'Sistema livre'),
            h('span.fc-sub2', null, A.plural(m.jogadores.length, 'jogador', 'jogadores') + ' · ' + A.plural(m.npcs.length, 'NPC', 'NPCs')),
            h('span.fc-sub2', null, A.plural(m.sessoes.length, 'sessão', 'sessões') + ' · ' + A.plural(ativas, 'missão ativa', 'missões ativas')),
            m.proxima.trim() || m.combate.lista.length ? h('span.fc-nums', null,
              m.proxima.trim() ? A.chip([A.icone('relogio'), m.proxima.trim()], 'ouro') : null,
              m.combate.lista.length ? A.chip('Combate: rodada ' + m.combate.rodada, 'perigo') : null) : null,
            h('span.fc-data', null, 'Atualizada em ' + A.data(m.atualizado || m.criado)))),
        h('div.fc-acoes', null,
          h('button.btn.icone-so.fantasma', { type: 'button', 'aria-label': 'Exportar ' + nome, title: 'Exportar', onclick: () => exportarMesa(m) }, A.icone(A.podeBaixar() ? 'baixar' : 'copiar')),
          h('button.btn.icone-so.fantasma', { type: 'button', 'aria-label': 'Apagar ' + nome, title: 'Apagar', onclick: () => apagarMesa(m) }, A.icone('lixo'))));
    };
    const carregando = A.mesas.estado() === 'conectando';
    A.trocar(raiz, h('section.lista.mesas', null,
      h('div.lista-topo', null,
        h('div', null, h('h1', null, 'Painel do Mestre'),
          h('p.sub', null, 'Suas mesas, campanhas e crônicas. ' + (todas.length ? A.plural(todas.length, 'mesa', 'mesas') + ' · ' : '') + A.statusTexto('mesas'))),
        h('div.ficha-acoes', null,
          h('button.btn.prim', { type: 'button', onclick: novaMesa }, A.icone('mais'), 'Nova mesa'),
          h('button.btn.sec', { type: 'button', onclick: importarMesa }, A.icone('enviar'), 'Importar mesa'))),
      todas.length ? h('div.lista-fichas', null, todas.map(cartao)) :
        carregando ? h('p.vazio', null, 'Carregando suas mesas…') :
          h('div.mesa-vazia.grande', null, A.icone('coroa'), h('h2', null, 'Nenhuma mesa criada'),
            h('p', null, 'Crie uma campanha para organizar jogadores, NPCs, combates e sessões.'),
            h('button.btn.prim', { type: 'button', onclick: novaMesa }, A.icone('mais'), 'Criar a primeira mesa'))));
  };

  function novaMesa() {
    const nome = h('input.campo', { type: 'text', maxlength: 80, placeholder: 'Ex.: A Maldição de Strahd' });
    const sis = h('input.campo', { type: 'text', maxlength: 60, value: 'D&D 5.5 (2024)' });
    const criar = () => {
      if (!nome.value.trim()) { A.aviso('Dê um nome à campanha.'); nome.focus(); return false; }
      const m = M.nova(nome.value, sis.value);
      A.mesas.salvar(m);
      A.ui.mesa = { id: m.id, aba: 'visao', qtd: {} };
      location.hash = '#mesa-' + m.id;
      A.aviso('Mesa criada. Boa campanha!');
      return undefined;
    };
    const dlg = A.dialogo({ titulo: 'Nova mesa', corpo: [rotulado('Nome da campanha', nome), rotulado('Sistema', sis)],
      acoes: [{ txt: 'Cancelar' }, { txt: 'Criar mesa', cls: 'prim', ico: 'coroa', fn: criar }] });
    [nome, sis].forEach(c => c.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (criar() !== false) dlg.fechar(); } }));
    setTimeout(() => nome.focus(), 30);
  }

  function apagarMesa(m) {
    const nome = nomeMesa(m);
    const nMapas = A.mapas ? A.mapas.lista().filter(x => x.mesaId === m.id).length : 0;
    A.confirmar('Apagar ' + nome + '?', 'A mesa e tudo o que há nela (jogadores, NPCs, combate, ' + (nMapas ? A.plural(nMapas, 'mapa', 'mapas') + ', ' : '') + 'missões, sessões e notas) serão apagados' +
      (A.mesas.naConta() ? ' da sua conta e deste navegador' : ' deste navegador') + '. Não dá para desfazer; se quiser guardar uma cópia, exporte antes. As fichas dos personagens não são apagadas.', 'Apagar para sempre', () => {
      A.mesas.excluir(m.id);
      if (A.apagarMapasDaMesa) A.apagarMapasDaMesa(m.id);
      A.aviso('Mesa apagada.');
      if (location.hash !== '#mesas') location.hash = '#mesas'; else A.render();
    }, true);
  }

  function importarMesa() {
    const arq = h('input', { type: 'file', accept: '.json,application/json', 'aria-label': 'Arquivo JSON da mesa' });
    const area = h('textarea.campo.mono', { rows: 6, placeholder: 'Ou cole aqui o conteúdo do arquivo…', 'aria-label': 'Conteúdo JSON da mesa', spellcheck: 'false' });
    const importar = texto => {
      let lista;
      try { lista = M.importar(texto); } catch (e) { A.aviso(e.mesa ? e.message : 'Não consegui ler essa mesa.', 'erro'); return false; }
      lista.forEach(m => { if (A.mesas.obter(m.id)) m.id = M.novoId(); A.mesas.salvar(m); });
      A.aviso(lista.length === 1 ? 'Mesa importada: ' + nomeMesa(lista[0]) + '.' : A.plural(lista.length, 'mesa importada', 'mesas importadas') + '.');
      if (lista.length === 1) { A.ui.mesa = { id: lista[0].id, aba: 'visao', qtd: {} }; location.hash = '#mesa-' + lista[0].id; }
      else A.render();
      return true;
    };
    const dlg = A.dialogo({ titulo: 'Importar mesa', corpo: [
      h('p', null, 'Escolha um arquivo .json de mesa exportado pela Forja de Heróis ou pelo Grimório de Heróis, ou cole o conteúdo dele. Do Grimório vale tanto a mesa exportada quanto o backup completo (só as mesas entram).'),
      rotulado('Arquivo', arq), area],
    acoes: [{ txt: 'Cancelar' }, { txt: 'Importar texto colado', cls: 'prim', fn: () => {
      if (!area.value.trim()) { A.aviso('Cole o conteúdo primeiro.'); area.focus(); return false; }
      return importar(area.value) ? undefined : false;
    } }] });
    arq.addEventListener('change', () => {
      const f = arq.files && arq.files[0];
      if (!f) return;
      if (f.size > 5 * 1024 * 1024) { A.aviso('Arquivo grande demais.', 'erro'); return; }
      f.text().then(t => { if (importar(t)) dlg.fechar(); }, () => A.aviso('Não consegui ler o arquivo.', 'erro'));
    });
  }

  function naoAchou(raiz) {
    const carregando = A.mesas.estado() === 'conectando';
    A.trocar(raiz, h('section.vazio-tela', null, h('h1', null, carregando ? 'Carregando a mesa…' : 'Mesa não encontrada'),
      carregando ? null : h('p', null, 'Ela pode ter sido apagada.'), h('a.btn.prim', { href: '#mesas' }, 'Ver todas as mesas')));
  }

  /* ---------- a mesa ---------- */
  A.telaMesa = function (raiz, id) {
    const m = A.mesas.obter(id);
    if (!m) { naoAchou(raiz); return; }
    if (!A.ui.mesa || A.ui.mesa.id !== id) A.ui.mesa = { id, aba: 'visao', qtd: {} };
    const ui = A.ui.mesa;
    const redesenhar = () => { if (location.hash === '#mesa-' + id) A.telaMesa(raiz, id); };
    const salvar = adiar => A.mesas.salvar(m, adiar);
    const salvarJa = () => { salvar(); redesenhar(); };
    const depois = () => { salvar(true); A.quandoLivre(redesenhar); };
    /* Para diálogos: pega a mesa de novo (a conta pode ter trazido uma versão mais nova) e redesenha. */
    const mexer = fn => {
      const atual = A.mesas.obter(id);
      if (!atual) return undefined;
      const r = fn(atual);
      A.mesas.salvar(atual);
      redesenhar();
      return r;
    };
    const focar = fk => { const el = [...raiz.querySelectorAll('[data-fk]')].find(x => x.dataset.fk === fk); if (el) el.focus(); };
    const irAba = a => { ui.aba = a; redesenhar(); focar('ma|' + a); };

    /* campos: salvam enquanto a pessoa digita, sem redesenhar a tela */
    const linhaTxt = (alvo, chave, fk, o, aoMudar) => h('input.campo' + (o.cls ? '.' + o.cls : ''), {
      type: 'text', value: alvo[chave], maxlength: o.max, placeholder: o.ph || null, 'aria-label': o.rot || null, 'data-fk': fk,
      oninput: e => { alvo[chave] = e.target.value; salvar(true); if (aoMudar) aoMudar(); } });
    const caixaTxt = (alvo, chave, fk, o) => h('textarea.campo' + (o.cls ? '.' + o.cls : ''), {
      rows: o.rows || 4, value: alvo[chave], maxlength: o.max, placeholder: o.ph || null, 'aria-label': o.rot || null, 'data-fk': fk,
      oninput: e => { alvo[chave] = e.target.value; salvar(true); } });
    const numero = (rot, alvo, chave, min, max, fk, aoMudar) => h('label.num', null, h('span.num-rot', null, rot),
      h('input.campo', { type: 'number', inputmode: 'numeric', min, max, step: 1, value: alvo[chave], 'data-fk': fk,
        onchange: e => {
          const v = Math.round(Number(e.target.value));
          if (!String(e.target.value).trim() || !isFinite(v)) { e.target.value = alvo[chave]; return; }
          alvo[chave] = Math.max(min, Math.min(max, v));
          if (aoMudar) aoMudar();
          depois();
        } }));
    /* quantos PV de dano ou cura: fica guardado por linha enquanto a mesa está aberta */
    const qtdCampo = (chave, nome) => h('input.campo.mini.qtd', { type: 'number', inputmode: 'numeric', min: 0, max: 9999, step: 1,
      value: ui.qtd[chave] == null ? '5' : ui.qtd[chave], 'aria-label': 'Quantos PV de dano ou cura em ' + nome, title: 'Quantos PV',
      'data-fk': 'q|' + chave, oninput: e => { ui.qtd[chave] = e.target.value; } });
    const qtdDe = chave => { const v = Math.round(Number(ui.qtd[chave] == null ? 5 : ui.qtd[chave])); return isFinite(v) && v > 0 ? Math.min(9999, v) : 0; };
    const semQtd = chave => { A.aviso('Digite quantos PV.'); focar('q|' + chave); };
    const novo = (lista, item, pre) => {
      if (m[lista].length >= M.LIM[lista]) { A.aviso('Esta mesa já chegou ao máximo (' + M.LIM[lista] + ').'); return; }
      if (lista === 'jogadores') m[lista].push(item); else m[lista].unshift(item);
      salvarJa();
      focar(pre + '|' + item.id + '|' + (lista === 'missoes' || lista === 'sessoes' ? 'titulo' : 'nome'));
    };

    const titulo = h('h1', null, nomeMesa(m));
    const sub = h('p.sub', null, subtitulo(m));
    const atualizarTopo = () => { titulo.textContent = nomeMesa(m); sub.textContent = subtitulo(m); };

    /* ----- Visão geral ----- */
    const contador = (rot, n, ico, aba) => h('button.stat.contador', { type: 'button', 'aria-label': rot + ': ' + n + '. Abrir a aba ' + rot, onclick: () => irAba(aba) },
      A.icone(ico), h('span.stat-v', null, String(n)), h('span.stat-r', null, rot));
    function abaVisao() {
      const c = m.combate, vivos = c.lista.filter(e => e.pv > 0).length;
      const ativas = m.missoes.filter(q => q.status === 'ativa');
      const usa = A.mesas.naConta() ? bytes(JSON.stringify(m)) / LIMITE_CONTA : 0;
      return h('div.mesa-grade', null,
        h('section.cartao', null, h('h2', null, 'Identidade da mesa'),
          rotulado('Nome da campanha', linhaTxt(m, 'nome', 'm|nome', { max: 80, ph: 'Ex.: A Maldição de Strahd' }, atualizarTopo)),
          h('div.linha-campos', null,
            rotulado('Sistema', linhaTxt(m, 'sistema', 'm|sistema', { max: 60, ph: 'D&D 5.5 (2024), Tormenta…' }, atualizarTopo)),
            rotulado('Cenário', linhaTxt(m, 'cenario', 'm|cenario', { max: 80, ph: 'Faerûn, Arton…' }, atualizarTopo))),
          rotulado('Próxima sessão', linhaTxt(m, 'proxima', 'm|proxima', { max: 80, ph: 'Sábado, 20h' }, atualizarTopo)),
          rotulado('Premissa', caixaTxt(m, 'premissa', 'm|premissa', { max: 3000, rows: 5, ph: 'O gancho que segura a mesa…' }))),
        h('div.mesa-col', null,
          h('div.stats.mesa-contas', null,
            contador('Jogadores', m.jogadores.length, 'grupo', 'jogadores'),
            contador('NPCs', m.npcs.length, 'mascara', 'npcs'),
            contador('Sessões', m.sessoes.length, 'livro', 'sessoes')),
          h('section.cartao', null,
            h('div.cartao-topo', null, h('h2', null, 'Combate atual'),
              h('button.btn.sec', { type: 'button', onclick: () => irAba('combate') }, A.icone('espadas'), 'Abrir')),
            c.lista.length ? [
              h('p', null, 'Rodada ' + c.rodada + ' · ' + A.plural(c.lista.length, 'combatente', 'combatentes') + ', ' + vivos + ' de pé.'),
              h('p', null, 'Na vez: ', h('strong', null, nomeDe(c.lista[c.turno] || {}, '—')))] :
              h('p.muted', null, 'Nenhum combate montado.')),
          h('section.cartao', null,
            h('div.cartao-topo', null, h('h2', null, 'Missões ativas'),
              h('button.btn.sec', { type: 'button', onclick: () => irAba('missoes') }, A.icone('pergaminho'), 'Abrir')),
            ativas.length ? h('ul.mini-lista', null, ativas.slice(0, 5).map(q => h('li', null, nomeDe(q, 'Sem título'))),
              ativas.length > 5 ? h('li.muted', null, 'e mais ' + (ativas.length - 5) + '…') : null) :
              h('p.muted', null, 'Nenhuma missão em andamento.')),
          usa > .6 ? h('p.dica', null, 'Esta mesa já usa ' + Math.min(100, Math.round(usa * 100)) + '% do espaço que uma mesa pode ocupar na sua conta.') : null));
    }

    /* ----- Jogadores ----- */
    function abaJogadores() {
      return [
        h('div.mesa-barra', null,
          h('button.btn.sec', { type: 'button', onclick: puxarFichas }, A.icone('livro'), 'Puxar das minhas fichas'),
          h('button.btn.prim', { type: 'button', onclick: () => novo('jogadores', M.novoJogador(), 'j') }, A.icone('mais'), 'Novo jogador')),
        m.jogadores.length ? h('div.mesa-cartoes', null, m.jogadores.map(cartaoJogador)) :
          vazio('grupo', 'Nenhum jogador na mesa.', 'Puxe as fichas que você já criou aqui na Forja ou crie um jogador à mão.')
      ];
    }
    function cartaoJogador(j) {
      const nome = nomeDe(j, 'Sem nome'), chave = 'j' + j.id, f = 'j|' + j.id + '|';
      const ficha = j.fichaId ? A.armazem.obter(j.fichaId) : null;
      const espelho = () => M.espelhar(m, j);
      return h('article.cartao.mcartao', null,
        h('div.mcartao-topo', null,
          h('div.mcartao-nomes', null,
            linhaTxt(j, 'nome', f + 'nome', { max: 80, ph: 'Nome do personagem', rot: 'Nome do personagem', cls: 'titulo' }),
            linhaTxt(j, 'jogador', f + 'jogador', { max: 80, ph: 'Jogador', rot: 'Jogador de ' + nome, cls: 'fino' })),
          botaoApagar('Tirar ' + nome + ' da mesa', () => A.confirmar('Tirar ' + nome + ' da mesa?',
            'O personagem sai da lista de jogadores desta mesa.' + (ficha ? ' A ficha continua em Minhas fichas.' : '') +
            (m.combate.lista.some(e => e.jogadorId === j.id) ? ' Se estiver no combate, continua lá até você tirar.' : ''),
            'Tirar da mesa', () => mexer(a => M.removerJogador(a, j.id)), true))),
        linhaTxt(j, 'classe', f + 'classe', { max: 120, ph: 'Classe, nível e espécie', rot: 'Classe de ' + nome, cls: 'fino' }),
        h('div.numeros', null,
          numero('CA', j, 'ca', 0, 99, f + 'ca', espelho),
          numero('PV', j, 'pv', 0, 9999, f + 'pv', espelho),
          numero('PV máx.', j, 'pvMax', 1, 9999, f + 'pvMax', espelho),
          numero('Perc. passiva', j, 'pp', 0, 99, f + 'pp'),
          numero('Inic.', j, 'ini', -20, 30, f + 'ini', espelho)),
        barraPV(j.pv, j.pvMax),
        h('div.pv-acoes', null,
          qtdCampo(chave, nome),
          h('button.btn.sec', { type: 'button', 'aria-label': 'Dano em ' + nome, 'data-fk': 'jd|' + j.id, onclick: () => pvJogador(j, -1, chave) }, '− Dano'),
          h('button.btn.sec', { type: 'button', 'aria-label': 'Cura em ' + nome, 'data-fk': 'jc|' + j.id, onclick: () => pvJogador(j, 1, chave) }, '+ Cura'),
          h('button.btn.fantasma', { type: 'button', 'aria-label': 'Iniciativa de ' + nome, 'data-fk': 'ji|' + j.id, onclick: () => rolarIniJogador(j) }, A.icone('dado'), 'Iniciativa')),
        h('label.alternar.pequeno', null, h('input', { type: 'checkbox', checked: j.vantIni, 'data-fk': f + 'vant',
          onchange: e => { j.vantIni = e.target.checked; espelho(); salvar(); } }), 'Vantagem na Iniciativa'),
        rotulado('Ganchos e segredos', caixaTxt(j, 'notas', f + 'notas', { max: 2000, rows: 3, ph: 'O que só o mestre sabe sobre este personagem…' })),
        h('div.mcartao-pe', null,
          ficha ? h('span', null, 'Ficha: ', h('a', { href: '#ficha-' + ficha.id }, ficha.nome || 'Sem nome')) :
            j.codigo ? h('span', null, 'Ficha: ', h('a', { href: '#ver-' + j.id }, (j.nome || 'Sem nome') + ' (mesa ao vivo)')) :
            h('span.muted', null, !j.fichaId ? 'Sem ficha ligada.' : A.armazem.estado() === 'conectando' ? 'Carregando a ficha…' : 'A ficha ligada não está mais na sua lista.'),
          h('span.mcartao-pe-acoes', null,
            ficha ? h('button.btn.fantasma', { type: 'button', 'aria-label': 'Atualizar da ficha: ' + nome, onclick: () => sincronizarJogador(j) }, A.icone('sincronizar'), 'Atualizar da ficha') : null,
            h('button.btn.fantasma', { type: 'button', 'aria-label': (ficha ? 'Trocar ficha de ' : 'Ligar a uma ficha: ') + nome, onclick: () => ligarFicha(j) }, ficha ? 'Trocar ficha' : 'Ligar a uma ficha'))));
    }
    function pvJogador(j, sinal, chave) {
      const q = qtdDe(chave);
      if (!q) { semQtd(chave); return; }
      M.alterarPVJogador(m, j.id, sinal * q);
      salvarJa();
    }
    function rolarIniJogador(j) {
      const r = M.rolarIniciativa(j.ini, j.vantIni);
      const e = m.combate.lista.find(x => x.jogadorId === j.id);
      if (e) { e.ini = r.total; M.ordenar(m); salvarJa(); }
      A.aviso('Iniciativa de ' + nomeDe(j, 'Sem nome') + ': ' + r.total + ' (' + contaIni(r) + ')' + (e ? '. Já está na lista do combate.' : '.'));
    }
    function sincronizarJogador(j) {
      const ficha = A.armazem.obter(j.fichaId);
      if (!ficha || !M.sincronizar(j, ficha)) { A.aviso('Não consegui ler a ficha ligada.', 'erro'); return; }
      M.espelhar(m, j);
      salvarJa();
      A.aviso('Números de ' + nomeDe(j, 'Sem nome') + ' puxados da ficha.');
    }
    function puxarFichas() {
      const todas = A.armazem.lista();
      if (!todas.length) { A.aviso('Você ainda não tem fichas. Crie uma em "Criar ficha" ou cole o código de uma.'); return; }
      const livres = todas.filter(f => !m.jogadores.some(j => j.fichaId === f.id));
      if (!livres.length) { A.aviso('Todas as suas fichas já estão nesta mesa.'); return; }
      const caixas = livres.map(f => ({ f, el: h('input', { type: 'checkbox', value: f.id }) }));
      A.dialogo({ titulo: 'Puxar das minhas fichas', corpo: [
        h('p', null, 'Marque quem joga nesta mesa. CA, PV, Percepção passiva e Iniciativa vêm da ficha; quando ela mudar, use "Atualizar da ficha".'),
        h('div.escolha-fichas', null, caixas.map(({ f, el }) => h('label.alternar.ficha-escolha', null, el,
          h('span', null, h('strong', null, f.nome || 'Sem nome'), h('span.muted', null, ' · ' + resumoFicha(f) + (f.jogador ? ' · ' + f.jogador : ''))))))],
      acoes: [{ txt: 'Cancelar' }, { txt: 'Pôr na mesa', cls: 'prim', fn: () => {
        const ids = caixas.filter(c => c.el.checked).map(c => c.f.id);
        if (!ids.length) { A.aviso('Marque pelo menos uma ficha.'); return false; }
        const n = mexer(a => {
          let k = 0;
          ids.forEach(fid => {
            const f = A.armazem.obter(fid);
            if (!f || a.jogadores.length >= M.LIM.jogadores || a.jogadores.some(j => j.fichaId === fid)) return;
            const j = M.jogadorDeFicha(f);
            if (j) { a.jogadores.push(j); k++; }
          });
          return k;
        }) || 0;
        A.aviso(n ? A.plural(n, 'personagem entrou', 'personagens entraram') + ' na mesa.' : 'Ninguém entrou: a mesa está cheia ou as fichas não puderam ser lidas.');
        return undefined;
      } }] });
    }
    function ligarFicha(j) {
      const todas = A.armazem.lista();
      if (!todas.length) { A.aviso('Você ainda não tem fichas na Forja.'); return; }
      const sel = h('select.campo', null, h('option', { value: '' }, '— nenhuma —'),
        todas.map(f => h('option', { value: f.id, selected: f.id === j.fichaId }, (f.nome || 'Sem nome') + (resumoFicha(f) ? ' (' + resumoFicha(f) + ')' : ''))));
      A.dialogo({ titulo: 'Ligar a uma ficha', corpo: [rotulado('Ficha de ' + nomeDe(j, 'Sem nome'), sel),
        h('p.dica', null, 'Ao ligar, nome, CA, PV, Percepção passiva e Iniciativa passam a vir da ficha. As notas do mestre ficam.')],
      acoes: [{ txt: 'Cancelar' }, { txt: 'Ligar', cls: 'prim', fn: () => {
        mexer(a => {
          const jj = a.jogadores.find(x => x.id === j.id);
          if (!jj) return;
          jj.fichaId = sel.value;
          const f = sel.value ? A.armazem.obter(sel.value) : null;
          if (f) M.sincronizar(jj, f);
          M.espelhar(a, jj);
        });
      } }] });
    }

    /* ----- NPCs ----- */
    function abaNpcs() {
      return [
        h('div.mesa-barra', null, h('button.btn.prim', { type: 'button', onclick: () => novo('npcs', M.novoNpc(), 'n') }, A.icone('mais'), 'Novo NPC')),
        m.npcs.length ? h('div.mesa-cartoes', null, m.npcs.map(cartaoNpc)) :
          vazio('mascara', 'Nenhum NPC ainda.', 'Guarde aqui quem o grupo encontra: nome, papel, onde achar e o que quer.')
      ];
    }
    function cartaoNpc(n) {
      const nome = nomeDe(n, 'NPC sem nome'), f = 'n|' + n.id + '|';
      return h('article.cartao.mcartao', null,
        h('div.mcartao-topo', null,
          linhaTxt(n, 'nome', f + 'nome', { max: 80, ph: 'Nome do NPC', rot: 'Nome do NPC', cls: 'titulo' }),
          botaoApagar('Apagar ' + nome, () => A.confirmar('Apagar ' + nome + '?', 'O NPC sai desta mesa. Não dá para desfazer.', 'Apagar',
            () => mexer(a => { a.npcs = a.npcs.filter(x => x.id !== n.id); }), true))),
        linhaTxt(n, 'papel', f + 'papel', { max: 120, ph: 'Papel (taverneira, rival, patrono…)', rot: 'Papel de ' + nome, cls: 'fino' }),
        linhaTxt(n, 'local', f + 'local', { max: 120, ph: 'Onde encontrar', rot: 'Onde encontrar ' + nome, cls: 'fino' }),
        h('div.situacao', null,
          h('select.campo.fino', { 'aria-label': 'Atitude de ' + nome, 'data-fk': f + 'atitude', onchange: e => { n.atitude = e.target.value; depois(); } },
            M.ATITUDES.map(([v, r]) => h('option', { value: v, selected: n.atitude === v }, r))),
          chipDe(M.ATITUDES, n.atitude)),
        caixaTxt(n, 'desc', f + 'desc', { max: 1500, rows: 4, ph: 'Aparência, voz, o que quer…', rot: 'Descrição de ' + nome }),
        h('button.btn.sec.mcartao-acao', { type: 'button', onclick: () => dialogoAvulso({ nome: n.nome.trim(), tipo: 'npc' }) }, A.icone('espadas'), 'Pôr no combate'));
    }

    /* ----- Combate ----- */
    function abaCombate() {
      const c = m.combate, l = c.lista, atual = l[c.turno];
      const naoAndou = c.rodada <= 1 && c.turno === 0;
      return [
        h('section.cartao.combate-topo', null,
          h('div.combate-placar', null,
            h('div.rodada', null, h('span.stat-r', null, 'Rodada'), h('span.rodada-n', null, String(c.rodada))),
            h('div.vez', { role: 'status' }, h('span.stat-r', null, 'Na vez'), h('strong.vez-n', null, atual ? nomeDe(atual, 'Sem nome') : '—')),
            h('div.ficha-acoes', null,
              h('button.btn.prim', { type: 'button', disabled: !l.length, 'data-fk': 'cb|prox', onclick: () => { M.proximoTurno(m); salvarJa(); } }, A.icone('proximo'), 'Próximo turno'),
              h('button.btn.sec.icone-so', { type: 'button', disabled: !l.length || naoAndou, 'aria-label': 'Voltar um turno', title: 'Voltar um turno', 'data-fk': 'cb|ant',
                onclick: () => { M.turnoAnterior(m); salvarJa(); } }, A.icone('desfazer')),
              h('button.btn.sec', { type: 'button', disabled: !l.length, 'data-fk': 'cb|rolar', onclick: () => {
                M.rolarTodas(m); salvarJa(); A.aviso('Iniciativas roladas. A lista já está em ordem.');
              } }, A.icone('dado'), 'Rolar iniciativas'),
              h('button.btn.sec', { type: 'button', disabled: l.length < 2, 'data-fk': 'cb|ord', onclick: () => { M.ordenar(m); salvarJa(); } }, A.icone('ordenar'), 'Ordenar'))),
          h('div.combate-add', null,
            h('button.btn.sec', { type: 'button', onclick: adicionarGrupo }, A.icone('grupo'), 'Adicionar grupo'),
            h('button.btn.sec', { type: 'button', onclick: dialogoCriaturas }, A.icone('caveira'), 'Adicionar criaturas'),
            h('button.btn.sec', { type: 'button', onclick: () => dialogoAvulso() }, A.icone('mais'), 'Avulso'),
            h('button.btn.perigo', { type: 'button', disabled: !l.length, onclick: () => A.confirmar('Encerrar o combate?',
              'A lista de combatentes é limpa e a rodada volta para 1. Os PV dos jogadores da mesa ficam como estão.', 'Encerrar combate',
              () => { mexer(a => M.encerrar(a)); A.aviso('Combate encerrado.'); }, true) }, A.icone('x'), 'Encerrar combate'))),
        l.length ? h('ol.combate-lista', { 'aria-label': 'Ordem de iniciativa' }, l.map((e, i) => linhaCombate(e, i === c.turno))) :
          vazio('espadas', 'Combate vazio.', 'Traga o grupo e solte os monstros.'),
        l.length > 1 ? h('p.dica', null, 'Empate na iniciativa: a lista põe primeiro quem tem o maior modificador. Se a mesa decidir outra ordem, é só mudar o número.') : null
      ];
    }
    function linhaCombate(e, vez) {
      const nome = nomeDe(e, 'Sem nome'), chave = 'e' + e.id, caido = e.pv <= 0;
      const tipo = M.TIPOS.find(t => t[0] === e.tipo) || M.TIPOS[0];
      const ficha = e.fichaId ? A.armazem.obter(e.fichaId) : null;
      const doVivo = !ficha && e.jogadorId ? m.jogadores.find(j => j.id === e.jogadorId && j.codigo) : null;
      return h('li.combate-linha' + (vez ? '.vez' : '') + (caido ? '.caido' : ''), { 'aria-current': vez ? 'step' : null },
        h('label.ini', null, h('span', null, 'Inic.'),
          h('input.campo.ini-campo', { type: 'number', inputmode: 'numeric', min: -99, max: 99, step: 1, value: e.ini, 'aria-label': 'Iniciativa de ' + nome, 'data-fk': 'e|' + e.id + '|ini',
            onchange: ev => {
              const v = Math.round(Number(ev.target.value));
              if (!String(ev.target.value).trim() || !isFinite(v)) { ev.target.value = e.ini; return; }
              e.ini = Math.max(-99, Math.min(99, v));
              M.ordenar(m);
              salvar();
              A.quandoLivre(redesenhar);
            } })),
        h('div.combate-meio', null,
          h('div.combate-nome', null,
            h('span.tipo.tipo-' + e.tipo, { role: 'img', 'aria-label': tipo[1], title: tipo[1] }, A.icone(ICONE_TIPO[e.tipo])),
            linhaTxt(e, 'nome', 'e|' + e.id + '|nome', { max: 80, ph: 'Nome', rot: 'Nome do combatente', cls: 'titulo' }),
            A.chip('CA ' + e.ca),
            A.chip(e.pv + '/' + e.pvMax + ' PV', caido ? 'perigo' : null),
            caido ? A.chip(e.tipo === 'pj' ? '0 PV: TRs contra a morte' : 'Fora de combate', 'perigo') : null),
          barraPV(e.pv, e.pvMax),
          h('div.conds', null,
            e.conds.map(cd => {
              const ex = M.EXAUSTAO.exec(cd), desce = ex && +ex[1] > 1, info = M.infoCondicao(cd);
              return h('button.chip.removivel', { type: 'button', title: info || 'Clique para tirar',
                'aria-label': desce ? 'Baixar ' + cd + ' de ' + nome + ' para o nível ' + (+ex[1] - 1) : 'Tirar ' + cd + ' de ' + nome,
                onclick: () => { M.removerCondicao(e, cd); salvarJa(); } }, cd, A.icone(desce ? 'menos' : 'x'));
            }),
            h('button.chip.removivel.add', { type: 'button', 'aria-label': 'Pôr condição em ' + nome, onclick: () => dialogoCondicao(e) }, A.icone('mais'), 'condição'))),
        h('div.combate-dir', null,
          h('div.pv-acoes', null,
            qtdCampo(chave, nome),
            h('button.btn.sec.pv-btn', { type: 'button', 'aria-label': 'Dano em ' + nome, title: 'Dano', 'data-fk': 'ed|' + e.id, onclick: () => pvEntrada(e, -1, chave) }, '−'),
            h('button.btn.sec.pv-btn', { type: 'button', 'aria-label': 'Cura em ' + nome, title: 'Cura', 'data-fk': 'ec|' + e.id, onclick: () => pvEntrada(e, 1, chave) }, '+')),
          h('div.combate-mais', null,
            ficha ? h('a.btn.fantasma.icone-so', { href: '#ficha-' + ficha.id, 'aria-label': 'Abrir a ficha de ' + nome, title: 'Abrir ficha' }, A.icone('livro')) :
              doVivo ? h('a.btn.fantasma.icone-so', { href: '#ver-' + doVivo.id, 'aria-label': 'Ver a ficha de ' + nome, title: 'Ver ficha (mesa ao vivo)' }, A.icone('livro')) : null,
            botaoApagar('Tirar ' + nome + ' do combate', () => { M.removerEntrada(m, e.id); salvarJa(); }))));
    }
    function pvEntrada(e, sinal, chave) {
      const q = qtdDe(chave);
      if (!q) { semQtd(chave); return; }
      M.alterarPV(m, e.id, sinal * q);
      salvarJa();
    }
    function adicionarGrupo() {
      if (!m.jogadores.length) { A.aviso('A mesa ainda não tem jogadores. Adicione na aba Jogadores.'); return; }
      const n = M.adicionarGrupo(m);
      if (!n) { A.aviso(M.vagas(m) ? 'O grupo já está no combate.' : 'O combate já tem o máximo de ' + M.LIM.combate + ' combatentes.'); return; }
      salvarJa();
      A.aviso(A.plural(n, 'personagem entrou', 'personagens entraram') + ' no combate. Role as iniciativas ou digite os números.');
    }
    const cheio = () => A.aviso('O combate já tem o máximo de ' + M.LIM.combate + ' combatentes.');
    const enter = (campos, fn) => campos.forEach(c => c.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); fn(); } }));
    function dialogoCriaturas() {
      if (!M.vagas(m)) { cheio(); return; }
      const num = (min, max, v) => h('input.campo', { type: 'number', inputmode: 'numeric', min, max, step: 1, value: v });
      const c = {
        nome: h('input.campo', { type: 'text', maxlength: 70, placeholder: 'Goblin, Lobo, Cultista…' }),
        qtd: num(1, M.LIM.qtd, 1), ca: num(0, 99, 12), pv: num(1, 99999, 10), mod: num(-20, 30, 0),
        formula: h('input.campo', { type: 'text', maxlength: 40, placeholder: 'Ex.: 2d8+2', spellcheck: 'false' }),
        rolarPV: h('input', { type: 'checkbox' }),
        modo: h('select.campo', null, h('option', { value: 'cada' }, 'Rolar para cada uma'), h('option', { value: 'grupo' }, 'Uma rolagem para o grupo todo'), h('option', { value: 'zerada' }, 'Não rolar (fica 0)'))
      };
      let mexeuCaixa = false;
      c.rolarPV.addEventListener('change', () => { mexeuCaixa = true; });
      c.formula.addEventListener('input', () => { if (!mexeuCaixa) c.rolarPV.checked = !!c.formula.value.trim(); });
      let dlg = null;
      const ok = () => {
        const nome = c.nome.value.trim();
        if (!nome) { A.aviso('Dê um nome à criatura.'); c.nome.focus(); return false; }
        if (c.rolarPV.checked && !M.rolar(c.formula.value, () => 1)) { A.aviso('Fórmula de PV inválida. Use algo como 2d8+2.', 'erro'); c.formula.focus(); return false; }
        const novos = mexer(a => M.adicionarCriaturas(a, { nome, qtd: c.qtd.value, ca: c.ca.value, pv: c.pv.value, mod: c.mod.value,
          formula: c.formula.value, rolarPV: c.rolarPV.checked, modo: c.modo.value }));
        if (!novos || !novos.length) cheio();
        else A.aviso(novos.length === 1 ? novos[0].nome + ' entrou no combate.' : novos.length + ' × ' + nome + ' no combate.');
        return undefined;
      };
      dlg = A.dialogo({ titulo: 'Adicionar criaturas', corpo: [
        h('p.dica', null, 'Copie CA, PV e o modificador de Iniciativa do bloco de estatísticas da criatura.'),
        rotulado('Nome', c.nome),
        h('div.linha-campos.mesa-nums', null, rotulado('Quantidade', c.qtd), rotulado('CA', c.ca), rotulado('PV', c.pv), rotulado('Mod. de Iniciativa', c.mod)),
        h('div.linha-campos', null, rotulado('Iniciativa', c.modo), rotulado('Fórmula dos PV (opcional)', c.formula)),
        h('label.alternar', null, c.rolarPV, 'Rolar os PV de cada uma pela fórmula')],
      acoes: [{ txt: 'Cancelar' }, { txt: 'Pôr no combate', cls: 'prim', ico: 'espadas', fn: ok }] });
      enter([c.nome, c.qtd, c.ca, c.pv, c.mod, c.formula], () => { if (ok() !== false) dlg.fechar(); });
      setTimeout(() => c.nome.focus(), 30);
    }
    function dialogoAvulso(pre) {
      pre = pre || {};
      if (!M.vagas(m)) { cheio(); return; }
      const num = (min, max, v) => h('input.campo', { type: 'number', inputmode: 'numeric', min, max, step: 1, value: v });
      const c = {
        nome: h('input.campo', { type: 'text', maxlength: 80, value: pre.nome || '', placeholder: 'Capanga, armadilha…' }),
        ini: num(-99, 99, 10), ca: num(0, 99, 12), pv: num(1, 99999, 10),
        tipo: h('select.campo', null, M.TIPOS.map(([v, r]) => h('option', { value: v, selected: (pre.tipo || 'criatura') === v }, r)))
      };
      let dlg = null;
      const ok = () => {
        const e = mexer(a => M.adicionarAvulso(a, { nome: c.nome.value, ini: c.ini.value, ca: c.ca.value, pv: c.pv.value, tipo: c.tipo.value }));
        if (!e) { cheio(); return undefined; }
        if (ui.aba !== 'combate') { ui.aba = 'combate'; redesenhar(); }
        A.aviso(e.nome + ' entrou no combate.');
        return undefined;
      };
      dlg = A.dialogo({ titulo: pre.nome ? 'Pôr ' + pre.nome + ' no combate' : 'Combatente avulso', corpo: [
        rotulado('Nome', c.nome),
        h('div.linha-campos.mesa-nums', null, rotulado('Iniciativa', c.ini), rotulado('CA', c.ca), rotulado('PV', c.pv), rotulado('Tipo', c.tipo))],
      acoes: [{ txt: 'Cancelar' }, { txt: 'Adicionar', cls: 'prim', fn: ok }] });
      enter([c.nome, c.ini, c.ca, c.pv], () => { if (ok() !== false) dlg.fechar(); });
      setTimeout(() => (pre.nome ? c.ini : c.nome).focus(), 30);
    }
    function dialogoCondicao(e0) {
      const nome = nomeDe(e0, 'Sem nome');
      const livre = h('input.campo', { type: 'text', maxlength: 40, placeholder: 'Ex.: Abençoado, Marcado, Sangrando' });
      let dlg = null;
      const por = cd => {
        const t = String(cd).trim();
        mexer(a => {
          const e = a.combate.lista.find(x => x.id === e0.id);
          if (!e || M.adicionarCondicao(e, t)) return;
          if (/^exaust/i.test(t)) A.aviso('Exaustão já está no nível máximo (6).');
          else if (e.conds.length >= M.LIM.conds) A.aviso('Cada combatente pode ter até ' + M.LIM.conds + ' condições.');
          else A.aviso('Essa condição já está marcada.');
        });
      };
      const tirar = cd => mexer(a => { const e = a.combate.lista.find(x => x.id === e0.id); if (e) M.removerCondicao(e, cd); });
      const tem = new Set((e0.conds || []).map(c => c.toLowerCase()));
      const nivelEx = ((e0.conds || []).map(c => M.EXAUSTAO.exec(c)).find(Boolean) || [])[1];
      const botao = cd => {
        if (cd === 'Exaustão') {
          return h('button.btn.sec' + (nivelEx ? '.ativa' : ''), { type: 'button', onclick: () => { por(cd); dlg.fechar(); },
            title: (nivelEx ? 'Está no nível ' + nivelEx + '. ' : '') + 'Cada clique soma um nível (até 6).' }, nivelEx ? 'Exaustão ' + nivelEx : cd);
        }
        const on = tem.has(cd.toLowerCase());
        return h('button.btn.sec' + (on ? '.ativa' : ''), { type: 'button', 'aria-pressed': on ? 'true' : 'false',
          title: on ? 'Marcada. Clique para tirar.' : M.infoCondicao(cd) || null,
          onclick: () => { if (on) tirar(cd); else por(cd); dlg.fechar(); } }, cd);
      };
      dlg = A.dialogo({ titulo: 'Condições de ' + nome, corpo: [
        h('div.cond-grade', null, M.condicoes().map(botao)),
        h('p.dica', null, 'As marcadas já estão em ' + nome + '; clicar de novo tira. Exaustão sobe um nível por clique (até 6). Na lista do combate, clicar na etiqueta também tira a condição (ou baixa um nível de Exaustão).'),
        rotulado('Outra condição ou efeito', livre)],
      acoes: [{ txt: 'Fechar' }, { txt: 'Pôr condição', cls: 'prim', fn: () => {
        if (!livre.value.trim()) { A.aviso('Escreva a condição ou escolha uma da lista.'); livre.focus(); return false; }
        por(livre.value);
        return undefined;
      } }] });
      enter([livre], () => { if (livre.value.trim()) { por(livre.value); dlg.fechar(); } });
    }

    /* ----- Missões ----- */
    function abaMissoes() {
      return [
        h('div.mesa-barra', null, h('button.btn.prim', { type: 'button', onclick: () => novo('missoes', M.novaMissao(), 'q') }, A.icone('mais'), 'Nova missão')),
        m.missoes.length ? h('div.mesa-cartoes', null, m.missoes.map(cartaoMissao)) :
          vazio('pergaminho', 'Nenhuma missão registrada.', 'Anote quem pediu, o que fazer, o prazo e a recompensa.')
      ];
    }
    function cartaoMissao(q) {
      const nome = nomeDe(q, 'Missão sem título'), f = 'q|' + q.id + '|';
      return h('article.cartao.mcartao', null,
        h('div.mcartao-topo', null,
          linhaTxt(q, 'titulo', f + 'titulo', { max: 120, ph: 'Título da missão', rot: 'Título da missão', cls: 'titulo' }),
          botaoApagar('Apagar ' + nome, () => A.confirmar('Apagar ' + nome + '?', 'A missão sai desta mesa. Não dá para desfazer.', 'Apagar',
            () => mexer(a => { a.missoes = a.missoes.filter(x => x.id !== q.id); }), true))),
        h('div.situacao', null,
          h('select.campo.fino', { 'aria-label': 'Situação de ' + nome, 'data-fk': f + 'status', onchange: e => { q.status = e.target.value; depois(); } },
            M.STATUS.map(([v, r]) => h('option', { value: v, selected: q.status === v }, r))),
          chipDe(M.STATUS, q.status)),
        linhaTxt(q, 'recompensa', f + 'recompensa', { max: 200, ph: 'Recompensa', rot: 'Recompensa de ' + nome, cls: 'fino' }),
        caixaTxt(q, 'desc', f + 'desc', { max: 1500, rows: 4, ph: 'Quem pediu, o que fazer, prazo…', rot: 'Detalhes de ' + nome }));
    }

    /* ----- Sessões ----- */
    function abaSessoes() {
      const total = m.sessoes.length;
      return [
        h('div.mesa-barra', null, h('button.btn.prim', { type: 'button', onclick: () => novo('sessoes', M.novaSessao(), 's') }, A.icone('mais'), 'Registrar sessão')),
        total ? h('div.mesa-sessoes', null, m.sessoes.map((s, i) => cartaoSessao(s, total - i))) :
          vazio('livro', 'O diário da campanha está em branco.', 'Registre cada sessão: o que aconteceu, as decisões e as pontas soltas.')
      ];
    }
    function cartaoSessao(s, n) {
      const f = 's|' + s.id + '|';
      return h('article.cartao.mcartao.sessao', null,
        h('div.mcartao-topo', null,
          A.chip('#' + n, 'forte'),
          linhaTxt(s, 'titulo', f + 'titulo', { max: 120, ph: 'Título da sessão', rot: 'Título da sessão ' + n, cls: 'titulo' }),
          linhaTxt(s, 'data', f + 'data', { max: 40, ph: 'Data', rot: 'Data da sessão ' + n, cls: 'fino.data' }),
          botaoApagar('Apagar a sessão ' + n, () => A.confirmar('Apagar a sessão ' + n + '?', 'O registro desta sessão sai do diário. Não dá para desfazer.', 'Apagar',
            () => mexer(a => { a.sessoes = a.sessoes.filter(x => x.id !== s.id); }), true))),
        caixaTxt(s, 'resumo', f + 'resumo', { max: 6000, rows: 6, ph: 'O que aconteceu, decisões, pontas soltas…', rot: 'Resumo da sessão ' + n }));
    }

    /* ----- Notas ----- */
    function abaNotas() {
      return h('section.cartao', null, h('h2', null, 'Bloco do Mestre'),
        h('p.dica', null, 'Só você vê isto. Salva sozinho enquanto você digita.'),
        caixaTxt(m, 'notas', 'm|notas', { max: 20000, rows: 18, ph: 'Reviravoltas, tabelas, nomes reservas…', rot: 'Bloco do Mestre', cls: 'notas' }));
    }

    const abaMapas = () => (A.abaMapas ? A.abaMapas(m, redesenhar) : null);
    const CORPO = { visao: abaVisao, jogadores: abaJogadores, npcs: abaNpcs, combate: abaCombate, mapas: abaMapas, missoes: abaMissoes, sessoes: abaSessoes, notas: abaNotas };
    if (!CORPO[ui.aba]) ui.aba = 'visao';
    A.trocar(raiz, h('article.mesa', null,
      h('header.ficha-topo', null,
        h('div.ficha-id', null, A.icone('coroa', 'mesa-coroa'), h('div', null, titulo, sub)),
        h('div.ficha-acoes', null,
          h('a.btn.sec', { href: '#mesas' }, A.icone('voltar'), 'Todas as mesas'),
          h('button.btn.sec', { type: 'button', onclick: () => exportarMesa(m) }, A.icone(A.podeBaixar() ? 'baixar' : 'copiar'), A.podeBaixar() ? 'Exportar' : 'Copiar JSON'))),
      A.mesas.grande(m.id) ? h('p.alerta', null, A.icone('alerta'), 'Esta mesa passou do tamanho que cabe na sua conta e está salva só neste navegador. Apague sessões antigas ou encurte textos longos para voltar a sincronizar.') : null,
      h('div.abas.ficha-abas', { role: 'tablist', 'aria-label': 'Seções da mesa' }, ABAS.map(([a, n]) => h('button.aba' + (ui.aba === a ? '.on' : ''), {
        type: 'button', role: 'tab', id: 'aba-mesa-' + a, 'aria-selected': ui.aba === a ? 'true' : 'false', 'aria-controls': 'painel-mesa', 'data-fk': 'ma|' + a,
        onclick: () => { ui.aba = a; redesenhar(); }
      }, n))),
      h('section.ficha-aba.mesa-aba', { role: 'tabpanel', id: 'painel-mesa', 'aria-labelledby': 'aba-mesa-' + ui.aba }, CORPO[ui.aba]())));
  };
})(window.APP, window.DND);
