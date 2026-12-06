/* Forja de Heróis — a ficha pronta, a lista de fichas, importar/exportar e o código da ficha. */
window.APP = window.APP || {};
(function (A, D) {
  'use strict';
  const h = A.h, arr = D.arr;
  const stat = (rot, val, ico, extra) => h('div.stat', null, A.icone(ico), h('span.stat-v', null, String(val)), h('span.stat-r', null, rot), extra || null);

  function blocoAtributos(d) {
    return h('div.atr-grade', null, D.ATR.map(a => h('div.atr-caixa', null,
      h('span.atr-sigla', { title: a.n }, a.n),
      h('span.atr-mod', { title: 'Modificador: o número que entra nos testes' }, A.sinal(d.mod[a.id])),
      h('span.atr-val', { title: 'Valor do atributo' }, String(d.atr[a.id])))));
  }
  const nomeClasses = d => (d.classes.length ? d.classes.map(x => x.c.n + ' ' + x.n + (x.s ? ' (' + x.s.n + ')' : '')).join(' / ') : 'Sem classe');

  /* ---------- testes de resistência ---------- */
  /* Tabela: modificador do atributo + bônus de proficiência (se proficiente) + outros = total. */
  A.tabelaTR = function (d, compacta) {
    const outros = !!d.salvAura;
    const tabela = h('div.tabela-rolagem', null, h('table.tabela.tr-tabela', null,
      h('thead', null, h('tr', null, h('th', null, 'Atributo'), h('th.num', null, 'Mod.'), h('th.num', { title: 'Bônus de proficiência' }, 'Prof.'),
        outros ? h('th.num', null, 'Outros') : null, h('th.num', null, 'Total'))),
      h('tbody', null, D.ATR.map(a => {
        const s = d.salv[a.id];
        return h('tr' + (s.prof ? '.prof' : ''), null,
          h('th', { scope: 'row' }, h('span.tr-n', null, h('span.marca', { 'aria-hidden': 'true' }, s.prof ? '●' : '○'), a.n),
            !compacta && s.prof && s.fontes.length ? h('span.tr-fonte', null, 'proficiente por ' + s.fontes.join(', ')) : null),
          h('td.num', null, A.sinal(s.mod)),
          h('td.num', null, s.prof ? '+' + s.bp : h('span.muted', { title: 'Sem proficiência neste TR' }, '—')),
          outros ? h('td.num', { title: 'Aura de Proteção' }, A.sinal(s.outros)) : null,
          h('td.num.tr-total', null, A.sinal(s.v)));
      }))));
    if (compacta) return tabela;
    return [tabela,
      h('p.legenda', null, '● proficiente: soma o bônus de proficiência (+' + d.bp + ') · ○ só o modificador' + (outros ? ' · Outros = Aura de Proteção' : '')),
      d.trNotas.length ? h('div.tr-notas', null, h('h3', null, 'Vantagens e regras especiais'),
        h('ul', null, d.trNotas.map(n => h('li', null, h('strong', null, n.n),
          n.atr ? h('span.tr-atrs', null, n.atr.map(x => A.chip(D.ATRN[x].a))) : null, ': ' + n.txt)))) : null,
      A.explicaTR(d)];
  };

  /* Explicação para iniciantes, com os números do personagem quando houver. */
  A.explicaTR = function (d) {
    return A.det('explica-tr', h('span', null, A.icone('info'), ' Como funcionam os testes de resistência?'), () => {
      const des = d ? d.salv.des.v : 2;
      const precisa = 15 - des;
      const exemplo = precisa <= 1 ? 'você passa com qualquer resultado' : precisa > 20 ? 'nem um 20 basta: você precisaria de ajuda (bônus extras)' : 'você precisa tirar ' + precisa + ' ou mais no d20';
      const conj = d && d.conj.length ? d.conj[0] : null;
      return h('div.explica', null,
        h('h4', null, 'O que é um TR'),
        h('p', null, 'É a rolagem para resistir a algo que tenta afetar você: uma explosão, um veneno, uma magia que tenta controlar sua mente, uma armadilha. Quem pede é o Mestre, ou a regra da magia ou do efeito, dizendo qual atributo usar e qual é a CD.'),
        h('h4', null, 'Como rolar'),
        h('p', null, 'Role 1d20 e some o bônus do TR desse atributo. Se o total for igual ou maior que a CD (Classe de Dificuldade), você resiste: o efeito não pega ou fica mais fraco, como a magia descreve. Se for menor, você sofre o efeito.'),
        h('p.exemplo', null, (d ? 'Com seus números: seu TR de Destreza é ' + A.sinal(des) : 'Exemplo: com TR de Destreza +2') + '. Contra uma CD 15, ' + exemplo + '.'),
        h('h4', null, 'De onde vem o bônus'),
        h('ul', null,
          h('li', null, h('strong', null, 'Modificador do atributo: '), 'todo personagem soma em todos os TR.'),
          h('li', null, h('strong', null, 'Bônus de proficiência (BP): '), 'só nos TR em que você é proficiente. Cada classe dá dois, mas só a classe inicial conta: entrar em outra classe por multiclasse não dá TR novos. Alguns talentos e características dão mais (ex.: Resiliente).'),
          h('li', null, h('strong', null, 'Outros: '), 'poucos poderes somam um valor fixo, como a Aura de Proteção do Paladino (a partir do nível 6).')),
        h('h4', null, 'Qual atributo resiste a quê'),
        h('ul.tr-usos', null,
          h('li', null, h('strong', null, 'Força: '), 'resistir fisicamente a uma força direta (ser empurrado, preso, esmagado).'),
          h('li', null, h('strong', null, 'Destreza: '), 'sair do caminho do perigo (explosões, baforadas, armadilhas).'),
          h('li', null, h('strong', null, 'Constituição: '), 'aguentar algo tóxico ou desgastante (veneno, doença) e manter a Concentração numa magia ao sofrer dano.'),
          h('li', null, h('strong', null, 'Inteligência: '), 'perceber que uma ilusão é falsa e resistir a certos ataques à mente.'),
          h('li', null, h('strong', null, 'Sabedoria: '), 'resistir a ataques mentais (medo, enfeitiçar, controlar).'),
          h('li', null, h('strong', null, 'Carisma: '), 'afirmar quem você é (contra possessão, banimento e efeitos que tentam arrancar você deste mundo).')),
        h('h4', null, 'TR, teste de atributo e jogada de ataque'),
        h('div.comparar', null, [
          ['Teste de resistência', 'Algo tenta afetar você.', 'Mod. do atributo + BP, se for proficiente nesse TR.', 'A CD de quem causou o efeito.'],
          ['Teste de atributo (perícia)', 'Você tenta fazer algo difícil: escalar, convencer, procurar.', 'Mod. do atributo + BP, se for proficiente na perícia.', 'A CD que o Mestre define.'],
          ['Jogada de ataque', 'Você tenta acertar alguém com arma, golpe ou magia de ataque.', 'Mod. do atributo + BP (com armas, só se for proficiente; com magias, sempre).', 'A Classe de Armadura (CA) do alvo.']
        ].map(([t, q, s, c]) => h('div.comparar-item', null, h('strong', null, t),
          h('dl', null, h('dt', null, 'Quando'), h('dd', null, q), h('dt', null, 'Você soma'), h('dd', null, s), h('dt', null, 'Precisa alcançar'), h('dd', null, c))))),
        h('h4', null, 'Bônus do TR × CD'),
        h('p', null, 'O bônus do TR é o seu número para resistir. A CD é o alvo a alcançar, e quem define é quem criou o efeito. Quando você conjura uma magia que pede TR, a CD é sua e são os alvos que rolam contra ela: CD de magia = 8 + modificador do atributo de conjuração + BP.'),
        conj ? h('p.exemplo', null, 'Sua CD de magia (' + conj.nome + '): 8 + ' + D.ATRN[conj.atr].n + ' (' + A.sinal(conj.mod) + ') + BP (+' + d.bp + ') = ' + conj.cd + '.') : null,
        h('h4', null, 'Vantagem, desvantagem e o 20 natural'),
        h('p', null, 'Com vantagem, role dois d20 e use o maior; com desvantagem, o menor. Se tiver as duas, elas se anulam. Na jogada de ataque, 20 natural sempre acerta e é crítico, e 1 natural sempre erra. Em TR e testes de atributo, o 20 e o 1 não têm efeito automático: vale o total (a exceção são os TR contra a morte).'));
    }, 'explica-det');
  };

  /* Resumo usado na revisão do assistente e na confirmação de nível. */
  A.resumoFicha = function (p, d) {
    const inv = p.inv && p.inv.length ? p.inv : D.montarEquipamento(p).inv;
    return h('div.resumo', null,
      h('div.stats', null, stat('PV máximo', d.pvMax, 'coracao'), stat('Classe de Armadura', d.ca, 'escudo'), stat('Iniciativa', A.sinal(d.iniciativa), 'raio'),
        stat('Deslocamento', A.metros(d.desloc), 'bota'), stat('Proficiência', '+' + d.bp, 'estrela'), stat('Percepção passiva', d.percPassiva, 'olho')),
      blocoAtributos(d),
      h('div.resumo-col', null,
        h('section', null, h('h3', null, 'Testes de resistência (TR)'), A.tabelaTR(d, true), A.explicaTR(d)),
        h('section', null, h('h3', null, 'Perícias treinadas'), h('p', null, d.pericias.filter(x => x.prof).map(x => x.n + ' ' + A.sinal(x.v) + (x.esp ? ' (especialista)' : '')).join(', ') || '—')),
        h('section', null, h('h3', null, 'Características e talentos'), h('p', null, [...d.tracos.map(x => x.n), ...d.carac.filter(x => !x.ehSub).map(x => x.n), ...d.talentos.map(x => x.n)].join(', ') || '—')),
        d.conj.length ? h('section', null, h('h3', null, 'Magias'), d.conj.map(e => {
          const m = p.magias[e.cls] || {};
          const nomes = l => arr(l).map(id => (D.MAG[id] || {}).n).filter(Boolean).join(', ');
          return h('p', null, h('strong', null, e.nome + ': '), (m.truques && m.truques.length ? 'Truques: ' + nomes(m.truques) + '. ' : '') + (m.prep && m.prep.length ? 'Preparadas: ' + nomes(m.prep) + '.' : 'Nenhuma preparada ainda.'));
        })) : null,
        h('section', null, h('h3', null, 'Equipamento'), h('p', null, inv.map(i => i.n + (i.q > 1 ? ' ×' + i.q : '')).join(', ') || '—'))));
  };

  /* Texto das escolhas feitas numa característica. */
  function escolhasDe(p, prefixoKey, esc) {
    return arr(esc).map(e => {
      const v = p.esc[prefixoKey + '.' + e.k];
      const t = D.textoValor(e, v);
      return t ? (e.rot ? e.rot + ': ' : '') + t : '';
    }).filter(Boolean).join(' · ');
  }
  function subEscolhas(p, d, chave) {
    return d.escolhasLista.filter(s => s.key.startsWith(chave + '.')).map(s => { const t = D.textoValor(s.def, p.esc[s.key]); return t ? A.tituloEscolha(s) + ': ' + t : ''; }).filter(Boolean).join(' · ');
  }

  /* ---------- a ficha ---------- */
  /* visita (opcional): a ficha de outra pessoa, só para ler (o mestre vendo quem entrou na mesa ao vivo).
     { ficha, voltar: { href, txt }, nota, rodape } — nada é salvo e os botões que mudam a ficha somem. */
  A.telaFicha = function (raiz, id, visita) {
    const so = !!visita;
    const p = so ? visita.ficha : A.armazem.obter(id);
    if (!p) { A.naoEncontrada(raiz); return; }
    const d = D.derivar(p);
    if (!A.ui.ficha || A.ui.ficha.id !== id) A.ui.ficha = { id, aba: 'carac' };
    const ui = A.ui.ficha;
    const salvar = so ? () => {} : adiar => A.armazem.salvar(p, adiar);
    const redesenhar = () => A.telaFicha(raiz, id, visita);
    if (p.pvAtual == null) p.pvAtual = d.pvMax;
    const esp = D.ESP[p.especie], ant = D.ANT[p.antecedente];

    const mudarPV = v => { p.pvAtual = Math.max(-d.pvMax, Math.min(d.pvMax, Math.round(v) || 0)); salvar(true); A.quandoLivre(redesenhar); };
    const pv = so ? stat('Pontos de Vida', Math.min(p.pvAtual, d.pvMax) + ' / ' + d.pvMax, 'coracao', p.pvTemp ? h('span.stat-x', null, '+' + p.pvTemp + ' temporários') : null) :
    h('div.stat.pv', null, A.icone('coracao'),
      h('div.pv-linha', null,
        h('button.btn.icone-so.sec', { type: 'button', 'aria-label': 'Perder 1 PV', 'data-fk': 'pv-', onclick: () => mudarPV(p.pvAtual - 1) }, A.icone('menos')),
        h('input.campo.pv-input', { type: 'number', inputmode: 'numeric', value: p.pvAtual, 'aria-label': 'PV atuais', 'data-fk': 'pv', onchange: e => mudarPV(+e.target.value) }),
        h('span.pv-max', null, '/ ' + d.pvMax),
        h('button.btn.icone-so.sec', { type: 'button', 'aria-label': 'Recuperar 1 PV', 'data-fk': 'pv+', onclick: () => mudarPV(p.pvAtual + 1) }, A.icone('mais'))),
      h('span.stat-r', null, 'Pontos de Vida'),
      h('label.pv-temp', null, 'Temporários', h('input.campo.mini', { type: 'number', min: 0, inputmode: 'numeric', value: p.pvTemp, 'data-fk': 'pvt',
        onchange: e => { p.pvTemp = Math.max(0, Math.round(+e.target.value) || 0); salvar(true); A.quandoLivre(redesenhar); } })));

    const temMagia = !!(d.conj.length || d.magiasExtra.some(g => g.ids.length));
    const abas = [['carac', 'Características'], ['magias', 'Magias'], ['inv', 'Inventário'], ['prof', 'Proficiências'], ['notas', 'Notas']]
      .filter(([a]) => a !== 'magias' || d.conj.length || d.magiasExtra.length);
    if (!abas.some(([a]) => a === ui.aba)) ui.aba = 'carac';
    const conteudo = ({ carac: abaCarac, magias: abaMagias, inv: abaInv, prof: abaProf, notas: abaNotas })[ui.aba]();

    A.trocar(raiz, h('article.ficha', null,
      h('header.ficha-topo', null,
        h('div.ficha-id', null, d.primeira ? A.emblema(d.primeira.id, 'grande') : null,
          h('div', null, h('h1', null, p.nome || 'Sem nome'),
            h('p.sub', null, 'Nível ' + d.nivel + ' · ' + nomeClasses(d)),
            h('p.sub2', null, [esp && esp.n, ant && ant.n, p.jogador ? 'Jogador: ' + p.jogador : ''].filter(Boolean).join(' · ')))),
        so ? h('div.ficha-acoes', null,
          h('a.btn.sec', { href: visita.voltar.href }, A.icone('voltar'), visita.voltar.txt),
          D.codigo ? h('button.btn.sec', { type: 'button', onclick: () => A.mostrarCodigo(p) }, A.icone('compartilhar'), 'Código da ficha') : null,
          D.codigo ? h('button.btn.sec', { type: 'button', onclick: () => salvarCopia(p) }, A.icone('mais'), 'Salvar cópia nas minhas fichas') : null) :
        h('div.ficha-acoes', null,
          d.nivel < 20 ? h('a.btn.prim', { href: '#nivel-' + p.id }, A.icone('nivel'), 'Subir de nível') : null,
          h('a.btn.sec', { href: '#ajustar-' + p.id }, A.icone('editar'), 'Escolhas'),
          h('a.btn.sec', { href: '#papel-' + p.id }, A.icone('pergaminho'), 'Ficha de papel'),
          temMagia ? h('a.btn.sec', { href: '#grimorio-' + p.id }, A.icone('livro'), 'Grimório') : null,
          D.codigo ? h('button.btn.sec', { type: 'button', onclick: () => A.mostrarCodigo(p) }, A.icone('compartilhar'), 'Código da ficha') : null,
          A.podeBaixar() ? h('button.btn.sec', { type: 'button', onclick: () => exportar([p]) }, A.icone('baixar'), 'Exportar') :
            h('button.btn.sec', { type: 'button', onclick: () => A.mostrarTexto(arquivo(p), JSON.stringify(pacote([p]), null, 2)) }, A.icone('copiar'), 'Copiar JSON'))),
      so && visita.nota ? h('p.faixa-visita', null, A.icone('olho'), h('span', null, visita.nota)) : null,
      d.pend.length && !so ? h('a.faixa-pend', { href: '#ajustar-' + p.id }, A.icone('alerta'),
        h('span', null, A.plural(d.pend.length, 'escolha pendente', 'escolhas pendentes') + ': ' + d.pend.slice(0, 3).map(x => x.s ? A.tituloEscolha(x.s) : 'magias de ' + x.e.nome).join(', ') + (d.pend.length > 3 ? '…' : '')),
        h('span.faixa-acao', null, 'Resolver', A.icone('seta'))) : null,
      d.avisos.length ? h('ul.avisos', null, d.avisos.map(x => h('li', null, x))) : null,
      h('section.stats.ficha-stats', { 'aria-label': 'Números principais' },
        h('div.stat', { title: d.caDet }, A.icone('escudo'), h('span.stat-v', null, String(d.ca)), h('span.stat-r', null, 'Classe de Armadura'), h('span.stat-x', null, d.caDet)),
        stat('Iniciativa', A.sinal(d.iniciativa), 'raio', h('span.stat-x', null,
          (d.iniDet.length > 1 ? d.iniDet.map(x => x.n + ' ' + A.sinal(x.v)).join(' + ') : 'Teste de Destreza') +
          (d.iniVant.length ? ' · vantagem (' + d.iniVant.join(', ') + ')' : ''))),
        stat('Deslocamento', A.metros(d.desloc), 'bota'),
        pv,
        stat('Proficiência', '+' + d.bp, 'estrela'),
        stat('Percepção passiva', d.percPassiva, 'olho', d.visao ? h('span.stat-x', null, 'Visão no escuro ' + A.metros(d.visao)) : null),
        so ? stat('Dados de Vida', d.dadosVida.join(' + '), 'descanso') :
        h('div.stat.descanso', null, h('button.btn.sec', { type: 'button', onclick: () => {
          A.confirmar('Descanso longo', 'Recupera todos os PV, zera os PV temporários e devolve os espaços de magia gastos.', 'Descansar', () => {
            p.pvAtual = d.pvMax; p.pvTemp = 0; p.gastos = {}; salvar(); redesenhar(); A.aviso('Descanso longo feito.');
          });
        } }, A.icone('descanso'), 'Descanso longo'), h('span.stat-x', null, 'Dados de Vida: ' + d.dadosVida.join(' + ')))),
      so ? null : painelSinergia(),
      h('div.ficha-grade', null,
        h('div.ficha-col', null,
          h('section.cartao.c-atributos', null, h('h2', null, 'Atributos'), blocoAtributos(d)),
          h('section.cartao.c-tr', { id: 'testes-resistencia' }, h('h2', null, 'Testes de resistência (TR)'),
            h('p.dica', null, 'Quando algo tenta afetar você, role 1d20 + o total do atributo pedido e tente igualar ou passar a CD.'),
            A.tabelaTR(d))),
        h('section.cartao.c-pericias', null, h('h2', null, 'Perícias'), A.tabelaPericias(d),
          h('p.legenda', null, '● proficiente · ◆ especialista (dobro do bônus)' + (d.pau ? ' · ½ do bônus nas demais (Pau para Toda Obra)' : '') +
            (d.furtDesv || d.armSemTreino ? ' · desv. = desvantagem por causa da armadura' : '')),
          h('p.dica', null, 'Teste de perícia: 1d20 + o valor ao lado, contra a CD que o Mestre definir.')),
        h('section.cartao.c-ataques', null, h('h2', null, 'Ataques'), tabelaAtaques(d),
          h('p.dica', null, 'Para atacar: 1d20 + Ataque. Se igualar ou passar a CA do alvo, acerta e você rola o Dano. 20 natural é crítico: role os dados de dano duas vezes.'),
          d.recursos.length ? [h('h3', null, 'Recursos'), h('ul.recursos', null, d.recursos.map(r => h('li', null,
            h('strong', null, r.n), h('span.rec-v', null, String(r.v)), r.x ? h('span.muted', null, r.x) : null, h('span.rec-f', null, r.fonte))))] : null)),
      h('div.abas.ficha-abas', { role: 'tablist', 'aria-label': 'Seções da ficha' }, abas.map(([a, n]) => h('button.aba' + (ui.aba === a ? '.on' : ''), {
        type: 'button', role: 'tab', 'aria-selected': ui.aba === a ? 'true' : 'false', 'data-fk': 'fa|' + a, onclick: () => { ui.aba = a; redesenhar(); }
      }, n))),
      h('section.ficha-aba', { role: 'tabpanel' }, conteudo),
      so ? h('footer.ficha-rodape', null, h('p.muted', null, visita.rodape || 'Ficha só para ler: quem muda é o dono dela.')) :
      h('footer.ficha-rodape', null,
        h('p.muted', null, 'Criada em ' + A.data(p.criado) + (p.atualizado ? ' · atualizada em ' + A.data(p.atualizado) : '')),
        h('div.ficha-acoes', null,
          d.nivel > 1 ? h('button.btn.sec', { type: 'button', onclick: desfazer }, A.icone('desfazer'), 'Desfazer último nível') : null,
          h('button.btn.perigo', { type: 'button', onclick: () => A.excluirFicha(p) }, A.icone('lixo'), 'Excluir ficha')))));

    /* Avisos de sinergia (regras em js/avisos.js). Só alertam: nada aqui muda o personagem.
       "Ignorar este aviso" guarda o id em p.avisosIgnorados, que vai junto no exportar/importar. */
    function painelSinergia() {
      const todos = D.avisos ? D.avisos.avaliar(p, D, d) : [];
      if (!todos.length) return null;
      const sep = D.avisos.separar(p, todos), ignorados = sep.ignorados;
      const alertas = sep.ativos.filter(a => a.nivel === 'alerta'), dicas = sep.ativos.filter(a => a.nivel !== 'alerta');
      const ordem = alertas.concat(dicas);
      const focar = fk => { const el = [...document.querySelectorAll('[data-fk]')].find(x => x.dataset.fk === fk); if (el) el.focus(); };
      const mostrarDeNovo = () => {
        p.avisosIgnorados = [];
        salvar(); redesenhar(); focar('sin-titulo');
        A.aviso(ignorados.length === 1 ? 'O aviso ignorado voltou para o painel.' : 'Os ' + ignorados.length + ' avisos ignorados voltaram para o painel.');
      };
      const restaurar = h('p.sinergia-ignorados' + (ordem.length ? '' : '.so'), null,
        A.plural(ignorados.length, 'aviso de sinergia ignorado', 'avisos de sinergia ignorados') + ' nesta ficha. ',
        h('button.link', { type: 'button', 'data-fk': 'sin-mostrar', onclick: mostrarDeNovo }, 'Mostrar de novo'));
      /* tudo ignorado: o painel some e fica só o caminho de volta */
      if (!ordem.length) return restaurar;
      const ignorar = a => {
        const i = ordem.indexOf(a), prox = ordem[i + 1] || ordem[i - 1];
        p.avisosIgnorados = [...new Set((p.avisosIgnorados || []).concat(a.id))];
        salvar(); redesenhar();
        focar(prox ? 'sin|' + prox.id : 'sin-mostrar');
        A.aviso('Aviso ignorado. Para ver de novo, use "Mostrar de novo".');
      };
      const item = a => h('li.sinergia-item.nv-' + a.nivel, null,
        h('h4.si-tit', null, A.icone(a.nivel === 'alerta' ? 'alerta' : 'info'), h('span', null, a.titulo)),
        h('p.si-exp', null, a.explicacao),
        a.sugestao ? h('p.si-sug', null, h('strong', null, 'Sugestão: '), a.sugestao) : null,
        h('button.btn.fantasma.si-ign', { type: 'button', 'data-fk': 'sin|' + a.id, 'aria-label': 'Ignorar este aviso: ' + a.titulo, onclick: () => ignorar(a) },
          A.icone('x'), 'Ignorar este aviso'));
      const grupo = (lista, titulo, sub) => (lista.length ? h('div.sinergia-grupo', null,
        h('h3', null, titulo, h('span.sinergia-sub', null, sub)), h('ul.sinergia-lista', null, lista.map(item))) : null);
      return h('section.sinergia', { 'aria-labelledby': 'sin-titulo' },
        h('div.sinergia-topo', null,
          h('h2', { id: 'sin-titulo', tabindex: '-1', 'data-fk': 'sin-titulo' }, 'Avisos de sinergia'),
          h('span.sinergia-conta', null, alertas.length ? A.chip(A.plural(alertas.length, 'alerta', 'alertas'), 'alerta') : null,
            dicas.length ? A.chip(A.plural(dicas.length, 'dica', 'dicas'), 'forte') : null)),
        h('p.dica', null, 'Sugestões para o personagem render mais. Nada aqui bloqueia escolhas ou muda a ficha: se algo for de propósito, é só ignorar.'),
        grupo(alertas, 'Alertas', 'não funciona com o que você usa hoje'),
        grupo(dicas, 'Dicas', 'ajustes que podem render mais'),
        ignorados.length ? restaurar : null);
    }

    function desfazer() {
      const ult = p.niveis[p.niveis.length - 1], c = D.CLS[ult.c];
      A.confirmar('Desfazer o nível ' + d.nivel + '?', 'Remove o último nível (' + c.n + ') e as escolhas feitas nele. Os PV rolados nesse nível se perdem.', 'Desfazer nível', () => {
        p.niveis.pop();
        D.podar(p);
        const d1 = D.derivar(p);
        p.pvAtual = Math.min(p.pvAtual == null ? d1.pvMax : p.pvAtual, d1.pvMax);
        salvar(); redesenhar(); A.aviso('Nível desfeito.');
      }, true);
    }

    function abaCarac() {
      const grupos = [];
      if (esp) grupos.push({ t: 'Espécie: ' + esp.n, esc: d.escolhasLista.filter(s => s.key.startsWith('esp.') && !s.sub).map(s => { const t = D.textoValor(s.def, p.esc[s.key]); return t ? A.tituloEscolha(s) + ': ' + t : ''; }).filter(Boolean).join(' · '),
        itens: d.tracos.map(x => ({ n: x.n, d: x.d })) });
      d.classes.forEach(x => {
        const itens = d.carac.filter(f => f.cls === x.id).sort((a, b) => a.nivel - b.nivel).map(f => {
          if (f.ehSub) return { n: x.s ? 'Subclasse: ' + x.s.n : f.n, fonte: x.c.n + ' ' + f.nivel, d: x.s ? x.s.d : 'Ainda não escolhida.', esc: x.s ? '' : 'Pendente' };
          return { n: f.n, fonte: (f.subId ? x.s.n : x.c.n) + ' ' + f.nivel, d: f.d, esc: escolhasDe(p, f.key, f.f.esc) };
        });
        grupos.push({ t: x.c.n + ' ' + x.n + (x.s ? ' · ' + x.s.n : ''), itens });
      });
      if (d.talentos.length) grupos.push({ t: 'Talentos', itens: d.talentos.map(t => ({ n: t.n, fonte: t.fonte, d: t.d,
        esc: [D.textoValor({ tipo: 'talento' }, t.val) !== t.n ? D.textoValor({ tipo: 'talento' }, t.val) : '', subEscolhas(p, d, t.key + '.' + t.id)].filter(Boolean).join(' · ') })) });
      const listaDe = (ids, idx, t) => (ids.length ? grupos.push({ t, itens: ids.map(i => ({ n: idx[i].n, d: idx[i].d, extra: idx[i].pf })) }) : 0);
      listaDe(d.invocacoes, D.INV, 'Invocações Místicas');
      listaDe(d.metamagias, D.META, 'Metamagias');
      listaDe(d.manobras, D.MAN, 'Manobras');
      return grupos.map(g => h('section.grupo-carac', null, h('h2', null, g.t), g.esc ? h('p.carac-esc', null, A.icone('check'), g.esc) : null, A.listaCarac(g.itens)));
    }

    function abaMagias() {
      const out = [];
      if (!so && temMagia) out.push(h('p.dica.grim-convite', null, A.icone('livro'), h('span', null, 'Quer as magias no papel? ',
        h('a', { href: '#grimorio-' + p.id }, 'Monte o grimório em livreto'), ': folhas A4 dobradas ao meio, com capa, as magias separadas por nível e um índice.')));
      if (d.slots.length || d.pacto) {
        const linha = (rot, qtd, chave) => {
          const usados = Math.min(qtd, p.gastos[chave] || 0);
          return h('div.espacos-linha', null, h('span.espacos-rot', null, rot),
            h('span.espacos', null, Array.from({ length: qtd }, (_, i) => h('button.espaco' + (i < usados ? '.gasto' : ''), {
              type: 'button', 'aria-pressed': i < usados ? 'true' : 'false', 'aria-label': rot + ': espaço ' + (i + 1) + (i < usados ? ' gasto' : ' livre'), 'data-fk': 'esp|' + chave + i,
              disabled: so, onclick: () => { p.gastos[chave] = i < usados ? i : i + 1; salvar(true); redesenhar(); }
            }))), h('span.muted', null, (qtd - usados) + ' de ' + qtd));
        };
        out.push(h('section.cartao', null, h('h2', null, 'Espaços de magia'),
          h('p.dica', null, so ? 'Círculos cheios são espaços que o jogador marcou como gastos.' : 'Toque num círculo para marcar um espaço gasto. O descanso longo devolve tudo.'),
          d.slots.map((q, i) => linha('Nível ' + (i + 1), q, 'n' + (i + 1))),
          d.pacto ? linha('Pacto (nível ' + d.pacto.nv + ')', d.pacto.qtd, 'pacto') : null,
          d.pacto ? h('p.dica', null, 'Os espaços de Magia de Pacto voltam também no descanso curto.') : null));
      }
      d.conj.forEach(e => {
        const m = p.magias[e.cls] || {};
        const truques = arr(m.truques).map(x => D.MAG[x]).filter(Boolean);
        const prep = arr(m.prep).map(x => ({ m: D.MAG[x], nota: '' })).filter(x => x.m);
        e.sempre.forEach(x => { if (D.MAG[x.id] && !prep.some(y => y.m.id === x.id)) prep.push({ m: D.MAG[x.id], nota: x.nota || 'sempre' }); });
        prep.sort((a, b) => a.m.nv - b.m.nv || a.m.n.localeCompare(b.m.n, 'pt'));
        const porNivel = {};
        prep.forEach(x => { (porNivel[x.m.nv] = porNivel[x.m.nv] || []).push(x); });
        out.push(h('section.cartao.conj', null,
          h('div.conj-topo', null, h('h2', null, e.nome),
            h('div.conj-nums', null, A.chip('Atributo: ' + D.ATRN[e.atr].n), A.chip('CD ' + e.cd, 'forte'), A.chip('Ataque ' + A.sinal(e.atq), 'forte')),
            so ? null : h('a.btn.sec', { href: '#ajustar-' + p.id, onclick: () => { A.ajuste = null; } }, A.icone('editar'), 'Trocar magias')),
          contaMagia(e.atr, e.mod, d.bp, e.cd, e.atq),
          d.armSemTreino ? h('p.alerta', null, A.icone('alerta'), 'Você está de armadura sem treino: não pode conjurar magias.') : null,
          e.foco ? h('p.dica', null, 'Foco de conjuração: ' + e.foco + '.') : null,
          truques.length ? [h('h3', null, 'Truques'), truques.map(x => A.linhaMagia(x, { ctx: 'f' + e.cls }))] : null,
          Object.keys(porNivel).sort((a, b) => a - b).map(nv => [h('h3', null, 'Nível ' + nv), porNivel[nv].map(x => A.linhaMagia(x.m, { ctx: 'f' + e.cls, nota: x.nota }))]),
          e.grimorio ? A.det('grim-' + p.id, 'Grimório (' + arr(m.grim).length + ' magias)', () => arr(m.grim).map(x => D.MAG[x]).filter(Boolean).sort((a, b) => a.nv - b.nv).map(x => A.linhaMagia(x, { ctx: 'g' + e.cls }))) : null));
      });
      /* magias de talentos, espécie e subclasses: junta os grupos da mesma fonte */
      const grupos = [];
      d.magiasExtra.filter(g => g.ids.length).forEach(g => {
        const itens = g.ids.filter(id => D.MAG[id]).map(id => ({ id, nota: g.nota || (g.livre && D.MAG[id].nv > 0 ? 'grátis 1×/descanso longo' : g.ritual ? 'ritual' : '') }));
        const ja = grupos.find(x => x.fonte === g.fonte && x.atr === g.atr);
        if (ja) itens.forEach(i => { if (!ja.itens.some(j => j.id === i.id)) ja.itens.push(i); });
        else grupos.push({ fonte: g.fonte, atr: g.atr, cd: g.cd, atq: g.atq, key: g.key, itens });
      });
      grupos.forEach(g => out.push(h('section.cartao.conj', null,
        h('div.conj-topo', null, h('h2', null, g.fonte),
          g.atr ? h('div.conj-nums', null, A.chip('Atributo: ' + D.ATRN[g.atr].n), A.chip('CD ' + g.cd, 'forte'), A.chip('Ataque ' + A.sinal(g.atq), 'forte')) : null),
        g.atr ? contaMagia(g.atr, g.mod, d.bp, g.cd, g.atq) : null,
        g.itens.sort((a, b) => D.MAG[a.id].nv - D.MAG[b.id].nv).map(x => A.linhaMagia(D.MAG[x.id], { ctx: 'x' + g.key, nota: x.nota })))));
      if (!out.length) out.push(h('p.vazio', null, 'Nenhuma magia.'));
      return out;
    }

    function abaInv() {
      if (so) {
        const veste = p.veste.arm && D.ARMADURAS[p.veste.arm] ? D.ARMADURAS[p.veste.arm].n : 'nenhuma armadura';
        return [h('section.cartao', null, h('h2', null, 'O que está vestindo'),
          h('p', null, 'Armadura: ' + veste + (p.veste.esc ? ' · usando escudo' : '') + '. CA ' + d.ca + ' (' + d.caDet + ').')),
        h('section.cartao', null, h('h2', null, 'Itens'),
          p.inv.length ? h('ul.itens', null, p.inv.map(it => h('li.item', null,
            h('div.item-n', null, h('strong', null, it.n), A.descreverItem(it) ? h('span.muted', null, A.descreverItem(it)) : null),
            h('div.item-q', null, h('span.item-qv', { 'aria-label': 'Quantidade' }, '×' + it.q))))) :
            h('p.vazio', null, 'Mochila vazia (ou o inventário não veio junto com a ficha).'),
          h('p', null, 'Peças de ouro: ' + A.preco(p.po || 0) + '.'))];
      }
      const linhaItem = (it, i) => h('li.item', null,
        h('div.item-n', null, h('strong', null, it.n), A.descreverItem(it) ? h('span.muted', null, A.descreverItem(it)) : null),
        h('div.item-q', null,
          h('button.btn.icone-so.sec', { type: 'button', 'aria-label': 'Menos ' + it.n, 'data-fk': 'iq-' + i, onclick: () => { it.q = Math.max(0, it.q - 1); if (!it.q) p.inv.splice(i, 1); salvar(true); redesenhar(); } }, A.icone('menos')),
          h('span.item-qv', null, String(it.q)),
          h('button.btn.icone-so.sec', { type: 'button', 'aria-label': 'Mais ' + it.n, 'data-fk': 'iq+' + i, onclick: () => { it.q = Math.min(9999, it.q + 1); salvar(true); redesenhar(); } }, A.icone('mais')),
          h('button.btn.icone-so.fantasma', { type: 'button', 'aria-label': 'Remover ' + it.n, onclick: () => { p.inv.splice(i, 1); if (it.k === 'r' && p.veste.arm === it.id) p.veste.arm = ''; salvar(); redesenhar(); } }, A.icone('lixo'))));
      const armaduras = p.inv.filter(i => i.k === 'r' && D.ARMADURAS[i.id] && D.ARMADURAS[i.id].t !== 'escudo');
      const novoNome = h('input.campo', { type: 'text', maxlength: 120, placeholder: 'Ex.: Corda de seda (15 m)', 'aria-label': 'Nome do item', 'data-fk': 'inv-novo' });
      const adicionar = () => { const n = novoNome.value.trim(); if (!n) return; p.inv.push({ k: 'x', n, q: 1 }); salvar(); redesenhar(); };
      novoNome.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); adicionar(); } });
      return [h('section.cartao', null, h('h2', null, 'O que está vestindo'),
        h('div.linha-campos', null,
          h('label.campo-rot', null, 'Armadura', h('select.campo', { 'data-fk': 'veste', onchange: e => { p.veste.arm = e.target.value; salvar(); redesenhar(); } },
            h('option', { value: '' }, 'Nenhuma'), armaduras.map(i => h('option', { value: i.id, selected: p.veste.arm === i.id }, i.n)))),
          h('label.alternar', null, h('input', { type: 'checkbox', checked: p.veste.esc, onchange: e => { p.veste.esc = e.target.checked; salvar(); redesenhar(); } }), 'Usando escudo')),
        h('p.dica', null, 'CA atual: ' + d.ca + ' (' + d.caDet + ').'),
        d.escudo && !d.escudoOk ? h('p.alerta', null, A.icone('alerta'), 'Sem treino com escudos: o escudo não soma na CA.') : null,
        d.armSemTreino ? h('p.alerta', null, A.icone('alerta'), 'Sem treino com esta armadura: desvantagem em testes, TR e ataques de Força e Destreza, e não pode conjurar.') : null,
        d.furtDesv ? h('p.dica', null, 'Esta armadura dá desvantagem em Furtividade.') : null),
      h('section.cartao', null, h('h2', null, 'Itens'),
        p.inv.length ? h('ul.itens', null, p.inv.map(linhaItem)) : h('p.vazio', null, 'Mochila vazia.'),
        h('div.linha-campos.adicionar', null, novoNome, h('button.btn.sec', { type: 'button', onclick: adicionar }, A.icone('mais'), 'Adicionar item escrito'))),
      h('section.cartao.loja', null, h('h2', null, 'Loja'),
        h('p.dica', null, 'Preços do Livro do Jogador 2024. "Comprar" desconta das suas peças de ouro; "Adicionar grátis" coloca o item sem pagar (achado, presente, recompensa).'),
        loja()),
      h('section.cartao', null, h('h2', null, 'Dinheiro'),
        h('label.campo-rot', null, 'Peças de ouro (PO)', h('input.campo.curto', { type: 'number', min: 0, step: 'any', inputmode: 'decimal', value: p.po, 'data-fk': 'po',
          onchange: e => { p.po = Math.max(0, Math.round((+e.target.value || 0) * 100) / 100); salvar(true); A.quandoLivre(redesenhar); } })))];
    }

    /* Loja: armas, armaduras, pacotes, munição, focos e equipamento de aventura, com preço e o que muda para o personagem. */
    function loja() {
      const st = A.ui.loja = A.ui.loja || { sel: '' };
      const info = h('div.loja-info', { 'aria-live': 'polite' });
      const item = cod => {
        const [t, k] = String(cod).split(':');
        if (t === 'a' && D.ARMAS[k]) {
          const w = D.ARMAS[k], prof = d.profArma(w);
          return { n: w.n, po: D.PRECO_ARMA[k] || 0, desc: A.descreverItem({ k: 'a', id: k }) + ' · maestria ' + D.MAESTRIAS[w.m].n,
            st: prof ? 'Você tem proficiência com esta arma.' : 'Sem proficiência: o bônus de proficiência não entra no ataque.', ruim: !prof, novo: () => D.itemDe(cod, p) };
        }
        if (t === 'r' && D.ARMADURAS[k]) {
          const a = D.ARMADURAS[k], treino = d.treino.has(a.t);
          let ca = '';
          if (a.t !== 'escudo') {
            const lim = a.t === 'media' && d.ef.desMedia ? Math.max(a.des, d.ef.desMedia) : a.des;
            ca = ' Vestindo: CA ' + (a.ca + Math.min(d.mod.des, lim) + (treino ? d.ef.caArmadura : 0) + (d.escudoOk ? 2 : 0)) + ' (hoje ' + d.ca + ').';
          }
          return { n: a.n, po: a.po, desc: A.descreverItem({ k: 'r', id: k }) + (a.for ? ' · exige Força ' + a.for : '') + (a.furt ? ' · desvantagem em Furtividade' : ''),
            st: treino ? 'Você tem treino.' + ca : a.t === 'escudo' ? 'Sem treino com escudos: não somaria na CA.' : 'Sem treino: desvantagem em Força e Destreza e não pode conjurar.', ruim: !treino, novo: () => D.itemDe(cod, p) };
        }
        if (t === 'p' && D.PACOTES[k]) return { n: D.PACOTES[k].n, po: D.PACOTES[k].po, desc: D.PACOTES[k].itens, novo: () => D.itemDe(cod, p) };
        const x = t === 'x' && D.LOJA.find(y => y.id === k);
        return x ? { n: x.n, po: x.po, desc: x.d, novo: () => ({ k: 'x', n: x.n, q: 1 }) } : null;
      };
      const juntar = it => {
        const ig = p.inv.find(x => x.k === it.k && (it.k === 'x' ? x.n === it.n : x.id === it.id));
        if (ig) ig.q += it.q; else p.inv.push(it);
      };
      const levar = pagar => {
        const it = item(st.sel); if (!it) return;
        if (pagar) {
          if ((p.po || 0) + 1e-9 < it.po) { A.aviso('Ouro insuficiente: ' + it.n + ' custa ' + A.preco(it.po) + ' e você tem ' + A.preco(p.po || 0) + '.', 'erro'); return; }
          p.po = Math.round(((p.po || 0) - it.po) * 100) / 100;
        }
        juntar(it.novo());
        salvar(); redesenhar();
        A.aviso(it.n + (pagar ? ' comprado por ' + A.preco(it.po) + '.' : ' adicionado.'));
      };
      const mostrar = () => {
        const it = item(st.sel);
        A.trocar(info, it ? [
          h('p.loja-desc', null, h('strong', null, it.n + ' · ' + A.preco(it.po)), it.desc ? ' — ' + it.desc : ''),
          it.st ? h('p' + (it.ruim ? '.alerta' : '.loja-ok'), null, it.ruim ? A.icone('alerta') : A.icone('check'), it.st) : null,
          h('div.ficha-acoes', null,
            h('button.btn.prim', { type: 'button', onclick: () => levar(true) }, A.icone('moeda'), 'Comprar por ' + A.preco(it.po)),
            h('button.btn.sec', { type: 'button', onclick: () => levar(false) }, A.icone('mais'), 'Adicionar grátis'))]
          : h('p.muted', null, 'Escolha um item para ver o preço e os detalhes. Você tem ' + A.preco(p.po || 0) + '.'));
      };
      const op = (cod, n, po) => h('option', { value: cod, selected: st.sel === cod }, n + ' — ' + A.preco(po));
      const grupo = (rot, ops) => h('optgroup', { label: rot }, ops);
      const sel = h('select.campo', { 'aria-label': 'Item da loja', 'data-fk': 'loja-sel', onchange: e => { st.sel = e.target.value; mostrar(); } },
        h('option', { value: '' }, 'Escolha um item…'),
        grupo('Armas simples', Object.keys(D.ARMAS).filter(k => D.ARMAS[k].c === 'simples').map(k => op('a:' + k, D.ARMAS[k].n, D.PRECO_ARMA[k] || 0))),
        grupo('Armas marciais', Object.keys(D.ARMAS).filter(k => D.ARMAS[k].c === 'marcial').map(k => op('a:' + k, D.ARMAS[k].n, D.PRECO_ARMA[k] || 0))),
        grupo('Armaduras e escudo', Object.keys(D.ARMADURAS).map(k => op('r:' + k, D.ARMADURAS[k].n, D.ARMADURAS[k].po))),
        grupo('Pacotes', Object.keys(D.PACOTES).map(k => op('p:' + k, D.PACOTES[k].n, D.PACOTES[k].po))),
        ['Munição', 'Focos de conjuração', 'Equipamento de aventura'].map(g => grupo(g, D.LOJA.filter(x => x.g === g).map(x => op('x:' + x.id, x.n, x.po)))));
      mostrar();
      return [h('label.campo-rot.loja-sel', null, 'Item', sel), info];
    }

    function abaProf() {
      const linhas = [
        ['Testes de resistência', D.ATR.filter(a => d.salv[a.id].prof).map(a => a.n).join(', ') || 'Nenhum'],
        ['Armaduras', [...d.treino].map(t => D.TREINO_ARMADURA[t]).join(', ') || 'Nenhuma'],
        ['Armas', A.armasTxt([...d.armas])],
        ['Ferramentas', d.ferramentas.join(', ') || 'Nenhuma'],
        ['Idiomas', d.idiomas.map(x => x.n).join(', ')],
        ['Resistências', d.res.map(r => r.t + ' (' + r.fonte + ')').join(', ') || 'Nenhuma'],
        ['Sentidos', d.visao ? 'Visão no escuro ' + A.metros(d.visao) : 'Normais'],
        ['Tamanho', d.tamanho || '—'],
        ['Dados de Vida', d.dadosVida.join(' + ')]
      ];
      return [h('section.cartao', null, h('h2', null, 'Proficiências e traços'), h('dl.fatos.lista', null, linhas.map(([t, v]) => h('div.fato', null, h('dt', null, t), h('dd', null, v))))),
        d.maestrias.length ? h('section.cartao', null, h('h2', null, 'Maestria em armas'), h('ul.mini-lista', null, d.maestrias.map(w => {
          const a = D.ARMAS[w], m = D.MAESTRIAS[a.m];
          return h('li', null, h('strong', null, a.n + ' · ' + m.n + ': '), m.d);
        }))) : null];
    }

    function abaNotas() {
      if (so) return h('section.cartao', null, h('h2', null, 'Notas'),
        p.notas.trim() ? h('div.notas-ler', null, p.notas) : h('p.vazio', null, 'Sem notas (ou as notas não vieram junto com a ficha).'));
      const area = h('textarea.campo.notas', { rows: 12, maxlength: 20000, 'data-fk': 'notas', placeholder: 'Aparência, personalidade, história, aliados, tesouros…', 'aria-label': 'Notas' });
      area.value = p.notas;
      area.addEventListener('input', () => { p.notas = area.value; salvar(true); });
      return h('section.cartao', null, h('h2', null, 'Notas'), area, h('p.dica', null, 'Salva sozinho enquanto você escreve.'));
    }
  };

  function tabelaAtaques(d) {
    return h('div.tabela-rolagem', null, h('table.tabela.ataques', null,
      h('thead', null, h('tr', null, h('th', null, 'Arma'), h('th', null, 'Ataque'), h('th', null, 'Dano'), h('th', null, 'Detalhes'))),
      h('tbody', null, d.ataques.map(a => h('tr', null,
        h('th', { scope: 'row' }, a.n, !a.prof ? h('span.muted.bloco', null, 'sem proficiência') : null),
        h('td.num', null, A.sinal(a.atq), h('span.atq-conta', null, D.ATRN[a.atr].a + ' ' + A.sinal(a.mod) + (a.bp ? ' + BP ' + a.bp : '') + (a.extra ? ' + ' + a.extra : ''))),
        h('td', null, a.dano + ' ' + a.tipo, a.v ? h('span.muted.bloco', null, 'duas mãos: ' + a.v) : null),
        h('td', null, [a.alc, ...a.props].filter(Boolean).join(', '),
          a.maestria ? h('span.bloco', { title: a.maestria.d }, A.chip('Maestria: ' + a.maestria.n, 'ouro')) : null,
          a.notas && a.notas.length ? h('ul.atq-notas', null, a.notas.map(n => h('li', null, n))) : null))))));
  }
  A.tabelaAtaques = tabelaAtaques;
  /* Conta da CD e do ataque de magia, para o jogador entender de onde vêm os números. */
  const contaMagia = (atr, mod, bp, cd, atq) => h('p.conta-magia', null,
    'CD das suas magias = 8 + ' + D.ATRN[atr].n + ' (' + A.sinal(mod) + ') + BP (+' + bp + ') = ' + cd + '. Quem for alvo rola um TR contra ela. ',
    'Ataque mágico = ' + D.ATRN[atr].n + ' (' + A.sinal(mod) + ') + BP (+' + bp + ') = ' + A.sinal(atq) + ', contra a CA do alvo.');

  /* ---------- exportar / importar ---------- */
  const pacote = lista => ({ formato: 'forja-de-herois', versao: 1, exportado: new Date().toISOString(), fichas: lista });
  const arquivo = p => (D.slug(p.nome || 'ficha') || 'ficha') + '.json';
  function exportar(lista, nome) { A.baixar(nome || (lista.length === 1 ? arquivo(lista[0]) : 'fichas-forja-de-herois.json'), JSON.stringify(pacote(lista), null, 2)); }
  A.importarTexto = function (texto) {
    let o;
    try { o = JSON.parse(texto); } catch (e) { A.aviso('Esse arquivo não é um JSON válido.', 'erro'); return 0; }
    const lista = Array.isArray(o) ? o : o && Array.isArray(o.fichas) ? o.fichas : o && o.ficha ? [o.ficha] : o && o.niveis ? [o] : [];
    let n = 0;
    lista.slice(0, 200).forEach(x => {
      if (!x || typeof x !== 'object' || !Array.isArray(x.niveis)) return;
      const p = D.normalizar(x);
      if (!p.niveis.length) return;
      if (A.armazem.obter(p.id)) p.id = D.novoId();
      A.armazem.salvar(p);
      n++;
    });
    A.aviso(n ? A.plural(n, 'ficha importada', 'fichas importadas') + '.' : 'Não encontrei fichas nesse arquivo.', n ? '' : 'erro');
    return n;
  };
  function abrirImportar(aoFim) {
    const arq = h('input', { type: 'file', accept: '.json,application/json', 'aria-label': 'Arquivo JSON' });
    const area = h('textarea.campo.mono', { rows: 6, placeholder: 'Ou cole aqui o conteúdo do arquivo…', 'aria-label': 'Conteúdo JSON' });
    const dlg = A.dialogo({ titulo: 'Importar fichas', corpo: [h('p', null, 'Escolha um arquivo .json exportado pela Forja de Heróis, ou cole o conteúdo dele.'),
      h('label.campo-bloco', null, h('span.campo-rot', null, 'Arquivo'), arq), area],
    acoes: [{ txt: 'Cancelar' }, { txt: 'Importar texto colado', cls: 'prim', fn: () => {
      if (!area.value.trim()) { A.aviso('Cole o conteúdo primeiro.'); return false; }
      /* colaram um código de ficha aqui: passa para o diálogo certo */
      if (D.codigo && /FORJA\d/i.test(area.value) && !/^\s*[[{]/.test(area.value)) { const t = area.value; setTimeout(() => A.colarCodigo(t), 0); return undefined; }
      if (A.importarTexto(area.value)) aoFim();
      return undefined;
    } }] });
    arq.addEventListener('change', () => {
      const f = arq.files && arq.files[0];
      if (!f) return;
      if (f.size > 5 * 1024 * 1024) { A.aviso('Arquivo grande demais.', 'erro'); return; }
      f.text().then(t => { if (A.importarTexto(t)) { dlg.fechar(); aoFim(); } }, () => A.aviso('Não consegui ler o arquivo.', 'erro'));
    });
  }
  /* ---------- código da ficha (formato em js/codigo.js) ---------- */
  /* Tenta a área de transferência; se o navegador não deixar, seleciona o texto para Ctrl+C. */
  function copiarTexto(texto, area, st, msgOk) {
    const dizer = (msg, ok) => { st.textContent = msg; st.dataset.ok = ok ? '1' : '0'; };
    const plano2 = () => {
      area.focus(); area.select();
      let foi = false;
      try { foi = document.execCommand('copy'); } catch (e) { foi = false; }
      if (foi) dizer(msgOk, true);
      else dizer('Não deu para copiar sozinho: o código já está selecionado. Use Ctrl+C (no celular, toque e segure e escolha Copiar).', false);
    };
    try { navigator.clipboard.writeText(texto).then(() => dizer(msgOk, true), plano2); } catch (e) { plano2(); }
  }
  A.mostrarCodigo = function (p) {
    const nome = p.nome || 'Sem nome';
    D.codigo.gerar(p).then(cod => {
      const area = h('textarea.campo.mono.codigo-caixa', { rows: 5, readonly: true, spellcheck: 'false', 'aria-label': 'Código da ficha ' + nome });
      area.value = cod;
      const st = h('p.codigo-status', { role: 'status' });
      const dlg = A.dialogo({ titulo: 'Código da ficha', corpo: [
        h('p', null, 'Mande este código para quem você quiser. Na Forja de Heróis, a pessoa clica em ', h('strong', null, 'Colar código'),
          ', cola, e a ficha de ', h('strong', null, nome), ' aparece na lista dela.'),
        area, st,
        h('p.dica', null, 'O código é uma cópia da ficha como ela está agora, com PV e notas. Se você mudar algo depois, gere um código novo.')],
      acoes: [{ txt: 'Fechar', cls: 'sec' },
        { txt: 'Copiar código', cls: 'prim', ico: 'copiar', fn: () => { copiarTexto(cod, area, st, 'Código copiado. Agora é só colar na conversa.'); return false; } }] });
      const prim = dlg.el.querySelector('.dialogo-acoes .btn.prim');
      if (prim) prim.focus();
    }, e => { console.error(e); A.aviso('Não consegui gerar o código desta ficha.', 'erro'); });
  };
  /* Colar: lê enquanto a pessoa cola, mostra de quem é a ficha e só adiciona depois do clique. */
  A.colarCodigo = function (textoInicial) {
    const area = h('textarea.campo.mono.codigo-caixa', { rows: 5, placeholder: 'FORJA1…', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off', 'aria-label': 'Código da ficha' });
    const previa = h('div.codigo-previa', { 'aria-live': 'polite' });
    let vez = 0, timer = 0, ocupado = false, btn = null;
    const jaTenho = f => { const a = D.codigo.assinatura(f); return A.armazem.lista().find(x => D.codigo.assinatura(x) === a) || null; };
    const erro = msg => h('p.codigo-erro', null, A.icone('alerta'), h('span', null, msg));
    const rotulo = ja => { if (btn) btn.replaceChildren(A.icone(ja ? 'seta' : 'mais'), ja ? 'Abrir ficha' : 'Adicionar às minhas fichas'); };
    const resumo = (f, ja) => {
      let d = null;
      try { d = D.derivar(f); } catch (e) { d = null; }
      const esp = D.ESP[f.especie], ant = D.ANT[f.antecedente];
      return h('div.codigo-ficha', null,
        d && d.primeira ? A.emblema(d.primeira.id) : A.icone('pessoa'),
        h('div.fc-txt', null,
          h('strong.fc-n', null, f.nome || 'Sem nome'),
          h('span.fc-sub', null, 'Nível ' + (d ? d.nivel + ' · ' + nomeClasses(d) : f.niveis.length)),
          h('span.fc-sub2', null, [esp && esp.n, ant && ant.n, f.jogador ? 'Jogador: ' + f.jogador : ''].filter(Boolean).join(' · ')),
          h('span.codigo-ok' + (ja ? '.ja' : ''), null, A.icone(ja ? 'info' : 'check'),
            ja ? 'Você já tem essa ficha, igualzinha. Vou abrir a que está na sua lista.' : 'Código lido. Confira se é a ficha certa e adicione.')));
    };
    /* Se o texto mudar no meio da leitura, o resultado velho é descartado. */
    async function conferir() {
      const minha = ++vez, txt = area.value;
      if (!txt.trim()) { previa.replaceChildren(); rotulo(false); return null; }
      try {
        const f = await D.codigo.ler(txt);
        if (minha !== vez) return null;
        const ja = jaTenho(f);
        previa.replaceChildren(resumo(f, ja));
        rotulo(!!ja);
        return { f, ja };
      } catch (e) {
        if (minha !== vez) return null;
        if (!e.motivo) console.error(e);
        previa.replaceChildren(erro(e.motivo ? e.message : 'Não consegui ler esse código.'));
        rotulo(false);
        return null;
      }
    }
    area.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(conferir, 250); });
    const adicionar = () => {
      if (ocupado) return false;
      clearTimeout(timer);
      ocupado = true;
      conferir().then(r => {
        ocupado = false;
        if (!r) { if (!area.value.trim()) previa.replaceChildren(erro(D.codigo.MSG.vazio)); area.focus(); return; }
        dlg.fechar();
        const alvo = '#ficha-' + (r.ja ? r.ja.id : r.f.id);
        if (r.ja) A.aviso('Você já tinha essa ficha: abri a que está na sua lista.');
        else { A.armazem.salvar(r.f); A.aviso('Ficha ' + (r.f.nome || 'sem nome') + ' adicionada às suas fichas.'); }
        if (location.hash === alvo) A.render(); else location.hash = alvo;
      });
      return false;
    };
    const dlg = A.dialogo({ titulo: 'Colar código de ficha', corpo: [
      h('p', null, 'Cole aqui o código que você recebeu. A ficha entra na sua lista como uma ficha nova; as fichas que você já tem não mudam.'),
      area, previa],
    acoes: [{ txt: 'Cancelar', cls: 'sec' }, { txt: 'Adicionar às minhas fichas', cls: 'prim', ico: 'mais', fn: adicionar }],
    aoFechar: () => { clearTimeout(timer); vez++; } });
    btn = dlg.el.querySelector('.dialogo-acoes .btn.prim');
    if (textoInicial) { area.value = textoInicial; conferir(); }
    area.focus();
  };

  /* Ficha de outra pessoa (mesa ao vivo): guarda uma cópia nas fichas de quem está vendo.
     Se já existir uma igualzinha, abre a que já está na lista. */
  function salvarCopia(p) {
    const a = D.codigo.assinatura(p);
    const ja = A.armazem.lista().find(x => D.codigo.assinatura(x) === a);
    if (ja) { A.aviso('Você já tem essa ficha, igualzinha: abri a que está na sua lista.'); location.hash = '#ficha-' + ja.id; return; }
    const c = D.normalizar(D.clone(p));
    c.id = D.novoId();
    c.criado = new Date().toISOString();
    A.armazem.salvar(c);
    A.aviso('Cópia de ' + (p.nome || 'sem nome') + ' salva em Minhas fichas.');
  }

  A.excluirFicha = function (p) {
    A.confirmar('Excluir ' + (p.nome || 'esta ficha') + '?', 'A ficha será apagada' + (A.store.col ? ' da sua conta e deste navegador' : ' deste navegador') + ' e não dá para desfazer. Se quiser guardar uma cópia, exporte antes.', 'Excluir para sempre', () => {
      A.armazem.excluir(p.id);
      A.aviso('Ficha excluída.');
      if (location.hash !== '#fichas') location.hash = '#fichas'; else A.render();
    }, true);
  };

  /* ---------- lista de fichas ---------- */
  A.telaLista = function (raiz) {
    const todas = A.armazem.lista();
    const f = A.ui.lista = A.ui.lista || { q: '', ord: 'recente' };
    const estado = A.store.estado;
    const grade = h('div.lista-fichas');
    const der = new Map();
    todas.forEach(p => { try { der.set(p.id, D.derivar(p)); } catch (e) { /* ficha estranha não derruba a lista */ } });
    const classesDe = d => (d && d.classes.length ? d.classes.map(x => x.c.n + ' ' + x.n).join(' / ') : 'sem classe');
    const ORDEM = {
      recente: null,
      nome: (a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt'),
      nivel: (a, b) => ((der.get(b.id) || {}).nivel || 0) - ((der.get(a.id) || {}).nivel || 0) || (a.nome || '').localeCompare(b.nome || '', 'pt')
    };
    const desenhar = () => {
      const q = A.norm(f.q);
      let l = todas.filter(p => !q || A.norm(p.nome + ' ' + p.jogador + ' ' + classesDe(der.get(p.id))).includes(q));
      if (ORDEM[f.ord]) l = l.slice().sort(ORDEM[f.ord]);
      A.trocar(grade, l.length ? l.map(cartao) : h('p.vazio', null, todas.length ? 'Nenhuma ficha com esse nome.' : estado === 'conectando' ? 'Carregando suas fichas…' : 'Você ainda não criou nenhuma ficha.'));
    };
    const duplicar = p => {
      const c = D.normalizar(JSON.parse(JSON.stringify(p)));
      c.id = D.novoId();
      c.nome = ((p.nome || 'Ficha') + ' (cópia)').slice(0, 80);
      c.criado = new Date().toISOString();
      A.armazem.salvar(c);
      A.aviso('Cópia criada: ' + c.nome + '.');
      A.render();
    };
    const cartao = p => {
      const d = der.get(p.id);
      const esp = D.ESP[p.especie], ant = D.ANT[p.antecedente];
      const nome = p.nome || 'Sem nome';
      const pvA = p.pvAtual == null || !d ? (d ? d.pvMax : 0) : Math.min(p.pvAtual, d.pvMax);
      return h('article.ficha-cartao', null,
        h('a.ficha-cartao-link', { href: '#ficha-' + p.id },
          d && d.primeira ? A.emblema(d.primeira.id) : A.icone('pessoa'),
          h('span.fc-txt', null, h('strong.fc-n', null, nome),
            h('span.fc-sub', null, 'Nível ' + (d ? d.nivel : 0) + ' · ' + classesDe(d)),
            h('span.fc-sub2', null, [esp && esp.n, ant && ant.n, p.jogador ? 'Jogador: ' + p.jogador : ''].filter(Boolean).join(' · ')),
            d ? h('span.fc-nums', null, A.chip('PV ' + pvA + '/' + d.pvMax), A.chip('CA ' + d.ca), A.chip('Inic. ' + A.sinal(d.iniciativa)),
              d.conj.length ? A.chip('CD ' + d.conj[0].cd) : null) : null,
            d && d.pend.length ? A.chip(A.plural(d.pend.length, 'pendência', 'pendências'), 'alerta') : null,
            h('span.fc-data', null, 'Atualizada em ' + A.data(p.atualizado || p.criado)))),
        h('div.fc-acoes', null,
          h('button.btn.icone-so.fantasma', { type: 'button', 'aria-label': 'Duplicar ' + nome, title: 'Duplicar', onclick: () => duplicar(p) }, A.icone('copiar')),
          A.podeBaixar() ? h('button.btn.icone-so.fantasma', { type: 'button', 'aria-label': 'Exportar ' + nome, title: 'Exportar', onclick: () => exportar([p]) }, A.icone('baixar')) : null,
          h('button.btn.icone-so.fantasma', { type: 'button', 'aria-label': 'Excluir ' + nome, title: 'Excluir', onclick: () => A.excluirFicha(p) }, A.icone('lixo'))));
    };
    A.trocar(raiz, h('section.lista', null,
      h('div.lista-topo', null,
        h('div', null, h('h1', null, 'Suas fichas'), h('p.sub', null, (todas.length ? A.plural(todas.length, 'ficha', 'fichas') + ' · ' : '') + A.statusTexto())),
        h('div.ficha-acoes', null,
          h('button.btn.prim', { type: 'button', onclick: () => A.iniciarCriacao() }, A.icone('mais'), 'Criar ficha'),
          D.codigo ? h('button.btn.sec', { type: 'button', onclick: () => A.colarCodigo() }, A.icone('colar'), 'Colar código') : null,
          h('button.btn.sec', { type: 'button', onclick: () => abrirImportar(() => A.render()) }, A.icone('enviar'), 'Importar'),
          todas.length && A.podeBaixar() ? h('button.btn.sec', { type: 'button', onclick: () => exportar(todas, 'fichas-forja-de-herois.json') }, A.icone('baixar'), 'Exportar todas') : null)),
      todas.length > 1 ? h('div.filtro-linha.lista-filtros', null,
        h('label.busca', null, A.icone('busca'), h('input.campo', { type: 'search', placeholder: 'Buscar por nome, jogador ou classe', value: f.q, 'data-fk': 'lista-q', 'aria-label': 'Buscar fichas', oninput: e => { f.q = e.target.value; desenhar(); } })),
        h('label.campo-rot.ordem', null, 'Ordenar', h('select.campo.curto', { 'data-fk': 'lista-ord', onchange: e => { f.ord = e.target.value; desenhar(); } },
          [['recente', 'Mais recentes'], ['nome', 'Nome (A–Z)'], ['nivel', 'Maior nível']].map(([v, n]) => h('option', { value: v, selected: f.ord === v }, n))))) : null,
      grade));
    desenhar();
  };
})(window.APP, window.DND);
