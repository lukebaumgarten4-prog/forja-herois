/* Forja de Heróis — guia da ficha de papel.
   Ajuda a passar a ficha do app para a ficha impressa clássica de D&D 5e em português (a de 3 folhas, feita em 2014),
   espaço por espaço, já com os números e as regras de 2024.
   D.papel.montar(p, d) é puro (roda no Node: testes/papel.test.js). A.telaPapel desenha a tela #papel-<id>. */
window.DND = window.DND || {};
(function (D) {
  'use strict';
  const arr = D.arr, sinal = v => D.sinal(v);
  const milhar = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const lista = l => (l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1] : l.join(''));
  const unicos = l => l.filter((x, i) => l.indexOf(x) === i);

  /* As 18 perícias na ordem e com os nomes da ficha de papel. Duas têm outro nome no app. */
  const PERICIAS = [
    ['acro', 'Acrobacia', 'Des'], ['arca', 'Arcanismo', 'Int'], ['atle', 'Atletismo', 'For'], ['atua', 'Atuação', 'Car'],
    ['enga', 'Blefar', 'Car'], ['furt', 'Furtividade', 'Des'], ['hist', 'História', 'Int'], ['inti', 'Intimidação', 'Car'],
    ['intu', 'Intuição', 'Sab'], ['inve', 'Investigação', 'Int'], ['ades', 'Lidar com Animais', 'Sab'], ['medi', 'Medicina', 'Sab'],
    ['natu', 'Natureza', 'Int'], ['perc', 'Percepção', 'Sab'], ['pers', 'Persuasão', 'Car'], ['pres', 'Prestidigitação', 'Des'],
    ['reli', 'Religião', 'Int'], ['sobr', 'Sobrevivência', 'Sab']
  ];
  const OUTRO_NOME = { enga: 'Enganação', ades: 'Adestrar Animais' };
  const TITULO = { pericia: 'Perícia', talentoOrigem: 'Talento de origem', idioma: 'Idiomas', ferramenta: 'Ferramenta', pericOuFerr: 'Perícia ou ferramenta' };
  const ALINHAMENTOS = ['Leal e Bom', 'Neutro e Bom', 'Caótico e Bom', 'Leal e Neutro', 'Neutro', 'Caótico e Neutro', 'Leal e Mau', 'Neutro e Mau', 'Caótico e Mau'];
  /* Altura de cada espécie nas regras de 2024 ("cerca de X a Y pés"), por tamanho quando a espécie deixa escolher.
     O Aasimar não tem altura nas regras gratuitas, então fica de fora. */
  const ALTURA = {
    draconato: { 'Médio': [5, 7] }, anao: { 'Médio': [4, 5] }, elfo: { 'Médio': [5, 6] }, gnomo: { Pequeno: [3, 4] },
    golias: { 'Médio': [7, 8] }, halfling: { Pequeno: [2, 3] }, humano: { 'Médio': [4, 7], Pequeno: [2, 4] },
    orc: { 'Médio': [6, 7] }, tiefling: { 'Médio': [4, 7], Pequeno: [3, 4] }
  };
  const emMetros = pes => (Math.round(pes * 0.3048 * 10) / 10).toFixed(1).replace('.', ',');
  const faixa = f => 'cerca de ' + emMetros(f[0]) + ' a ' + emMetros(f[1]) + ' m';

  D.papel = { PERICIAS, ALINHAMENTOS };

  /* Dinheiro do app (tudo em peças de ouro, com centavos) separado nas moedas da ficha: 1 PO = 10 PP = 100 PC.
     PE e PL ficam em zero: o app não guarda moedas de electro nem de platina. */
  D.papel.moedas = function (po) {
    const pc = Math.max(0, Math.round((+po || 0) * 100));
    return { pc: pc % 10, pp: Math.floor(pc / 10) % 10, pe: 0, po: Math.floor(pc / 100), pl: 0 };
  };

  /* Altura típica em metros para a espécie e o tamanho ('' quando as regras não dão). */
  D.papel.altura = function (espId, tamanho) {
    const t = ALTURA[espId];
    if (!t) return '';
    if (t[tamanho]) return faixa(t[tamanho]);
    const ks = Object.keys(t);
    return ks.length === 1 ? faixa(t[ks[0]]) : ks.map(k => k + ': ' + faixa(t[k])).join('; ');
  };

  /* Nota das magias que vêm de espécie, talentos e subclasses (a mesma da aba Magias). */
  const notaExtra = (g, m) => g.nota || (g.livre && m.nv > 0 ? 'grátis 1×/descanso longo' : g.ritual ? 'ritual' : '');

  /* Magias da folha 3: truques e níveis 1 a 9, com os espaços e a bolinha de "preparada". */
  D.papel.magias = function (p, d) {
    const multi = d.conj.length > 1;
    const niveis = Array.from({ length: 10 }, (_, nv) => ({
      nv, total: nv ? (d.slots[nv - 1] || 0) : 0, pacto: d.pacto && d.pacto.nv === nv ? d.pacto.qtd : 0, magias: []
    }));
    const add = (id, prep, nota) => {
      const m = D.MAG[id];
      if (!m) return;
      const l = niveis[m.nv].magias;
      let it = l.find(x => x.id === id);
      if (!it) l.push(it = { id, n: m.n, prep: false, notas: [] });
      if (prep && m.nv > 0) it.prep = true;
      if (nota && !it.notas.includes(nota)) it.notas.push(nota);
    };
    d.conj.forEach(e => {
      const m = (p.magias || {})[e.cls] || {};
      const tag = multi ? e.nome : '';
      arr(m.truques).forEach(id => add(id, false, tag));
      if (e.grimorio) arr(m.grim).forEach(id => add(id, false, tag));
      arr(m.prep).forEach(id => add(id, true, tag));
      e.sempre.forEach(x => add(x.id, true, [tag, 'sempre preparada' + (x.nota ? ' (' + x.nota + ')' : '')].filter(Boolean).join(' · ')));
    });
    d.magiasExtra.forEach(g => g.ids.forEach(id => {
      const m = D.MAG[id];
      if (m) add(id, !g.grimorio, [g.fonte, g.grimorio ? 'no grimório' : notaExtra(g, m)].filter(Boolean).join(' · '));
    }));
    niveis.forEach(n => n.magias.sort((a, b) => a.n.localeCompare(b.n, 'pt')));
    return niveis;
  };

  D.papel.montar = function (p, d, fmt) {
    fmt = fmt || {};
    const armasTxt = fmt.armas || (l => l.join(', ') || 'nenhuma');
    const esp = D.ESP[p.especie], ant = D.ANT[p.antecedente];
    const c = (rot, val, dica, o) => Object.assign({ rot, val: val == null ? '' : String(val), dica: dica || '' }, o || {});
    const nivel = d.nivel;
    const nome = String(p.nome || '').trim();
    const classes = d.classes.map(x => x.c.n + ' ' + x.n + (x.s ? ' (' + x.s.n + ')' : '')).join(' / ');
    const poTxt = String(Math.round((+p.po || 0) * 100) / 100).replace('.', ',') + ' PO';

    /* ---------- folha 1 ---------- */
    const escEsp = (d.escolhasLista || []).filter(s => s.key.startsWith('esp.') && !s.sub && s.key !== 'esp.tamanho')
      .map(s => { const v = D.textoValor(s.def, p.esc[s.key]), t = s.def.rot || TITULO[s.def.tipo]; return v ? (t ? t + ': ' : '') + v : ''; }).filter(Boolean);
    const talAnt = ant && D.TAL[D.idTalento ? D.idTalento(ant.talento) : ant.talento];
    const proxXP = nivel < 20 ? ' Some a lápis o XP que ganhar: o nível ' + (nivel + 1) + ' chega com ' + milhar(D.XP[nivel + 1]) + ' XP.' : '';
    const cab = [
      c('NOME DO PERSONAGEM', nome, 'Na faixa grande do alto. A folha 2 tem o mesmo espaço: repita o nome lá.'),
      c('CLASSE E NÍVEL', classes, !d.classes.length ? 'Escolha uma classe no app.'
        : d.classes.length > 1 ? 'Escreva cada classe com o nível dela. O nível do personagem é a soma: ' + nivel + '.'
          : 'A classe e o nível (' + nivel + '). A subclasse pode ir entre parênteses.'),
      c('ANTECEDENTE', ant ? ant.n : '', ant ? 'O antecedente deu as perícias ' + lista(ant.pericias.map(id => D.PER[id].n)) +
        (talAnt ? ', o talento ' + talAnt.n : '') + ' e os aumentos de atributo, que já estão somados nos números desta ficha.' : 'Escolha um antecedente no app.'),
      c('NOME DO JOGADOR', String(p.jogador || '').trim(), 'O seu nome, de quem joga com o personagem.', { vazio: 'o seu nome' }),
      c('RAÇA', esp ? esp.n : '', esp ? 'Nas regras de 2024, "raça" passou a se chamar espécie: escreva ' + esp.n + '.' +
        (escEsp.length ? ' Escolhas da espécie: ' + escEsp.join('; ') + '.' : '') + (d.tamanho ? ' Tamanho: ' + d.tamanho + '.' : '') : 'Escolha uma espécie no app.'),
      c('TENDÊNCIA', '', 'A bússola moral do personagem. Escolha uma: ' + ALINHAMENTOS.join(', ') + '. O app não guarda a tendência: combine com o Mestre. ' +
        'O jogo parte do princípio de que personagens de jogadores não têm tendência maligna.', { vazio: 'você escolhe' }),
      c('PONTOS DE EXPERIÊNCIA', milhar(D.XP[nivel] || 0), nivel >= 20 ? 'O nível 20 é o máximo (' + milhar(D.XP[20]) + ' XP).'
        : (nivel <= 1 ? 'Todo personagem de nível 1 começa com 0 XP.' : 'O app não conta XP: ' + milhar(D.XP[nivel]) + ' é o mínimo do nível ' + nivel + '. Se o Mestre disser outro total, use o dele.') + proxXP,
      { lapis: true })
    ];

    const atributos = D.ATR.map(a => ({ id: a.id, rot: a.n.toUpperCase(), mod: sinal(d.mod[a.id]), val: String(d.atr[a.id]) }));
    const profTR = D.ATR.filter(a => d.salv[a.id].prof).map(a => a.n);
    const temEsp = d.pericias.some(x => x.esp);
    const tr = {
      rot: 'TESTES DE RESISTÊNCIA',
      linhas: D.ATR.map(a => ({ id: a.id, rot: a.n, v: sinal(d.salv[a.id].v), prof: !!d.salv[a.id].prof })),
      dica: 'Pinte a bolinha dos testes em que você é proficiente' + (profTR.length ? ' (' + lista(profTR) + ')' : '') +
        ' e escreva o total no traço: o modificador do atributo, mais o bônus de proficiência nos de bolinha pintada' + (d.salvAura ? ', mais a Aura de Proteção' : '') + '.' +
        (d.trNotas.length ? ' As vantagens especiais (' + d.trNotas.map(n => n.n).join(', ') + ') vão na folha 2, em Outras Características e Habilidades.' : '')
    };
    const pericias = {
      rot: 'PERÍCIAS',
      linhas: PERICIAS.map(([id, n, ab]) => {
        const x = d.per[id];
        return { id, rot: n, atr: ab, v: sinal(x.v), prof: !!(x.prof || x.esp), esp: !!x.esp,
          nota: [OUTRO_NOME[id] ? 'no app: ' + OUTRO_NOME[id] : '', id === 'furt' && d.furtDesv ? 'desvantagem por causa da armadura' : ''].filter(Boolean).join(' · ') };
      }),
      dica: 'Pinte a bolinha das perícias em que você é proficiente e escreva o total no traço.' +
        (temEsp ? ' Nas de especialista o bônus de proficiência conta dobrado (o número já vem com isso): pinte a bolinha e escreva um E ao lado.' : '') +
        (d.pau ? ' Pau para Toda Obra: metade do bônus de proficiência já está somada nas perícias sem bolinha.' : '') +
        ' Duas perícias têm outro nome no app: Blefar é Enganação, e Lidar com Animais é Adestrar Animais.'
    };

    /* ataques: as três primeiras vão nas linhas cinza; as outras e os detalhes, no espaço de baixo */
    const ataques = {
      rot: 'ATAQUES E MAGIAS',
      linhas: d.ataques.map(a => ({
        nome: a.n, bonus: sinal(a.atq), dano: a.dano + ' ' + a.tipo, semProf: !a.prof,
        det: [a.alc ? 'alcance ' + a.alc : '', a.props.join(', '), a.v ? 'com as duas mãos ' + a.v : '', a.maestria ? 'maestria ' + a.maestria.n : '']
          .filter(Boolean).join(' · ')
      })),
      magia: d.conj.map(e => e.nome + ': ataque mágico ' + sinal(e.atq) + ', CD ' + e.cd + ' (' + D.ATRN[e.atr].n + ')'),
      dica: 'Nas três linhas cinza, as armas que você mais usa: nome, bônus de ataque e o dano com o tipo. No espaço de baixo, as outras armas e os detalhes (alcance, propriedades e maestria).' +
        (d.conj.length ? ' Anote também o ataque mágico e a CD das suas magias.' : '')
    };

    const veste = it => (it.k === 'r' && it.id === p.veste.arm ? ' (vestindo)' : it.k === 'r' && it.id === 'escudo' && p.veste.esc ? ' (em uso)' : '');
    const equip = {
      rot: 'EQUIPAMENTO', lapis: true,
      moedas: D.papel.moedas(p.po),
      itens: p.inv.map(it => it.n + (it.q > 1 ? ' ×' + it.q : '') + veste(it) + (it.k === 'p' && it.d ? ': ' + it.d : '')),
      dica: 'Nas caixinhas da esquerda vão as moedas: PC (cobre), PP (prata), PE (electro), PO (ouro) e PL (platina). 1 PO = 10 PP = 100 PC; 1 PE vale meia PO e 1 PL vale 10 PO. ' +
        'O app guarda todo o dinheiro em ouro (' + poTxt + '); aqui ele já vem separado em moedas. Use lápis. No espaço grande, os itens.'
    };

    /* características: espécie e classes na folha 1; talentos e o resto na folha 2 */
    const recursos = d.recursos.slice();
    const usoDe = n => {
      const i = recursos.findIndex(r => r.n === n);
      if (i < 0) return '';
      const r = recursos.splice(i, 1)[0];
      return r.v + (r.x ? ' (' + r.x + ')' : '');
    };
    const carac1 = [];
    if (esp) carac1.push({ t: 'Espécie: ' + esp.n, itens: d.tracos.map(t => ({ n: t.n, d: t.d, uso: usoDe(t.n) })) });
    d.classes.forEach(x => carac1.push({
      t: x.c.n + ' ' + x.n + (x.s ? ' · ' + x.s.n : ''),
      itens: d.carac.filter(f => f.cls === x.id).sort((a, b) => a.nivel - b.nivel).map(f => (f.ehSub
        ? { n: x.s ? 'Subclasse: ' + x.s.n : f.n, x: 'nível ' + f.nivel, d: x.s ? x.s.d : 'Ainda não escolhida no app.' }
        : { n: f.n, x: 'nível ' + f.nivel, d: f.d, uso: usoDe(f.n) }))
    }));
    const carac2 = [];
    if (d.talentos.length) carac2.push({ t: 'Talentos', itens: d.talentos.map(t => ({ n: t.n, x: t.fonte, d: t.d, uso: usoDe(t.n) })) });
    [[d.invocacoes, D.INV, 'Invocações Místicas'], [d.metamagias, D.META, 'Metamagias'], [d.manobras, D.MAN, 'Manobras']].forEach(([ids, idx, t]) => {
      const itens = arr(ids).filter(i => idx && idx[i]).map(i => ({ n: idx[i].n, d: idx[i].d }));
      if (itens.length) carac2.push({ t, itens });
    });
    const sentidos = [d.tamanho ? 'Tamanho: ' + d.tamanho : '', d.visao ? 'Visão no escuro: ' + D.metros(d.visao) : '',
      d.res.length ? 'Resistência a dano: ' + d.res.map(r => r.t).join(', ') : ''].filter(Boolean);
    if (sentidos.length) carac2.push({ t: 'Tamanho, sentidos e resistências', itens: sentidos.map(n => ({ n })) });
    if (d.trNotas.length) carac2.push({ t: 'Testes de resistência: regras especiais', itens: d.trNotas.map(n => ({ n: n.n, d: n.txt })) });
    if (recursos.length) carac2.push({ t: 'Outros usos', itens: recursos.map(r => ({ n: r.n, x: r.fonte, uso: r.v + (r.x ? ' (' + r.x + ')' : '') })) });

    const notasApp = String(p.notas || '').trim() ? ' Suas notas do app (aba Notas) podem dar ideias.' : '';
    const f1 = {
      cab,
      atributos, atrDica: 'Em cada caixa vão dois números: no espaço grande, o modificador (é ele que você soma nas rolagens); no oval de baixo, o valor do atributo.',
      inspiracao: c('INSPIRAÇÃO', '', 'Em 2024 ela se chama Inspiração Heroica. Marque a caixa quando tiver: ela deixa você rolar de novo qualquer dado logo depois de rolar, e vale o resultado novo. ' +
        'Só dá para ter uma; se ganhar outra, passe para alguém do grupo que não tenha, ou ela se perde.' +
        (p.especie === 'humano' ? ' Como humano (traço Engenhoso), você ganha Inspiração Heroica sempre que termina um descanso longo.' : ''), { lapis: true, vazio: 'marque quando tiver' }),
      bp: c('BÔNUS DE PROFICIÊNCIA', '+' + d.bp, 'Depende só do nível do personagem: +2 do nível 1 ao 4, +3 do 5 ao 8, +4 do 9 ao 12, +5 do 13 ao 16 e +6 do 17 ao 20. ' +
        'Ele já está somado nos números desta ficha onde você é proficiente.'),
      tr, pericias,
      passiva: c('SABEDORIA PASSIVA (PERCEPÇÃO)', d.percPassiva, '10 + o seu bônus de Percepção (' + sinal(d.per.perc.v) + '). O Mestre usa esse número para saber se você nota algo sem precisar rolar.'),
      idiomas: {
        rot: 'IDIOMAS E OUTRAS PROFICIÊNCIAS',
        itens: ['Idiomas: ' + (d.idiomas.map(x => x.n).join(', ') || 'nenhum'),
          'Armaduras: ' + ([...d.treino].map(t => D.TREINO_ARMADURA[t]).join(', ') || 'nenhuma'),
          'Armas: ' + armasTxt([...d.armas]),
          'Ferramentas: ' + (d.ferramentas.join(', ') || 'nenhuma')],
        dica: 'Tudo o que o personagem sabe usar além das perícias.'
      },
      ca: c('CLASSE ARMD.', d.ca, 'Classe de Armadura: ' + d.caDet + '. A lápis: muda quando você troca de armadura ou larga o escudo.' +
        (d.armSemTreino ? ' Atenção: armadura sem treino (desvantagem em testes de Força e Destreza, e não dá para conjurar).' : ''), { lapis: true }),
      iniciativa: c('INICIATIVA', sinal(d.iniciativa), (d.iniDet.length > 1 ? d.iniDet.map(x => x.n + ' ' + sinal(x.v)).join(' + ') + '.' : 'Igual ao seu modificador de Destreza.') +
        (d.iniVant.length ? ' Você rola com vantagem (' + d.iniVant.join(', ') + '): anote "vant." ao lado.' : '')),
      desloc: c('DESLOC.', D.metros(d.desloc), 'Quanto você anda no seu turno: ' + D.metros(d.desloc) + ' são ' + Math.floor(d.desloc / 1.5) + ' quadrados de 1,5 m no mapa.'),
      pvTotal: c('PV Totais', d.pvMax, 'O seu máximo de Pontos de Vida. Vai na linha "PV Totais", no alto do quadro de PV.'),
      pvAtual: c('PONTOS DE VIDA ATUAIS', p.pvAtual == null ? d.pvMax : p.pvAtual, 'A lápis: comece com o máximo (' + d.pvMax + ') e apague e reescreva quando levar dano ou se curar.' +
        (p.pvAtual != null && p.pvAtual < d.pvMax ? ' No app, agora você está com ' + p.pvAtual + '.' : ''), { lapis: true }),
      pvTemp: c('PONTOS DE VIDA TEMPORÁRIOS', p.pvTemp || '', 'Quando algo der PV temporários, anote aqui a lápis: o dano gasta esses pontos primeiro.', { lapis: true, vazio: 'em branco' }),
      dv: c('DADOS DE VIDA', d.dadosVida.join(' + '), 'No "Total", os dados que você tem: um por nível. No espaço grande, risque os que gastar. No descanso curto, cada dado gasto recupera em PV ' +
        'o resultado dele + o seu modificador de Constituição (' + sinal(d.mod.con) + '); o descanso longo devolve todos os dados.', { lapis: true }),
      morte: c('TESTES CONTRA A MORTE', '', 'A lápis. Se cair a 0 PV, no começo de cada turno seu role 1d20 sem somar nada: 10 ou mais é um sucesso; 9 ou menos, um fracasso. ' +
        'Três sucessos: você fica estável. Três fracassos: o personagem morre. Um 20 no dado: você volta com 1 PV. Um 1 no dado conta como dois fracassos.', { lapis: true, vazio: 'em branco' }),
      ataques, equip,
      personalidade: [
        c('TRAÇOS DE PERSONALIDADE', '', 'O jeito de ser: manias, modo de falar, como reage às coisas.', { vazio: 'você inventa' }),
        c('IDEAIS', '', 'No que o personagem acredita e o que o move.', { vazio: 'você inventa' }),
        c('LIGAÇÕES', '', 'Pessoas, lugares ou coisas importantes na vida do personagem.', { vazio: 'você inventa' }),
        c('DEFEITOS', '', 'Fraquezas, vícios ou medos.', { vazio: 'você inventa' })
      ],
      persDica: 'Essas quatro caixas vêm da ficha de 2014. Nas regras de 2024, a personalidade e a aparência são você quem inventa; use as caixas para anotá-las. Nada aqui muda números.' + notasApp,
      carac: {
        rot: 'CARACTERÍSTICAS E HABILIDADES', grupos: carac1,
        dica: 'Anote o nome de cada característica e o essencial: o que faz, quantos usos e quando eles voltam. O texto completo está na aba Características do app. ' +
          'O que não couber continua na folha 2, em Outras Características e Habilidades.'
      }
    };

    /* ---------- folha 2 ---------- */
    const alt = D.papel.altura(p.especie, d.tamanho);
    const inventar = (rot, dica) => c(rot, '', dica || 'À sua escolha.', { vazio: 'você inventa' });
    const f2 = {
      cab: [
        c('NOME DO PERSONAGEM', nome, 'O mesmo da folha 1.'),
        inventar('IDADE'),
        inventar('ALTURA', alt ? 'À sua escolha. Pelas regras de 2024, a espécie ' + esp.n + ' tem ' + alt + '.' : ''),
        inventar('PESO'), inventar('OLHOS'), inventar('PELE'), inventar('CABELOS')
      ],
      cabDica: 'Tudo aqui é descrição: você inventa.' + (d.tamanho ? ' Nas regras, o que conta é o tamanho do personagem (' + d.tamanho + ').' : ''),
      aparencia: c('APARÊNCIA DO PERSONAGEM', '', 'Descreva ou desenhe o personagem: rosto, roupas, cicatrizes, o que chama a atenção.', { vazio: 'você inventa' }),
      aliados: c('ALIADOS E ORGANIZAÇÕES', '', 'Pessoas e grupos do lado do personagem: mentores, família, um templo, uma guilda, uma ordem. ' +
        'No quadro da direita vão o nome e o símbolo de uma organização importante.', { vazio: 'você inventa' }),
      historia: c('HISTÓRIA DO PERSONAGEM', '', 'De onde o personagem veio e por que virou aventureiro.' +
        (ant && ant.d ? ' Ponto de partida do seu antecedente (' + ant.n + '): ' + ant.d : '') + notasApp, { vazio: 'você inventa' }),
      outras: { rot: 'OUTRAS CARACTERÍSTICAS E HABILIDADES', grupos: carac2, dica: 'Talentos, sentidos e o que não coube no quadro de Características da folha 1.' },
      tesouro: c('TESOURO', '', 'Itens mágicos, joias, obras de arte e outros objetos de valor. As moedas ficam no Equipamento, na folha 1.', { vazio: 'em branco por enquanto' })
    };

    /* ---------- folha 3 (só para quem tem magia) ---------- */
    let f3 = null;
    const extras = d.magiasExtra.filter(g => g.ids.length);
    if (d.conj.length || extras.length) {
      const multi = d.conj.length > 1;
      const conta = e => (multi ? e.nome + ': ' : '');
      const cab3 = d.conj.length ? [
        c('CLASSE DE CONJURADOR', d.conj.map(e => e.nome).join(' / '), multi
          ? 'Com duas classes conjuradoras, use uma folha 3 para cada uma, ou escreva as duas aqui com os números de cada uma.' : 'A classe que dá as magias. Vai na faixa do alto.'),
        c('HABILIDADE CHAVE', unicos(d.conj.map(e => D.ATRN[e.atr].n)).join(' / '), 'O atributo das suas magias.'),
        c('CD DO TR', unicos(d.conj.map(e => String(e.cd))).join(' / '), d.conj.map(e => conta(e) + '8 + ' + D.ATRN[e.atr].n + ' (' + sinal(e.mod) + ') + bônus de proficiência (+' + d.bp + ') = ' + e.cd + '.').join(' ') +
          ' Quem é alvo das suas magias rola o teste de resistência contra esse número.'),
        c('BÔNUS DE ATAQUE', unicos(d.conj.map(e => sinal(e.atq))).join(' / '), d.conj.map(e => conta(e) + D.ATRN[e.atr].n + ' (' + sinal(e.mod) + ') + bônus de proficiência (+' + d.bp + ') = ' + sinal(e.atq) + '.').join(' ') +
          ' É o que você soma no d20 das magias de ataque, contra a CA do alvo.')
      ] : (() => {
        const g = extras.find(x => x.atr) || extras[0];
        return [
          c('CLASSE DE CONJURADOR', '', 'Você não tem classe conjuradora: suas magias vêm de ' + lista(unicos(extras.map(x => x.fonte))) + '.', { vazio: 'em branco' }),
          c('HABILIDADE CHAVE', g.atr ? D.ATRN[g.atr].n : '', 'O atributo dessas magias.'),
          c('CD DO TR', g.atr ? g.cd : '', g.atr ? '8 + ' + D.ATRN[g.atr].n + ' (' + sinal(g.mod) + ') + bônus de proficiência (+' + d.bp + ') = ' + g.cd + '.' : ''),
          c('BÔNUS DE ATAQUE', g.atr ? sinal(g.atq) : '', g.atr ? D.ATRN[g.atr].n + ' (' + sinal(g.mod) + ') + bônus de proficiência (+' + d.bp + ') = ' + sinal(g.atq) + '.' : '')
        ];
      })();
      const niveis = D.papel.magias(p, d);
      const mago = d.conj.some(e => e.grimorio);
      const outrasFontes = unicos(extras.filter(g => g.atr && !d.conj.some(e => e.atr === g.atr))
        .map(g => g.fonte + ' usa ' + D.ATRN[g.atr].n + ' (CD ' + g.cd + ', ataque ' + sinal(g.atq) + ')'));
      f3 = {
        cab: cab3,
        niveis: niveis.filter(n => n.nv === 0 ? n.magias.length : n.total || n.pacto || n.magias.length),
        vazios: niveis.filter(n => n.nv > 0 && !n.total && !n.pacto && !n.magias.length).map(n => n.nv),
        dicas: [
          'TRUQUES (o 0): os truques que você conhece. Eles não gastam espaço.',
          'Em cada nível, ESPAÇOS TOTAL é quantos espaços desse nível você tem. ESPAÇOS USADOS é a lápis: marque os que gastar. O descanso longo devolve todos.',
          'A bolinha antes de cada magia é PREPARADA: pinte a das magias preparadas.' + (mago ? ' Mago: escreva todas as magias do grimório e pinte a lápis só as preparadas.' : ''),
          ...d.conj.map(e => (e.troca ? e.nome + ': ' + e.troca : '')),
          d.pacto ? 'Magia de Pacto: ' + (d.pacto.qtd === 1 ? 'o seu espaço é de nível ' + d.pacto.nv + ' e volta' : 'os seus ' + d.pacto.qtd + ' espaços são todos de nível ' + d.pacto.nv + ' e voltam') +
            ' também no descanso curto. Escreva no nível ' + d.pacto.nv + ', com a nota "pacto".' : '',
          outrasFontes.length ? 'Magias de outras fontes usam o atributo delas: ' + outrasFontes.join('; ') + '.' : ''
        ].filter(Boolean)
      };
    }

    return { nome, classes, nivel, f1, f2, f3 };
  };
})(window.DND);

window.APP = window.APP || {};
(function (A, D) {
  'use strict';
  if (!A.h) return;   /* no Node (testes) só a parte de cima roda */
  const h = A.h;

  A.telaPapel = function (raiz, id) {
    const p = A.armazem.obter(id);
    if (!p) { A.naoEncontrada(raiz); return; }
    const d = D.derivar(p);
    const g = D.papel.montar(p, d, { armas: A.armasTxt });
    if (!A.ui.papel || A.ui.papel.id !== id) A.ui.papel = { id, folha: 1, dicas: true };
    const ui = A.ui.papel;
    if (ui.folha === 3 && !g.f3) ui.folha = 1;
    const redesenhar = () => A.telaPapel(raiz, id);

    /* ---------- peças ---------- */
    const dica = t => (ui.dicas && t ? h('p.pp-dica', null, t) : null);
    const lapis = c => (c.lapis ? h('span.pp-lapis', { title: 'Escreva a lápis: muda durante o jogo' }, '✎ lápis') : null);
    const valor = c => (c.val === '' ? h('div.pp-val.vazio', null, c.vazio || 'em branco') : h('div.pp-val', null, c.val));
    const caixa = (c, cls, semDica) => h('div.pp-caixa' + (cls ? '.' + cls : ''), null,
      valor(c), h('div.pp-rot', null, c.rot, lapis(c)), semDica ? null : dica(c.dica));
    /* dicas de caixas estreitas, lado a lado: vão numa lista embaixo delas */
    const dicasJuntas = pares => (ui.dicas ? h('ul.pp-dicas-juntas', null, pares.map(([t, c]) => h('li', null, h('strong', null, t + ': '), c.dica))) : null);
    const bola = on => h('span.pp-bola' + (on ? '.on' : ''), { 'aria-hidden': 'true' });
    const lst = (linhas, cls) => h('ul.pp-lista' + (cls ? '.' + cls : ''), null, linhas.map(l => h('li' + (l.prof ? '.prof' : ''), null,
      bola(l.prof), h('span.pp-num', null, l.v),
      h('span.pp-n', null, l.rot, l.atr ? h('span.pp-atr-ab', null, ' (' + l.atr + ')') : null, l.esp ? h('strong.pp-esp', { title: 'Especialista' }, ' E') : null,
        h('span.escondido', null, l.prof ? (l.esp ? ': pinte a bolinha (especialista)' : ': pinte a bolinha') : ': bolinha vazia')),
      l.nota ? h('span.pp-nota', null, l.nota) : null)));
    const quadro = (rot, corpo, o) => h('section.pp-quadro' + (o && o.cls ? '.' + o.cls : ''), null,
      h('div.pp-quadro-corpo', null, corpo), h('div.pp-rot', null, rot, o && o.lapis ? lapis({ lapis: true }) : null), dica(o && o.dica));
    const grupos = gs => (gs.length ? gs.map(gr => h('div.pp-grupo', null, h('h4', null, gr.t),
      h('ul.pp-carac', null, gr.itens.map(it => h('li', null,
        h('span.pp-carac-n', null, it.n), it.x ? h('span.pp-carac-x', null, ' · ' + it.x) : null,
        it.uso ? h('span.pp-uso', null, it.uso) : null,
        ui.dicas && it.d ? h('span.pp-carac-d', null, it.d) : null))))) : h('p.pp-val.vazio', null, 'nada por enquanto'));

    /* ---------- folha 1 ---------- */
    function folha1() {
      const f = g.f1;
      const [nome, ...resto] = f.cab;
      const atq = f.ataques;
      const principais = atq.linhas.slice(0, 3), outras = atq.linhas.slice(3);
      const m = f.equip.moedas;
      return [
        h('div.pp-cab', null, caixa(nome, 'pp-nome'), h('div.pp-cab-grade', null, resto.map(c => caixa(c)))),
        h('div.pp-f1', null,
          h('div.pp-col.pp-col-esq', null,
            dica(f.atrDica),
            h('div.pp-esq-topo', null,
              h('div.pp-atrs', null, f.atributos.map(a => h('div.pp-atr', null,
                h('div.pp-atr-rot', null, a.rot),
                h('div.pp-atr-mod', { title: 'Modificador' }, a.mod),
                h('div.pp-atr-val', { title: 'Valor do atributo' }, a.val)))),
              h('div.pp-esq-dir', null,
                caixa(f.inspiracao, 'pp-curta'), caixa(f.bp, 'pp-curta'),
                quadro(f.tr.rot, lst(f.tr.linhas), { dica: f.tr.dica }),
                quadro(f.pericias.rot, lst(f.pericias.linhas, 'pericias'), { dica: f.pericias.dica }))),
            caixa(f.passiva, 'pp-curta'),
            quadro(f.idiomas.rot, h('ul.pp-itens', null, f.idiomas.itens.map(t => h('li', null, t))), { dica: f.idiomas.dica })),
          h('div.pp-col.pp-col-meio', null,
            h('div.pp-trio', null, caixa(f.ca, 'pp-escudo', true), caixa(f.iniciativa, '', true), caixa(f.desloc, '', true)),
            dicasJuntas([['CA', f.ca], ['Iniciativa', f.iniciativa], ['Deslocamento', f.desloc]]),
            h('section.pp-quadro.pp-pv', null,
              h('div.pp-linha-in', null, h('span.pp-rot-in', null, 'PV Totais'), h('strong.pp-val-in', null, f.pvTotal.val)),
              valor(f.pvAtual), h('div.pp-rot', null, f.pvAtual.rot, lapis(f.pvAtual)), dica(f.pvTotal.dica), dica(f.pvAtual.dica)),
            caixa(f.pvTemp),
            h('div.pp-duo', null,
              h('section.pp-quadro', null, h('div.pp-linha-in', null, h('span.pp-rot-in', null, 'Total'), h('strong.pp-val-in', null, f.dv.val)),
                h('div.pp-rot', null, f.dv.rot, lapis(f.dv))),
              h('section.pp-quadro', null, h('div.pp-morte', null,
                h('span', null, 'SUCESSOS'), h('span.pp-bolas', null, bola(), bola(), bola()),
                h('span', null, 'FRACASSOS'), h('span.pp-bolas', null, bola(), bola(), bola())),
              h('div.pp-rot', null, f.morte.rot, lapis(f.morte)))),
            dicasJuntas([['Dados de Vida', f.dv], ['Testes contra a morte', f.morte]]),
            quadro(atq.rot, [
              h('table.pp-atq', null,
                h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'NOME'), h('th', { scope: 'col' }, 'BÔNUS'), h('th', { scope: 'col' }, 'DANO / TIPO'))),
                h('tbody', null, principais.map(a => h('tr', null, h('td', null, a.nome), h('td.num', null, a.bonus), h('td', null, a.dano))),
                  Array.from({ length: 3 - principais.length }, () => h('tr.vazia', null, h('td', null, 'em branco'), h('td'), h('td'))))),
              h('p.pp-sub', null, 'No espaço de baixo:'),
              h('ul.pp-itens', null,
                outras.map(a => h('li', null, h('strong', null, a.nome), ' ' + a.bonus + ', ' + a.dano)),
                atq.linhas.filter(a => a.det).map(a => h('li', null, a.nome + ': ' + a.det + (a.semProf ? ' · sem proficiência' : ''))),
                atq.magia.map(t => h('li', null, t)))
            ], { dica: atq.dica }),
            quadro(f.equip.rot, h('div.pp-equip', null,
              h('ul.pp-moedas', null, [['PC', m.pc], ['PP', m.pp], ['PE', m.pe], ['PO', m.po], ['PL', m.pl]].map(([k, v]) =>
                h('li', null, h('span.pp-moeda-k', null, k), h('span.pp-moeda-v', null, String(v))))),
              f.equip.itens.length ? h('ul.pp-itens', null, f.equip.itens.map(t => h('li', null, t))) : h('p.pp-val.vazio', null, 'sem itens no app')),
            { dica: f.equip.dica, lapis: true })),
          h('div.pp-col.pp-col-dir', null,
            h('div.pp-pers', null, f.personalidade.map(c => caixa(c)), dica(f.persDica)),
            quadro(f.carac.rot, grupos(f.carac.grupos), { dica: f.carac.dica, cls: 'pp-carac-q' })))
      ];
    }

    /* ---------- folha 2 ---------- */
    function folha2() {
      const f = g.f2;
      const [nome, ...resto] = f.cab;
      return [
        h('div.pp-cab', null, caixa(nome, 'pp-nome'), h('div.pp-cab-grade', null, resto.map(c => caixa(c, '', true))), dica(f.cabDica),
          ui.dicas && resto[1].dica !== 'À sua escolha.' ? h('p.pp-dica', null, h('strong', null, 'Altura: '), resto[1].dica) : null),
        h('div.pp-f2', null,
          caixa(f.aparencia, 'pp-a-apar'),
          h('section.pp-caixa.pp-a-aliados', null, h('div.pp-aliados', null, valor(f.aliados),
            h('div.pp-simbolo', null, h('span.pp-rot-in', null, 'NOME'), h('span.pp-rot-in', null, 'SÍMBOLO'))),
          h('div.pp-rot', null, f.aliados.rot), dica(f.aliados.dica)),
          caixa(f.historia, 'pp-a-hist'),
          quadro(f.outras.rot, grupos(f.outras.grupos), { dica: f.outras.dica, cls: 'pp-carac-q.pp-a-outras' }),
          caixa(f.tesouro, 'pp-a-tes'))
      ];
    }

    /* ---------- folha 3 ---------- */
    function folha3() {
      const f = g.f3;
      const [classe, ...nums] = f.cab;
      const vz = f.vazios;
      const espacos = n => (n.total ? String(n.total) : '') + (n.pacto ? (n.total ? ' + ' : '') + n.pacto + ' (pacto)' : '');
      return [
        h('div.pp-cab', null, caixa(classe, 'pp-nome'), h('div.pp-cab-grade', null, nums.map(c => caixa(c, '', true)))),
        dicasJuntas([['Habilidade chave', nums[0]], ['CD do TR', nums[1]], ['Bônus de ataque', nums[2]]]),
        ui.dicas ? h('ul.pp-dicas3', null, f.dicas.map(t => h('li', null, t))) : null,
        h('div.pp-niveis', null, f.niveis.map(n => h('section.pp-nivel', { 'aria-label': n.nv ? 'Nível ' + n.nv : 'Truques' },
          h('div.pp-nivel-topo', null, h('span.pp-nivel-n', null, String(n.nv)),
            n.nv === 0 ? h('span.pp-nivel-t', null, 'TRUQUES')
              : h('span.pp-espacos', null,
                h('span', null, h('span.pp-rot-in', null, 'ESPAÇOS TOTAL '), h('strong.pp-val-in', null, espacos(n) || '0')),
                h('span', null, h('span.pp-rot-in', null, 'ESPAÇOS USADOS '), h('span.pp-lapis', null, '✎ lápis')))),
          n.magias.length ? h('ul.pp-lista.pp-magias', null, n.magias.map(m => h('li' + (m.prep ? '.prof' : ''), null,
            n.nv ? bola(m.prep) : h('span.pp-traco', { 'aria-hidden': 'true' }, '–'),
            h('span.pp-n', null, m.n, n.nv ? h('span.escondido', null, m.prep ? ': pinte a bolinha' : ': bolinha vazia') : null),
            m.notas.length ? h('span.pp-nota', null, m.notas.join(' · ')) : null)))
            : h('p.pp-val.vazio', null, 'nenhuma magia deste nível ainda')))),
        vz.length ? h('p.pp-sub', null, (vz.length === 1 ? 'O nível ' + vz[0] + ' fica' : 'Os níveis ' + vz[0] + ' a ' + vz[vz.length - 1] + ' ficam') + ' em branco por enquanto.') : null
      ];
    }

    const folhas = [[1, 'Folha 1', 'personagem'], [2, 'Folha 2', 'detalhes']].concat(g.f3 ? [[3, 'Folha 3', 'magias']] : []);
    A.trocar(raiz, h('article.papel', null,
      h('header.papel-topo', null,
        h('div', null, h('h1', null, 'Ficha de papel'), h('p.sub', null, (g.nome || 'Sem nome') + ' · Nível ' + g.nivel + (g.classes ? ' · ' + g.classes : ''))),
        h('div.ficha-acoes', null,
          h('a.btn.sec', { href: '#ficha-' + id }, A.icone('voltar'), 'Voltar à ficha'),
          g.f3 ? h('a.btn.sec', { href: '#grimorio-' + id }, A.icone('livro'), 'Grimório') : null)),
      h('p.papel-intro', null, 'Para quem joga com a ficha impressa: a clássica de D&D 5e em português, de 3 folhas (a de 2014). ',
        'Cada quadro abaixo tem o mesmo nome do espaço na folha e mostra o que escrever nele, já com as regras de 2024. ',
        'O que está em azul é o que vai no papel.'),
      h('div.papel-barra', null,
        h('div.abas', { role: 'tablist', 'aria-label': 'Folhas da ficha' }, folhas.map(([n, t, s]) => h('button.aba' + (ui.folha === n ? '.on' : ''), {
          type: 'button', role: 'tab', 'aria-selected': ui.folha === n ? 'true' : 'false', 'data-fk': 'pp-folha' + n,
          onclick: () => { ui.folha = n; redesenhar(); }
        }, t, h('span.aba-sub', null, s)))),
        h('label.alternar', null, h('input', { type: 'checkbox', checked: ui.dicas, 'data-fk': 'pp-dicas', onchange: e => { ui.dicas = e.target.checked; redesenhar(); } }), 'Mostrar explicações')),
      h('p.legenda.pp-legenda', null, bola(true), ' pinte a bolinha · ', h('span.pp-lapis', null, '✎ lápis'), ' escreva de leve, porque muda durante o jogo'),
      h('section.pp-folha', { role: 'tabpanel', 'aria-label': folhas.find(x => x[0] === ui.folha)[1] },
        ui.folha === 1 ? folha1() : ui.folha === 2 ? folha2() : folha3())));
  };
})(window.APP, window.DND);
