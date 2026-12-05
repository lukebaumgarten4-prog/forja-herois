/* Forja de Heróis — assistente de criação de ficha, passo a passo. */
window.APP = window.APP || {};
(function (A, D) {
  'use strict';
  const h = A.h, arr = D.arr;
  const PASSOS = [
    { id: 'nome', n: 'Nome' }, { id: 'classe', n: 'Classe' }, { id: 'especie', n: 'Espécie' },
    { id: 'antecedente', n: 'Antecedente' }, { id: 'atributos', n: 'Atributos' }, { id: 'pericias', n: 'Perícias' },
    { id: 'escolhas', n: 'Escolhas' }, { id: 'equipamento', n: 'Equipamento' }, { id: 'magias', n: 'Magias' },
    { id: 'revisao', n: 'Revisão' }
  ];
  const OBRIGATORIO = { nome: 1, classe: 1, especie: 1, antecedente: 1 };

  /* ---------- rascunho ---------- */
  let tRasc = 0;
  A.rascunho = {
    ler() {
      try {
        const o = JSON.parse(A.ls.get(A.chaveLocal('forja.rascunho')) || 'null');
        if (!o || !o.p) return null;
        return { p: D.normalizar(o.p), passo: PASSOS.some(x => x.id === o.passo) ? o.passo : 'nome' };
      } catch (e) { return null; }
    },
    gravar() {
      clearTimeout(tRasc);
      tRasc = setTimeout(() => { if (A.cria) A.ls.set(A.chaveLocal('forja.rascunho'), JSON.stringify({ p: A.cria.p, passo: A.cria.passo })); }, 300);
    },
    apagar() { clearTimeout(tRasc); A.ls.del(A.chaveLocal('forja.rascunho')); }
  };
  A.novaFicha = function () { A.cria = { p: D.novo(), passo: 'nome' }; A.ui.mag = {}; A.ui.filtros = {}; A.rascunho.gravar(); };

  /* ---------- quais escolhas aparecem em qual passo ---------- */
  const passoDoSlot = s => {
    if (s.key.startsWith('esp.') && !s.sub) return 'especie';
    if (s.key === 'ant.ferr' || s.key === 'orig.idiomas') return 'antecedente';
    if (s.base) return 'pericias';
    return 'escolhas';
  };
  const slotsDoPasso = (d, id) => d.escolhasLista.filter(s => passoDoSlot(s) === id);
  const temMagias = p => { const c = D.CLS[(p.niveis[0] || {}).c]; return !!(c && c.conj); };
  const ativos = (p, d) => PASSOS.filter(x => (x.id !== 'magias' || temMagias(p)) && (x.id !== 'escolhas' || !d || slotsDoPasso(d, 'escolhas').length));

  function statusPasso(id, p, d) {
    const slotsOk = () => slotsDoPasso(d, id).every(s => D.estadoEscolha(p, s, d).ok);
    switch (id) {
      case 'nome': return !!p.nome.trim();
      case 'classe': return p.niveis.length > 0;
      case 'especie': return !!p.especie && slotsOk();
      case 'antecedente': return !!p.antecedente && slotsOk();
      case 'atributos': return !!p.antecedente && D.estadoAtributos(p).ok;
      case 'pericias': case 'escolhas': return p.niveis.length > 0 && slotsOk();
      case 'equipamento': return p.niveis.length > 0 && !!p.antecedente;
      case 'magias': return d.conj.every(e => e.estado && e.estado.ok);
      default: return false;
    }
  }
  const faltaObrigatorio = (id, p) => ({ nome: !p.nome.trim() && 'Dê um nome ao personagem.', classe: !p.niveis.length && 'Escolha uma classe.',
    especie: !p.especie && 'Escolha uma espécie.', antecedente: !p.antecedente && 'Escolha um antecedente.' })[id] || '';

  /* ---------- tela ---------- */
  A.telaCriar = function (raiz) {
    if (!A.cria) { const r = A.rascunho.ler(); A.cria = r || { p: D.novo(), passo: 'nome' }; }
    const C = A.cria, p = C.p;
    const d = D.derivar(p);
    const lista = ativos(p, d);
    if (!lista.some(x => x.id === C.passo)) {
      const ordem = PASSOS.map(x => x.id);
      const ant = ordem.slice(0, ordem.indexOf(C.passo)).reverse().find(id => lista.some(x => x.id === id));
      C.passo = ant || 'nome';
    }
    const idx = lista.findIndex(x => x.id === C.passo);
    const mudou = () => { A.rascunho.gravar(); A.telaCriar(raiz); };
    const ir = id => { C.passo = id; A.rascunho.gravar(); A.telaCriar(raiz); const t = document.getElementById('topo-passo'); if (t) t.scrollIntoView({ block: 'start' }); };
    const proximo = () => {
      const f = OBRIGATORIO[C.passo] && faltaObrigatorio(C.passo, p);
      if (f) { A.aviso(f, 'erro'); const alvo = raiz.querySelector('.passo-corpo [data-fk], .passo-corpo button'); if (alvo) alvo.focus(); return; }
      if (idx < lista.length - 1) ir(lista[idx + 1].id);
    };
    const bloqueado = i => lista.slice(0, i).some(x => OBRIGATORIO[x.id] && faltaObrigatorio(x.id, p));

    const corpo = ({
      nome: passoNome, classe: passoClasse, especie: passoEspecie, antecedente: passoAntecedente, atributos: passoAtributos,
      pericias: passoPericias, escolhas: passoEscolhas, equipamento: passoEquipamento, magias: passoMagias, revisao: passoRevisao
    })[C.passo](p, d, mudou, ir);

    const c = D.CLS[(p.niveis[0] || {}).c];
    A.trocar(raiz, h('div.assistente', null,
      h('div.assistente-topo', { id: 'topo-passo' },
        h('div.titulo-linha', null, h('h1', null, p.nome.trim() ? p.nome : 'Nova ficha'),
          h('p.sub', null, [c ? c.n : null, D.ESP[p.especie] ? D.ESP[p.especie].n : null, D.ANT[p.antecedente] ? D.ANT[p.antecedente].n : null].filter(Boolean).join(' · ') || 'Vamos criar seu personagem passo a passo')),
        h('nav.passos', { 'aria-label': 'Etapas da criação' }, h('ol', null, lista.map((x, i) => {
          const ok = x.id !== 'revisao' && statusPasso(x.id, p, d);
          const bloq = bloqueado(i);
          return h('li', null, h('button.passo' + (x.id === C.passo ? '.atual' : '') + (ok ? '.ok' : '') + (bloq ? '.bloq' : ''), {
            type: 'button', 'aria-current': x.id === C.passo ? 'step' : null, 'aria-disabled': bloq ? 'true' : null,
            onclick: () => { if (bloq) { A.aviso(lista.slice(0, i).map(y => OBRIGATORIO[y.id] && faltaObrigatorio(y.id, p)).filter(Boolean)[0], 'erro'); return; } ir(x.id); }
          }, h('span.passo-num', null, ok ? A.icone('check') : String(i + 1)), h('span.passo-n', null, x.n)));
        })))),
      h('div.passo-corpo', null, corpo),
      h('div.passo-barra', null,
        h('button.btn.sec', { type: 'button', disabled: idx === 0, onclick: () => ir(lista[idx - 1].id) }, A.icone('voltar'), 'Voltar'),
        h('span.passo-pos', null, 'Etapa ' + (idx + 1) + ' de ' + lista.length),
        C.passo === 'revisao'
          ? h('button.btn.prim', { type: 'button', onclick: () => salvarFicha(p) }, A.icone('check'), 'Salvar ficha')
          : h('button.btn.prim', { type: 'button', onclick: proximo }, 'Próximo', A.icone('seta')))));
  };

  /* ---------- passos ---------- */
  function cabecalho(titulo, texto) { return [h('h2', null, titulo), texto ? h('p.lead', null, texto) : null]; }

  function passoNome(p, d, mudou) {
    const campo = (rot, prop, ph, fk, ajuda) => h('label.campo-bloco', null, h('span.campo-rot', null, rot),
      h('input.campo', { type: 'text', value: p[prop], maxlength: 80, placeholder: ph, 'data-fk': fk, autocomplete: 'off',
        oninput: e => { p[prop] = e.target.value; A.rascunho.gravar(); const t = document.querySelector('.assistente-topo h1'); if (t && prop === 'nome') t.textContent = p.nome.trim() || 'Nova ficha'; },
        onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); const b = document.querySelector('.passo-barra .btn.prim'); if (b) b.click(); } } }),
      ajuda ? h('span.campo-ajuda', null, ajuda) : null);
    return [cabecalho('Como seu personagem se chama?', 'Vamos montar a ficha em etapas curtas: classe, espécie, antecedente, atributos, perícias, equipamento e magias. Você pode voltar e mudar qualquer coisa antes de salvar.'),
      h('div.cartao.formulario', null,
        campo('Nome do personagem', 'nome', 'Ex.: Liriel Folhaprata', 'nome', null),
        campo('Nome do jogador (opcional)', 'jogador', 'Quem vai jogar com ele', 'jogador', null))];
  }

  function escolherClasse(p, id) {
    const c = D.CLS[id];
    if ((p.niveis[0] || {}).c === id) return;
    p.niveis = [{ c: id, pv: c.dv, modo: 'max' }];
    p.kit.classe = 'A';
  }
  function passoClasse(p, d, mudou) {
    const atual = (p.niveis[0] || {}).c;
    const c = D.CLS[atual];
    const painel = h('aside.painel-detalhe', { id: 'detalhe-classe', 'aria-live': 'polite' },
      c ? [h('div.painel-topo', null, A.emblema(c.id, 'grande'), h('div', null, h('h3', null, c.n), h('p.en', null, c.en))), A.detalheClasse(c)]
        : h('div.painel-vazio', null, A.icone('info'), h('p', null, 'Toque numa classe para ver a explicação completa: o que ela faz, como luta, que magias usa e quais subclasses pode escolher.')));
    const faceis = D.CLASSES.filter(x => x.cx === 'Baixa').map(x => x.n);
    return [cabecalho('Escolha a classe principal', 'A classe é a profissão de aventureiro do personagem: define como ele luta, quanta vida tem e se usa magia. Mais tarde, ao subir de nível, você pode misturar classes (multiclasse).'),
      faceis.length ? h('p.dica-iniciante', null, A.icone('estrela'), h('span', null, h('strong', null, 'Primeira vez? '),
        faceis.join(' e ') + (faceis.length > 1 ? ' são as classes' : ' é a classe') + ' que o Livro do Jogador marca como complexidade baixa: menos regras para acompanhar na mesa, bom ponto de partida.')) : null,
      h('div.escolha-dupla', null,
        h('div.grade-cartoes', { role: 'group', 'aria-label': 'Classes' }, D.CLASSES.map(x => h('button.cartao-op' + (x.id === atual ? '.on' : ''), {
          type: 'button', 'aria-pressed': x.id === atual ? 'true' : 'false', 'data-fk': 'cls|' + x.id,
          onclick: () => { escolherClasse(p, x.id); mudou(); if (window.innerWidth < 900) { const el = document.getElementById('detalhe-classe'); if (el) el.scrollIntoView({ behavior: A.reduzido() ? 'auto' : 'smooth', block: 'start' }); } }
        }, A.emblema(x.id), h('span.co-n', null, x.n), h('span.co-sub', null, x.papel),
        h('span.co-chips', null, A.chip('d' + x.dv), A.chip(x.prim.map(a => D.ATRN[a].a).join(x.primOu ? ' ou ' : ' + ')), A.chip('Complexidade ' + x.cx.toLowerCase()))))),
        painel)];
  }

  function passoEspecie(p, d, mudou) {
    const e = D.ESP[p.especie];
    const slots = slotsDoPasso(d, 'especie');
    const painel = h('aside.painel-detalhe', { id: 'detalhe-especie' },
      e ? [h('div.painel-topo', null, h('div', null, h('h3', null, e.n), h('p.en', null, e.en))),
        h('p.lead', null, e.d),
        h('dl.fatos', null, h('div.fato', null, h('dt', null, 'Tamanho'), h('dd', null, e.tam)), h('div.fato', null, h('dt', null, 'Deslocamento'), h('dd', null, A.metros(e.desloc))),
          e.visao ? h('div.fato', null, h('dt', null, 'Visão no escuro'), h('dd', null, A.metros(e.visao))) : null),
        h('h4', null, 'Traços'), A.listaCarac(e.tracos.map(t => ({ n: t.n, d: t.d }))),
        slots.length ? h('p.dica', null, 'As escolhas desta espécie ficam logo abaixo da lista.') : null]
        : h('div.painel-vazio', null, A.icone('info'), h('p', null, 'Toque numa espécie para ver seus traços e escolhas.')));
    return [cabecalho('Escolha a espécie', 'A espécie é a origem do corpo do personagem: tamanho, deslocamento, sentidos e alguns poderes naturais. No D&D 2024 ela não dá bônus de atributo (isso vem do antecedente).'),
      h('div.escolha-dupla', null,
        h('div.grade-cartoes', { role: 'group', 'aria-label': 'Espécies' }, D.ESPECIES.map(x => h('button.cartao-op' + (x.id === p.especie ? '.on' : ''), {
          type: 'button', 'aria-pressed': x.id === p.especie ? 'true' : 'false', 'data-fk': 'esp|' + x.id,
          onclick: () => { if (p.especie !== x.id) { p.especie = x.id; mudou(); } if (window.innerWidth < 900) { const el = document.getElementById('detalhe-especie'); if (el) el.scrollIntoView({ block: 'start' }); } }
        }, h('span.co-n', null, x.n), h('span.co-sub', null, x.d.split('.')[0] + '.'),
        h('span.co-chips', null, A.chip(x.tam), A.chip(A.metros(x.desloc)), x.visao ? A.chip('Visão ' + A.metros(x.visao)) : null)))),
        painel),
      e && slots.length ? h('section.escolhas-passo', { 'aria-label': 'Escolhas da espécie' },
        h('h2', null, 'Escolhas de ' + e.n),
        slots.map(s => A.blocoEscolha(p, s, d, mudou)),
        slots.some(s => s.def.tipo === 'talentoOrigem') ? h('p.dica', null, 'Se o talento escolhido pedir mais decisões, elas aparecem na etapa Escolhas.') : null) : null];
  }

  function passoAntecedente(p, d, mudou) {
    const a = D.ANT[p.antecedente];
    const slots = slotsDoPasso(d, 'antecedente');
    const t = a && D.TAL[a.talento];
    const painel = h('aside.painel-detalhe', { id: 'detalhe-ant' },
      a ? [h('div.painel-topo', null, h('div', null, h('h3', null, a.n), h('p.en', null, a.en))),
        h('p.lead', null, a.d),
        h('h4', null, 'O que ele dá'),
        h('ul.beneficios', null,
          h('li', null, h('strong', null, 'Atributos: '), a.atr.map(x => D.ATRN[x].n).join(', '), ' — você distribui +2 e +1 (ou +1 em cada) na etapa Atributos.'),
          h('li', null, h('strong', null, 'Talento de origem: '), t.n, '. ', h('span.muted', null, t.d)),
          h('li', null, h('strong', null, 'Perícias: '), a.pericias.map(id => D.PER[id].n).join(' e '), '.'),
          h('li', null, h('strong', null, 'Ferramenta: '), a.ferr[0] === '?' ? D.FERRAMENTAS[a.ferr.slice(1)].n + ' (você escolhe uma)' : D.FERR[a.ferr].n, '.'),
          h('li', null, h('strong', null, 'Equipamento: '), a.equip.map(s => D.itemDe(s, p).n).join(', ') + ' e ' + a.po + ' PO — ou 50 PO no lugar (decida na etapa Equipamento).')),
        slots.length ? h('p.dica', null, 'As escolhas deste antecedente ficam logo abaixo da lista.') : null,
        t.esc ? h('p.dica', null, 'O talento ' + t.n + ' pede escolhas próprias: elas aparecem na etapa Escolhas.') : null]
        : h('div.painel-vazio', null, A.icone('info'), h('p', null, 'Toque num antecedente para ver o que ele dá ao personagem.')));
    return [cabecalho('Escolha o antecedente', 'O antecedente é o que o personagem fazia antes de virar aventureiro. É ele que dá os bônus de atributo, um talento de origem, duas perícias, uma ferramenta e o equipamento inicial.'),
      h('div.escolha-dupla', null,
        h('div.grade-cartoes', { role: 'group', 'aria-label': 'Antecedentes' }, D.ANTECEDENTES.map(x => h('button.cartao-op' + (x.id === p.antecedente ? '.on' : ''), {
          type: 'button', 'aria-pressed': x.id === p.antecedente ? 'true' : 'false', 'data-fk': 'ant|' + x.id,
          onclick: () => { if (p.antecedente !== x.id) { p.antecedente = x.id; D.sugerirBonus(p); mudou(); } if (window.innerWidth < 900) { const el = document.getElementById('detalhe-ant'); if (el) el.scrollIntoView({ block: 'start' }); } }
        }, h('span.co-n', null, x.n),
        h('span.co-sub', null, D.TAL[x.talento].n + ' · ' + x.pericias.map(id => D.PER[id].n).join(', ')),
        h('span.co-chips', null, x.atr.map(at => A.chip(D.ATRN[at].a)))))),
        painel),
      a && slots.length ? h('section.escolhas-passo', { 'aria-label': 'Escolhas do antecedente' },
        h('h2', null, 'Escolhas de ' + a.n),
        slots.map(s => A.blocoEscolha(p, s, d, mudou))) : null];
  }

  function passoAtributos(p, d, mudou) {
    const c = D.CLS[p.niveis[0].c], ant = D.ANT[p.antecedente];
    if (!ant) return [cabecalho('Atributos'), h('p.alerta', null, 'Escolha um antecedente antes: é ele que dá os bônus de atributo.')];
    const est = D.estadoAtributos(p);
    const ATR = D.ATR_ID;
    const trocarMetodo = m => {
      if (m === p.metodo) return;
      p.metodo = m;
      if (m === 'compra') { if (D.custoCompra(p.base) > D.PONTOS) ATR.forEach(a => { p.base[a] = 8; }); p.atrib = {}; p.pool = []; }
      else if (m === 'array') { p.pool = D.ARRAY.slice(); p.atrib = {}; D.sugerirAtributos(p); }
      else { p.pool = []; p.atrib = {}; ATR.forEach(a => { p.base[a] = 8; }); A.ui.rolagens = null; }
      mudou();
    };
    const rolarTudo = () => {
      const res = [];
      for (let i = 0; i < 6; i++) {
        const ds = [A.rolar(6), A.rolar(6), A.rolar(6), A.rolar(6)];
        const menor = ds.indexOf(Math.min(...ds));
        res.push({ ds, menor, total: ds.reduce((s, x) => s + x, 0) - ds[menor] });
      }
      A.ui.rolagens = res; A.ui.animarRolagem = true;
      p.pool = res.map(r => r.total); p.atrib = {};
      D.sugerirAtributos(p);
      mudou();
    };
    const trocarIdx = (a, idx) => {
      const outro = ATR.find(b => b !== a && p.atrib[b] === idx);
      const antigo = p.atrib[a];
      p.atrib[a] = idx;
      if (outro) { if (antigo != null) p.atrib[outro] = antigo; else delete p.atrib[outro]; }
      ATR.forEach(b => { p.base[b] = p.atrib[b] != null ? p.pool[p.atrib[b]] : 8; });
      mudou();
    };
    const gasto = D.custoCompra(p.base), resta = D.PONTOS - gasto;
    const ajustar = (a, delta) => {
      const v = p.base[a] + delta;
      if (v < 8 || v > 15) return;
      if (D.custoCompra(Object.assign({}, p.base, { [a]: v })) > D.PONTOS) { A.aviso('Pontos insuficientes.'); return; }
      p.base[a] = v; mudou();
    };
    const linhas = D.ATR.map(at => {
      const a = at.id, b = (p.bonusAnt || {})[a] || 0, total = Math.min(20, p.base[a] + b);
      let base;
      if (p.metodo === 'compra') {
        const prox = p.base[a] < 15 ? D.CUSTO[p.base[a] + 1] - D.CUSTO[p.base[a]] : null;
        base = h('div.passo-num-ctrl', null,
          h('button.btn.icone-so.sec', { type: 'button', 'aria-label': 'Diminuir ' + at.n, 'data-fk': 'm|' + a, disabled: p.base[a] <= 8, onclick: () => ajustar(a, -1) }, A.icone('menos')),
          h('output.valor', { 'aria-label': at.n + ' base' }, String(p.base[a])),
          h('button.btn.icone-so.sec', { type: 'button', 'aria-label': 'Aumentar ' + at.n + (prox ? ' (custa ' + prox + ')' : ''), 'data-fk': 'p|' + a, disabled: p.base[a] >= 15 || prox > resta, onclick: () => ajustar(a, 1) }, A.icone('mais')),
          h('span.custo', null, prox ? '+1 custa ' + prox : 'máximo'));
      } else {
        base = h('select.campo.curto', { 'aria-label': 'Valor de ' + at.n, 'data-fk': 'sel|' + a, disabled: !p.pool.length, onchange: e => { if (e.target.value !== '') trocarIdx(a, +e.target.value); } },
          h('option', { value: '' }, '—'), p.pool.map((v, i) => {
            const dono = ATR.find(x => p.atrib[x] === i);
            return h('option', { value: i, selected: p.atrib[a] === i }, v + (dono && dono !== a ? ' (em ' + D.ATRN[dono].a + ')' : ''));
          }));
      }
      const prim = c.prim.includes(a);
      return h('tr' + (prim ? '.prim' : ''), null,
        h('th', { scope: 'row' }, h('span.atr-n', null, at.n), prim ? A.chip('principal de ' + c.n, 'ouro') : null, h('span.atr-d', null, at.d)),
        h('td', null, base),
        h('td.num', null, b ? '+' + b : '—'),
        h('td.num.total', null, String(total)),
        h('td.num', null, h('span.mod', null, A.sinal(D.mod(total)))));
    });
    const setBonus = (a, val) => {
      const bAnt = Object.assign({}, p.bonusAnt);
      if (val === 2) { const ex1 = Object.keys(bAnt).find(x => bAnt[x] === 1); const ex2 = Object.keys(bAnt).find(x => bAnt[x] === 2); p.bonusAnt = { [a]: 2 }; const um = ex1 && ex1 !== a ? ex1 : ex2 && ex2 !== a ? ex2 : ant.atr.find(x => x !== a); p.bonusAnt[um] = 1; }
      else { const ex2 = Object.keys(bAnt).find(x => bAnt[x] === 2); const dois = ex2 && ex2 !== a ? ex2 : ant.atr.find(x => x !== a); p.bonusAnt = { [dois]: 2, [a]: 1 }; }
      mudou();
    };
    const botoesBonus = val => h('div.seg', { role: 'group', 'aria-label': '+' + val + ' em' }, ant.atr.map(a => {
      const on = (p.bonusAnt || {})[a] === val;
      return h('button.seg-btn' + (on ? '.on' : ''), { type: 'button', 'aria-pressed': on ? 'true' : 'false', 'data-fk': 'b' + val + '|' + a, onclick: () => setBonus(a, val) }, D.ATRN[a].n);
    }));
    const rol = A.ui.rolagens;
    const blocoRolar = p.metodo === 'rolar' ? h('div.rolagem', null,
      h('button.btn.prim', { type: 'button', onclick: rolarTudo }, A.icone('dado'), p.pool.length ? 'Rolar de novo' : 'Rolar 4d6 seis vezes'),
      p.pool.length ? h('p.dica', null, 'Cada valor é a soma dos 3 maiores de 4d6. Combine com o mestre se vale rolar de novo.') : h('p.dica', null, 'O app rola para você: 4d6 por atributo, descartando o menor dado.'),
      rol ? h('div.rolagem-res' + (A.ui.animarRolagem && !A.reduzido() ? '.animar' : ''), null, rol.map(r => h('div.rolagem-item', null,
        h('span.rolagem-dados', null, r.ds.map((x, i) => h('span.d6' + (i === r.menor ? '.descartado' : ''), null, String(x)))),
        h('strong', null, String(r.total))))) : (p.pool.length ? h('p', null, 'Valores: ' + p.pool.join(', ')) : null)) : null;
    A.ui.animarRolagem = false;
    return [cabecalho('Atributos', 'Os seis atributos dizem no que o personagem é bom. Cada um gera um modificador que entra nos testes, ataques e magias.'),
      h('div.seg.metodo', { role: 'group', 'aria-label': 'Método' }, [['compra', 'Compra de pontos'], ['array', 'Valores padrão'], ['rolar', 'Rolar dados']].map(([id, n]) =>
        h('button.seg-btn' + (p.metodo === id ? '.on' : ''), { type: 'button', 'aria-pressed': p.metodo === id ? 'true' : 'false', 'data-fk': 'met|' + id, onclick: () => trocarMetodo(id) }, n))),
      h('p.dica', null, p.metodo === 'compra' ? 'Todos começam em 8. Você tem 27 pontos: subir custa 1 ponto por valor até 13, e 2 pontos para 14 e 15. Nenhum valor passa de 15 antes do bônus.'
        : p.metodo === 'array' ? 'Distribua os valores 15, 14, 13, 12, 10 e 8 entre os atributos.' : 'Role os dados e distribua os seis resultados como quiser.'),
      blocoRolar,
      h('div.atr-topo', null,
        p.metodo === 'compra' ? h('div.pontos' + (resta < 0 ? '.erro' : resta === 0 ? '.ok' : ''), { 'aria-live': 'polite' }, h('strong', null, String(resta)), ' de ' + D.PONTOS + ' pontos restantes') : null,
        h('button.btn.sec', { type: 'button', disabled: p.metodo === 'rolar' && !p.pool.length, onclick: () => { if (p.metodo === 'array' && !p.pool.length) p.pool = D.ARRAY.slice(); D.sugerirAtributos(p); D.sugerirBonus(p); mudou(); } }, A.icone('estrela'), 'Sugerir para ' + c.n)),
      h('p.dica', null, 'Para ' + c.n + ', o mais importante é ' + c.prim.map(a => D.ATRN[a].n).join(c.primOu ? ' ou ' : ' e ') + '. Constituição ajuda todo mundo, porque aumenta os PV.'),
      h('div.tabela-rolagem', null, h('table.tabela.atributos', null,
        h('thead', null, h('tr', null, h('th', null, 'Atributo'), h('th', null, 'Valor base'), h('th', null, 'Antecedente'), h('th', null, 'Total'), h('th', null, 'Mod.'))),
        h('tbody', null, linhas))),
      h('section.cartao.bonus-ant', null,
        h('h3', null, 'Bônus do antecedente: ' + ant.n),
        h('p.dica', null, ant.n + ' melhora ' + ant.atr.map(a => D.ATRN[a].n).join(', ') + '. Escolha +2 em um e +1 em outro, ou +1 nos três.'),
        h('div.seg', { role: 'group', 'aria-label': 'Forma do bônus' }, [['21', '+2 e +1'], ['111', '+1, +1 e +1']].map(([id, n]) =>
          h('button.seg-btn' + (p.modoAnt === id ? '.on' : ''), { type: 'button', 'aria-pressed': p.modoAnt === id ? 'true' : 'false', onclick: () => { p.modoAnt = id; D.sugerirBonus(p); mudou(); } }, n))),
        p.modoAnt === '21' ? [h('div.bonus-linha', null, h('span.rot', null, '+2 em'), botoesBonus(2)), h('div.bonus-linha', null, h('span.rot', null, '+1 em'), botoesBonus(1))] : null),
      est.msg.length ? h('ul.avisos', null, est.msg.map(m => h('li', null, m))) : null,
      h('section.cartao.tr-passo', null,
        h('h3', null, 'Seus testes de resistência (TR)'),
        h('p.dica', null, 'Como ' + c.n + ', você é proficiente nos TR de ' + c.salv.map(a => D.ATRN[a].n).join(' e ') +
          ': neles soma o bônus de proficiência (+' + d.bp + '). Nos outros, só o modificador. Os números mudam sozinhos quando você mexe nos atributos acima.'),
        A.tabelaTR(d, true),
        A.explicaTR(d))];
  }

  function passoPericias(p, d, mudou) {
    const slots = slotsDoPasso(d, 'pericias');
    const fontes = {};
    Object.keys(d.perSrc).forEach(id => d.perSrc[id].forEach(src => {
      const nome = src === 'ant' ? 'Antecedente' : src.startsWith('esp.') ? 'Espécie' : src.startsWith('ant.tal') ? 'Talento do antecedente' : null;
      if (nome) (fontes[nome] = fontes[nome] || []).push(D.PER[id].n);
    }));
    return [cabecalho('Perícias', 'Perícias são áreas em que o personagem foi treinado. Nos testes delas você soma o bônus de proficiência (+' + d.bp + ' agora). Escolha as da sua classe.'),
      Object.keys(fontes).length ? h('div.cartao.ja-tem', null, h('h3', null, 'Você já tem'), h('ul', null, Object.keys(fontes).map(f => h('li', null, h('strong', null, f + ': '), fontes[f].join(', '))))) : null,
      slots.map(s => A.blocoEscolha(p, s, d, mudou)),
      h('h3', null, 'Como ficam suas perícias'),
      tabelaPericias(d)];
  }
  function tabelaPericias(d) {
    const desv = x => (x.id === 'furt' && d.furtDesv) || (d.armSemTreino && (x.atr === 'for' || x.atr === 'des'));
    return h('ul.pericias-grade', null, d.pericias.map(x => h('li' + (x.esp ? '.esp' : x.prof ? '.prof' : ''), { title: (D.PER[x.id] || {}).d || '' },
      h('span.marca', { 'aria-label': x.esp ? 'especialista' : x.prof ? 'proficiente' : 'sem proficiência' }, x.esp ? '◆' : x.prof ? '●' : '○'),
      h('span.per-n', null, x.n, desv(x) ? h('span.per-desv', { title: 'Desvantagem por causa da armadura' }, 'desv.') : null),
      h('span.per-a', null, D.ATRN[x.atr].a), h('strong.per-v', null, A.sinal(x.v)))));
  }
  A.tabelaPericias = tabelaPericias;

  function passoEscolhas(p, d, mudou) {
    const slots = slotsDoPasso(d, 'escolhas');
    return [cabecalho('Outras escolhas', 'Algumas características da classe, do talento e da espécie pedem uma decisão. Leia cada opção com calma: a explicação está em cada cartão.'),
      slots.length ? slots.map(s => A.blocoEscolha(p, s, d, mudou)) : h('p.vazio', null, 'Nada para escolher aqui.')];
  }

  A.descreverItem = function (it) {
    if (it.k === 'a' && D.ARMAS[it.id]) { const w = D.ARMAS[it.id]; return w.dano + ' ' + w.dt + (w.p.length ? ' · ' + w.p.map(x => (D.PROPRIEDADES[x] || [x])[0]).join(', ') : ''); }
    if (it.k === 'r' && D.ARMADURAS[it.id]) { const r = D.ARMADURAS[it.id]; return r.t === 'escudo' ? '+2 na CA' : 'CA ' + r.ca + (r.des === 99 ? ' + Des' : r.des ? ' + Des (até 2)' : '') + ' · ' + D.TREINO_ARMADURA[r.t].toLowerCase().replace(/s$/, ''); }
    if (it.k === 'p') return it.d || '';
    return '';
  };
  function listaKit(itens, p) {
    return h('ul.kit-itens', null, itens.map(s => { const it = D.itemDe(s, p); const ds = A.descreverItem(it); return h('li', null, h('span', null, it.n + (it.q > 1 ? ' ×' + it.q : '')), ds ? h('span.muted', null, ds) : null); }));
  }
  /* Prévia do personagem já com o kit escolhido (a ficha só recebe os itens ao salvar). */
  function comKit(p) {
    const eq = D.montarEquipamento(p);
    const pp = Object.assign({}, p, { inv: eq.inv, po: eq.po });
    D.vestirMelhor(pp);
    return { p: pp, d: D.derivar(pp) };
  }
  function passoEquipamento(p, d, mudou) {
    const c = D.CLS[p.niveis[0].c], a = D.ANT[p.antecedente];
    const opKit = (k, on, fn, titulo, conteudo) => h('button.kit-op' + (on ? '.on' : ''), { type: 'button', 'aria-pressed': on ? 'true' : 'false', onclick: fn },
      h('span.kit-topo', null, h('span.op-marca', null, on ? A.icone('check') : null), h('strong', null, titulo)), conteudo);
    const prev = D.montarEquipamento(p);
    const d2 = comKit(p).d;
    const previa = h('section.cartao.previa-kit', null, h('h3', null, 'Como você fica com este equipamento'),
      h('p', null, h('strong', null, 'Classe de Armadura ' + d2.ca), ' · ' + d2.caDet + '.'),
      A.tabelaAtaques ? A.tabelaAtaques(d2) : null,
      h('p.dica', null, 'Ataque = 1d20 + o número da coluna Ataque, contra a CA do alvo. Você pode trocar de armadura e arma depois, na ficha.'));
    return [cabecalho('Equipamento inicial', 'Escolha o kit da classe e o do antecedente. Quem prefere comprar tudo depois pode pegar ouro no lugar dos itens.'),
      h('section.cartao', null, h('h3', null, 'Kit de ' + c.n),
        h('div.kit-grade', null, c.kit.map(k => opKit(k.id, p.kit.classe === k.id, () => { p.kit.classe = k.id; mudou(); }, 'Opção ' + k.id + (k.itens.length ? '' : ': só ouro'),
          [k.itens.length ? listaKit(k.itens, p) : null, h('span.kit-po', null, k.po + ' PO')])))),
      a ? h('section.cartao', null, h('h3', null, 'Kit do antecedente: ' + a.n),
        h('div.kit-grade', null,
          opKit('A', p.kit.ant !== 'B', () => { p.kit.ant = 'A'; mudou(); }, 'Opção A: itens', [listaKit(a.equip, p), h('span.kit-po', null, a.po + ' PO')]),
          opKit('B', p.kit.ant === 'B', () => { p.kit.ant = 'B'; mudou(); }, 'Opção B: só ouro', h('span.kit-po', null, '50 PO')))) : null,
      h('section.cartao.resumo-kit', null, h('h3', null, 'Você vai começar com'),
        h('ul.kit-itens', null, prev.inv.map(it => h('li', null, h('span', null, it.n + (it.q > 1 ? ' ×' + it.q : ''))))),
        h('p.kit-po.grande', null, prev.po + ' PO (peças de ouro)'),
        h('p.dica', null, 'Depois de salvar você pode comprar, adicionar ou remover itens e escolher a armadura que está vestindo na própria ficha.')),
      previa];
  }

  function passoMagias(p, d, mudou) {
    const e = d.conj[0];
    if (!e) return [cabecalho('Magias'), h('p.vazio', null, 'Sua classe não conjura magias no nível 1.')];
    const extras = d.magiasExtra.filter(g => g.ids.length);
    return [cabecalho('Magias', 'Escolha as magias que seu personagem sabe usar. Toque no nome de uma magia para ler o que ela faz; toque no círculo para escolhê-la. As cores mostram a escola de magia.'),
      A.seletorMagias(p, d, e, mudou),
      extras.length ? h('section.cartao', null, h('h3', null, 'Outras magias que você já tem'),
        extras.map(g => h('div.extra-grupo', null, h('h4', null, g.fonte + (g.atr ? ' · usa ' + D.ATRN[g.atr].n : '')),
          g.ids.map(id => A.linhaMagia(D.MAG[id], { ctx: 'ex' + g.key, nota: g.nota || (g.livre ? '1× grátis por descanso longo' : '') }))))) : null];
  }

  function passoRevisao(p, d, mudou, ir) {
    const pend = d.pend;
    const passoDe = x => (x.magia ? 'magias' : passoDoSlot(x.s));
    const faltas = [];
    if (!D.estadoAtributos(p).ok) faltas.push({ txt: D.estadoAtributos(p).msg.join(' '), passo: 'atributos' });
    pend.forEach(x => faltas.push({ txt: x.magia ? 'Magias de ' + x.e.nome + ': ' + (x.st.falta ? 'faltam ' + x.st.falta : 'há magias demais') : A.tituloEscolha(x.s) + ' (' + (x.s.fonte || '') + ')' + (x.st.falta ? ': falta escolher ' + x.st.falta : ''), passo: passoDe(x) }));
    return [cabecalho('Revisão', 'Confira o personagem. Se algo estiver faltando, toque para voltar à etapa certa. Você também pode salvar e completar depois.'),
      faltas.length ? h('section.cartao.pendencias', null, h('h3', null, A.icone('alerta'), 'Ainda falta decidir'),
        h('ul', null, faltas.map(f => h('li', null, h('button.link', { type: 'button', onclick: () => ir(f.passo) }, f.txt))))) : h('p.tudo-ok', null, A.icone('check'), 'Tudo escolhido. Pode salvar!'),
      (() => { const k = comKit(p); return A.resumoFicha(k.p, k.d); })()];
  }

  function salvarFicha(p) {
    const f = ['nome', 'classe', 'especie', 'antecedente'].map(id => faltaObrigatorio(id, p)).filter(Boolean)[0];
    if (f) { A.aviso(f, 'erro'); return; }
    D.podar(p);
    const eq = D.montarEquipamento(p);
    p.inv = eq.inv; p.po = eq.po;
    D.vestirMelhor(p);
    p.pvAtual = D.derivar(p).pvMax;
    p.criado = new Date().toISOString();
    A.armazem.salvar(p);
    A.rascunho.apagar();
    A.cria = null;
    A.aviso('Ficha salva!');
    location.hash = '#ficha-' + p.id;
  }
})(window.APP, window.DND);
