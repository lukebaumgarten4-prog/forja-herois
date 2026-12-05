/* Forja de Heróis — avisos de sinergia.
   O painel da ficha só ALERTA: nenhuma regra daqui bloqueia escolhas ou muda a ficha.

   Cada regra é uma função pura:  regra(ficha, jogo, calc) → [aviso, ...]
     ficha  a ficha como é salva (só as decisões do jogador);
     jogo   os dados e as contas do jogo (window.DND: armas, magias, classes, derivar...);
     calc   opcional: a ficha já calculada (jogo.derivar(ficha)). Quem roda várias regras calcula uma vez só.
   Cada aviso: { id, nivel: 'alerta' | 'dica', titulo, explicacao, sugestao }
     O id descreve a situação (ex.: 'estilo:estilo-defesa:sem-armadura'). É ele que vai para
     ficha.avisosIgnorados quando o jogador clica em "Ignorar este aviso"; se a situação mudar,
     o id muda e o aviso novo aparece.

   Regra nova: escreva a função e acrescente-a em REGRAS, no fim do arquivo. */
window.DND = window.DND || {};
(function (D) {
  'use strict';

  const calcular = (ficha, jogo, calc) => calc || jogo.derivar(ficha);
  /* "A", "A e B", "A, B e C" */
  const juntar = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]);
  const pl = (n, um, varios) => (n === 1 ? um : varios);

  /* Armas do inventário, somando a quantidade de cada tipo de arma. */
  function armasDe(ficha, jogo) {
    const por = new Map();
    (Array.isArray(ficha.inv) ? ficha.inv : []).forEach(it => {
      const w = it && it.k === 'a' && jogo.ARMAS[it.id];
      if (!w) return;
      const q = Math.max(1, Math.round(+it.q) || 1);
      if (por.has(it.id)) por.get(it.id).q += q; else por.set(it.id, { id: it.id, w, q });
    });
    return [...por.values()];
  }
  const prop = (a, p) => a.w.p.includes(p);
  const nomes = l => juntar(l.map(a => a.w.n));
  const ESCOLHAS = 'troque o estilo em Escolhas';

  /* ---------- 1. Estilo de luta × equipamento (talentos de Estilo de Luta, Livro do Jogador 2024) ---------- */
  function estiloXEquipamento(ficha, jogo, calc) {
    const d = calcular(ficha, jogo, calc);
    const estilos = new Set(d.talentos.filter(t => t.cat === 'estilo').map(t => t.id));
    if (!estilos.size) return [];
    const armas = armasDe(ficha, jogo);
    const cac = armas.filter(a => a.w.tipo === 'cac');
    const escudo = !!(ficha.veste && ficha.veste.esc);
    const out = [];
    const alerta = (estilo, motivo, titulo, explicacao, sugestao) =>
      out.push({ id: 'estilo:' + estilo + ':' + motivo, nivel: 'alerta', titulo, explicacao, sugestao });

    /* Combate com Armas Grandes: arma corpo a corpo de Duas Mãos ou Versátil segurada com as duas mãos. */
    if (estilos.has('estilo-armas-grandes')) {
      const grandes = cac.filter(a => prop(a, 'duas-maos') || prop(a, 'versatil'));
      const regra = 'Esse estilo só vale com arma corpo a corpo de Duas Mãos ou Versátil segurada com as duas mãos.';
      const nenhuma = cac.length ? 'nenhuma das suas armas corpo a corpo (' + nomes(cac) + ') é de Duas Mãos ou Versátil.'
        : 'você não tem nenhuma arma corpo a corpo no inventário.';
      if (escudo && grandes.length) {
        const tipos = grandes.every(a => prop(a, 'versatil')) ? 'Versáteis' : grandes.every(a => prop(a, 'duas-maos')) ? 'de Duas Mãos' : 'de Duas Mãos ou Versáteis';
        alerta('estilo-armas-grandes', 'escudo', 'Combate com Armas Grandes não funciona com escudo',
          regra + ' O escudo ocupa uma das mãos, então o bônus nunca entra, nem com as armas ' + tipos + ' do seu inventário (' + nomes(grandes) + ').',
          'Para ficar com o escudo, ' + ESCOLHAS + ' por Duelismo (+2 de dano com arma corpo a corpo em uma mão). Para ficar com o estilo, desmarque "Usando escudo" no Inventário e ataque segurando a arma com as duas mãos.');
      } else if (escudo) {
        alerta('estilo-armas-grandes', 'escudo+sem-arma', 'Combate com Armas Grandes não combina com seu equipamento',
          regra + ' Você está usando escudo, que ocupa uma das mãos, e ' + nenhuma,
          'Com escudo, Duelismo combina mais (+2 de dano com arma corpo a corpo em uma mão): ' + ESCOLHAS + '. Para manter este estilo, deixe o escudo de lado e pegue uma arma de Duas Mãos ou Versátil na Loja do Inventário.');
      } else if (!grandes.length) {
        alerta('estilo-armas-grandes', 'sem-arma', 'Combate com Armas Grandes sem arma para ele',
          regra + ' Hoje ' + nenhuma,
          'Pegue uma arma de Duas Mãos ou Versátil na Loja do Inventário (Espada Grande, Machado Grande, Espada Longa…) ou ' + ESCOLHAS + '.');
      }
    }

    /* Duelismo: uma arma corpo a corpo empunhada em uma mão e nenhuma outra arma. */
    if (estilos.has('estilo-duelismo') && !cac.some(a => !prop(a, 'duas-maos'))) {
      const regra = 'Duelismo dá +2 de dano quando você empunha uma arma corpo a corpo em uma mão e nenhuma outra arma.';
      const loja = 'Pegue uma arma corpo a corpo de uma mão ou Versátil na Loja do Inventário (Espada Longa, Rapieira, Maça…)';
      if (cac.length) {
        alerta('estilo-duelismo', 'duas-maos', 'Duelismo com arma de Duas Mãos',
          regra + ' ' + (cac.length === 1 ? 'Sua única arma corpo a corpo (' + nomes(cac) + ') é' : 'Suas armas corpo a corpo (' + nomes(cac) + ') são') + ' de Duas Mãos, então o bônus não entra.',
          loja + '. Se quer lutar com a arma de Duas Mãos, ' + ESCOLHAS + ' por Combate com Armas Grandes.');
      } else {
        alerta('estilo-duelismo', 'sem-arma', 'Duelismo sem arma corpo a corpo de uma mão',
          regra + ' Você não tem nenhuma arma corpo a corpo no inventário.',
          loja + ' ou ' + ESCOLHAS + '.');
      }
    }

    /* Combate com Duas Armas: melhora o ataque extra da propriedade Leve, que pede duas armas Leves diferentes. */
    if (estilos.has('estilo-duas-armas')) {
      const leves = armas.filter(a => prop(a, 'leve'));
      const qtd = leves.reduce((s, a) => s + a.q, 0);
      if (qtd < 2) {
        alerta('estilo-duas-armas', 'sem-leves', 'Combate com Duas Armas sem duas armas Leves',
          'Esse estilo melhora o ataque extra da propriedade Leve, que exige atacar com uma arma Leve e depois com outra arma Leve. ' +
            (qtd ? 'Você tem só uma (' + nomes(leves) + ').' : 'Você não tem nenhuma arma Leve no inventário.'),
          (qtd ? 'Aumente a quantidade de ' + nomes(leves) + ' no Inventário, pegue outra arma Leve na Loja (Espada Curta, Cimitarra, Adaga, Machadinha…)'
            : 'Pegue duas armas Leves na Loja do Inventário (Espada Curta, Cimitarra, Adaga, Machadinha…)') + ' ou ' + ESCOLHAS + '.');
      }
    }

    /* Arquearia: +2 nos ataques com armas à distância (arremessar uma arma corpo a corpo não conta). */
    if (estilos.has('estilo-arquearia') && !armas.some(a => a.w.tipo === 'dist')) {
      const arremesso = cac.filter(a => prop(a, 'arremesso'));
      alerta('estilo-arquearia', 'sem-distancia', 'Arquearia sem arma à distância',
        'Arquearia dá +2 nas jogadas de ataque com armas à distância (arcos, bestas, fundas, dardos…), e você não tem nenhuma no inventário.' +
          (arremesso.length ? ' Armas de arremesso como ' + nomes(arremesso) + ' continuam sendo armas corpo a corpo quando arremessadas e não ganham o bônus.' : ''),
        'Pegue um arco ou uma besta na Loja do Inventário ou ' + ESCOLHAS + '.');
    }

    /* Defesa: +1 na CA enquanto veste armadura leve, média ou pesada. */
    if (estilos.has('estilo-defesa') && !d.armadura) {
      const vestiveis = (Array.isArray(ficha.inv) ? ficha.inv : [])
        .map(it => it && it.k === 'r' && jogo.ARMADURAS[it.id])
        .filter(a => a && a.t !== 'escudo' && d.treino.has(a.t));
      alerta('estilo-defesa', 'sem-armadura', 'Defesa sem armadura vestida',
        'Defesa dá +1 na CA só enquanto você veste armadura leve, média ou pesada (o escudo não conta). Hoje você está sem armadura.',
        vestiveis.length ? 'Vista sua armadura no Inventário, em "O que está vestindo" (' + juntar(vestiveis.map(a => a.n)) + ').'
          : 'Pegue na Loja do Inventário uma armadura com que você tem treino ou ' + ESCOLHAS + '.');
    }
    return out;
  }

  /* ---------- 2. Compra de pontos: atributo ímpar com um ponto (ou dois) que não muda o modificador ---------- */
  function pontoNaCompra(ficha, jogo, calc) {
    if (ficha.metodo !== 'compra') return [];
    const d = calcular(ficha, jogo, calc);
    const out = [];
    jogo.ATR.forEach(at => {
      const a = at.id, base = Math.round(+(ficha.base || {})[a]), fim = d.atr[a];
      if (!(base > 8) || fim % 2 === 0) return;
      const custo = jogo.CUSTO;
      if (custo[base] == null || custo[base - 1] == null) return;
      const pts = custo[base] - custo[base - 1];
      const txtPts = pts + ' ' + pl(pts, 'ponto', 'pontos');
      const mod = jogo.sinal(jogo.mod(fim));
      /* de onde vem o resto do valor final (no nível 1 é só o antecedente) */
      const ant = +((ficha.bonusAnt || {})[a]) || 0;
      const origem = [ant ? 'o bônus do antecedente' : '', fim - base - ant > 0 ? 'talentos' : ''].filter(Boolean).join(' e ');
      const conta = 'Na compra de pontos você pagou ' + at.n + ' ' + base + (origem ? '; com ' + origem + ', o valor final é ' + fim : '') + '.';
      const igual = ' Valor ímpar não aumenta o modificador: ' + fim + ' e ' + (fim - 1) + ' dão ' + mod + '.';
      const donos = d.classes.filter(x => (x.c.prim || []).includes(a));
      if (donos.length) {
        const varios = donos.length > 1 || donos[0].c.prim.length > 1;
        const de = donos.length > 1 ? 'das suas classes (' + juntar(donos.map(x => x.c.n)) + ')' : 'do ' + donos[0].c.n;
        out.push({ id: 'compra:' + a + ':' + base, nivel: 'dica',
          titulo: at.n + ' ' + fim + ' é ímpar',
          explicacao: at.n + ' é ' + (varios ? 'um atributo principal ' : 'o atributo principal ') + de + '. ' + fim + ' dá o mesmo modificador que ' + (fim - 1) + ' (' + mod + '), então ' + txtPts + ' da compra ainda não ' + pl(pts, 'faz', 'fazem') + ' diferença.',
          /* o talento vem no nível 4 da classe; em multiclasse depende de cada classe */
          sugestao: 'Ímpar pode ser proposital se você planeja um talento de +1 em ' + at.n + (d.classes.length === 1 && d.nivel < 4 ? ' no nível 4' : ' no próximo nível de talento') +
            ' (' + fim + ' vira ' + (fim + 1) + ' e o modificador sobe para ' + jogo.sinal(jogo.mod(fim + 1)) + '). Se não for o plano, ' + at.n + ' ' + (base - 1) +
            ' na compra daria o mesmo modificador e ' + pl(pts, 'liberaria 1 ponto', 'liberaria ' + pts + ' pontos') + '.' });
      } else {
        out.push({ id: 'compra:' + a + ':' + base, nivel: 'dica',
          titulo: at.n + ' ' + fim + ': ' + txtPts + ' da compra sem efeito',
          explicacao: conta + igual,
          sugestao: 'Com ' + at.n + ' ' + (base - 1) + ' na compra, o modificador seria o mesmo e ' + pl(pts, 'sobraria 1 ponto', 'sobrariam ' + pts + ' pontos') +
            ' para outro atributo (a compra de pontos é feita ao criar a ficha).' });
      }
    });
    return out;
  }

  /* ---------- 3. Concentração: só uma magia de Concentração fica ativa por vez ---------- */
  /* De onde vem uma magia sempre preparada de classe ou subclasse (ex.: Juramento de Vingança). */
  function fonteSempre(d, cls, id) {
    const x = d.classes.find(c => c.id === cls);
    if (!x) return '';
    const em = mapa => Object.keys(mapa || {}).some(lv => x.n >= +lv && (mapa[lv] || []).includes(id));
    if (x.s && em(x.s.magias)) return x.s.n;
    if (em(x.c.magiasSempre)) return x.c.n;
    return x.s ? x.s.n : x.c.n;
  }
  function concentracaoEmConflito(ficha, jogo, calc) {
    const d = calcular(ficha, jogo, calc);
    const vistas = new Map();   /* id → { m, fonte, sempre }; preparada pelo jogador tem fonte '' */
    const juntarMagia = (id, fonte, sempre) => {
      const m = jogo.MAG[id];
      if (!m || m.nv < 1 || !m.conc || vistas.has(id)) return;
      vistas.set(id, { m, fonte, sempre });
    };
    d.conj.forEach(e => (((ficha.magias || {})[e.cls] || {}).prep || []).forEach(id => juntarMagia(id, '', false)));
    d.conj.forEach(e => e.sempre.forEach(x => juntarMagia(x.id, fonteSempre(d, e.cls, x.id), true)));
    /* magias de subclasse em classes sem Conjuração, talentos e espécie (o grimório do Mago não conta: não está preparado) */
    d.magiasExtra.filter(g => !g.grimorio).forEach(g => g.ids.forEach(id => juntarMagia(id, g.fonte, false)));
    const lista = [...vistas.values()];
    if (lista.length < 2) return [];
    /* nota de onde vêm as que o jogador não escolheu */
    const porFonte = new Map();
    lista.filter(x => x.fonte).forEach(x => {
      const k = x.fonte + (x.sempre ? '|s' : '');
      if (!porFonte.has(k)) porFonte.set(k, { fonte: x.fonte, sempre: x.sempre, nomes: [] });
      porFonte.get(k).nomes.push(x.m.n);
    });
    const notas = [...porFonte.values()].map(g => (g.sempre
      ? juntar(g.nomes) + ' ' + pl(g.nomes.length, 'está sempre preparada', 'estão sempre preparadas') + ' (' + g.fonte + ').'
      : pl(g.nomes.length, 'Vinda', 'Vindas') + ' de ' + g.fonte + ': ' + juntar(g.nomes) + '.'));
    return [{ id: 'concentracao', nivel: 'dica',
      titulo: lista.length + ' magias de Concentração preparadas',
      explicacao: 'Pedem Concentração: ' + juntar(lista.map(x => x.m.n)) + '. Só uma magia de Concentração fica ativa por vez: ao lançar outra, a primeira termina na hora.' +
        (notas.length ? ' ' + notas.join(' ') : ''),
      sugestao: 'Ter várias não é erro: é bom ter opções. Só decida, antes de cada luta, qual delas vai manter ativa.' }];
  }

  /* ---------- registro e avaliação ---------- */
  /* Regra nova: escreva a função acima e acrescente aqui. A ordem é a ordem em que os avisos aparecem. */
  const REGRAS = [estiloXEquipamento, pontoNaCompra, concentracaoEmConflito];

  /* Roda todas as regras. Uma regra com erro é pulada (e registrada no console) sem derrubar a ficha. */
  function avaliar(ficha, jogo, calc) {
    const j = jogo || D;
    let c;
    try { c = calcular(ficha, j, calc); } catch (e) { return []; }
    const out = [], ids = new Set();
    REGRAS.forEach(regra => {
      let lista = [];
      try { lista = regra(ficha, j, c) || []; }
      catch (e) { if (typeof console !== 'undefined') console.error('Regra de aviso "' + regra.name + '" falhou:', e); }
      lista.forEach(a => { if (a && a.id && !ids.has(a.id)) { ids.add(a.id); out.push(Object.assign({ regra: regra.name }, a)); } });
    });
    return out;
  }
  /* Separa os avisos que o jogador ignorou nesta ficha (fichas antigas não têm o campo: nada ignorado). */
  function separar(ficha, avisos) {
    const ign = new Set(Array.isArray(ficha.avisosIgnorados) ? ficha.avisosIgnorados : []);
    return { ativos: avisos.filter(a => !ign.has(a.id)), ignorados: avisos.filter(a => ign.has(a.id)) };
  }

  D.avisos = { REGRAS, avaliar, separar, regras: { estiloXEquipamento, pontoNaCompra, concentracaoEmConflito } };
})(window.DND);
