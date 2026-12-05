/* Forja de Heróis — componentes reutilizados pelo assistente, pela subida de nível e pela ficha. */
window.APP = window.APP || {};
(function (A, D) {
  'use strict';
  const h = A.h, arr = D.arr;
  A.ui = A.ui || { mag: {}, filtros: {} };
  A.norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  const TITULOS = {
    pericia: 'Perícias', especializacao: 'Especialização', ferramenta: 'Ferramentas', pericOuFerr: 'Perícias ou ferramentas',
    pericOuEsp: 'Perícia', idioma: 'Idiomas', maestria: 'Maestria em armas', manobra: 'Manobras', metamagia: 'Metamagias',
    invocacao: 'Invocações Místicas', magia: 'Magias', talento: 'Aumento de atributo ou talento', dadiva: 'Dádiva épica',
    estilo: 'Estilo de luta', talentoOrigem: 'Talento de origem', subclasse: 'Subclasse', opcao: 'Escolha'
  };
  const DICAS = {
    especializacao: 'Especialização dobra o bônus de proficiência na perícia. Só vale para perícias em que você já é proficiente.',
    maestria: 'Com a maestria, a arma ganha um efeito extra sempre que você ataca com ela.',
    talento: 'O mais comum é "Aumento no Valor de Atributo" (+2 em um atributo ou +1 em dois). Ou troque por um talento.',
    dadiva: 'No nível 19 você ganha uma Dádiva Épica: um talento poderoso que também aumenta um atributo (até 30).',
    estilo: 'Estilos de Luta são talentos que reforçam um jeito de lutar.',
    invocacao: 'Invocações personalizam o Bruxo. Algumas exigem nível, um Pacto ou outra Invocação.',
    metamagia: 'Metamagias gastam Pontos de Feitiçaria (PF) para alterar suas magias.',
    manobra: 'Manobras gastam Dados de Superioridade para efeitos táticos.',
    talentoOrigem: 'Talentos de origem não têm pré-requisitos.'
  };
  const LONGA = { talento: 1, dadiva: 1, invocacao: 1, manobra: 1, metamagia: 1, talentoOrigem: 1, estilo: 1, magia: 1 };
  A.tituloEscolha = s => s.def.rot || (s.def.tipo === 'opcao' ? s.fonte : TITULOS[s.def.tipo] || 'Escolha');

  /* ---------- bloco genérico de escolha ---------- */
  A.blocoEscolha = function (p, s, d, mudou) {
    const def = s.def, st = D.estadoEscolha(p, s, d);
    const ehTal = def.tipo === 'talento' || def.tipo === 'dadiva';
    const multi = D.multipla(def), qtd = multi ? D.qtdDe(def, d) : 1;
    const v = p.esc[s.key];
    const sel = multi ? arr(v) : arr(ehTal ? D.idTalento(v) : v);
    const titulo = A.tituloEscolha(s);
    const origem = [s.cls ? D.CLS[s.cls].n + ' ' + s.clsNivel : '', s.fonte && s.fonte !== titulo && !/ \d+$/.test(s.fonte) ? s.fonte : ''].filter(Boolean).join(' · ');
    const ops = D.opcoes(p, s, d);
    const alternar = id => {
      const o = ops.find(x => x.id === id);
      if (o && o.off && !sel.includes(id)) { A.aviso(o.n + ': ' + o.off); return; }
      if (!multi) {
        if (ehTal) { if (D.idTalento(v) === id) return; p.esc[s.key] = id === 'asi' ? { id, asi: {} } : { id }; }
        else p.esc[s.key] = id;
      } else {
        const atual = arr(p.esc[s.key]).slice();
        const i = atual.indexOf(id);
        if (i >= 0) atual.splice(i, 1);
        else {
          if (qtd === 1) atual.length = 0;
          else if (atual.length >= qtd) { A.aviso('Você já escolheu ' + qtd + '. Desmarque uma opção para trocar.'); return; }
          atual.push(id);
        }
        if (atual.length) p.esc[s.key] = atual; else delete p.esc[s.key];
      }
      mudou();
    };
    const sec = h('section.escolha' + (st.ok ? '.ok' : ''), { id: 'esc-' + s.key.replace(/[^\w-]/g, '_') },
      h('div.escolha-topo', null,
        h('div', null, h('h3', null, titulo), origem ? h('p.escolha-origem', null, origem) : null),
        h('span.contador' + (st.ok ? '.ok' : ''), null, st.ok ? A.icone('check') : null,
          st.ok ? 'Feito' : multi && qtd > 1 ? sel.length + ' de ' + qtd : 'Escolha 1')),
      DICAS[def.tipo] ? h('p.dica', null, DICAS[def.tipo]) : null,
      st.conflito && st.conflito.length ? h('p.alerta', null, A.icone('alerta'), 'Revise: ' + st.conflito.join('; ')) : null);

    if (def.tipo === 'subclasse') {
      const c = D.CLS[def.cls];
      sec.append(h('div.subs-grade', null, c.subs.map(sb => A.cartaoSubclasse(c, sb, sel.includes(sb.id), () => alternar(sb.id)))));
      return sec;
    }
    if (def.tipo === 'magia') { sec.append(A.listaEscolhaMagia(s, ops, sel, qtd, alternar, A.magiasConhecidas(p, d, s.key))); return sec; }

    /* Mostra só o que o personagem pode pegar; as bloqueadas (já tem, requisito...) ficam atrás de um botão. */
    const longa = LONGA[def.tipo] || ops.some(o => o.d && o.d.length > 70);
    const f = A.ui.filtros[s.key] = A.ui.filtros[s.key] || { q: '', todas: false };
    const bloqueadas = ops.filter(o => o.off && !sel.includes(o.id)).length;
    const area = h(longa ? 'div.op-cartoes' : 'div.op-chips');
    const desenhar = () => {
      const q = A.norm(f.q);
      const vis = ops.filter(o => (!q || A.norm(o.n + ' ' + (o.extra || '') + ' ' + (o.d || '')).includes(q)) && (f.todas || !o.off || sel.includes(o.id)));
      A.trocar(area, vis.length ? agrupar(vis, longa ? cartao : chip)
        : h('p.vazio', null, q ? 'Nada encontrado com esse filtro.' : 'Nenhuma opção disponível para você agora.'));
    };
    const controles = [];
    if (ops.length > 12 && longa) controles.push(h('label.busca', null, A.icone('busca'), h('input.campo', { type: 'search', placeholder: 'Filtrar por nome ou efeito', value: f.q,
      'data-fk': s.key + '|q', 'aria-label': 'Filtrar opções de ' + titulo, oninput: ev => { f.q = ev.target.value; desenhar(); } })));
    if (bloqueadas) controles.push(h('label.alternar', null, h('input', { type: 'checkbox', checked: f.todas, 'data-fk': s.key + '|todas',
      onchange: ev => { f.todas = ev.target.checked; desenhar(); } }), 'Mostrar indisponíveis (' + bloqueadas + ')'));
    if (controles.length) sec.append(h('div.filtro-linha', null, controles));
    sec.append(area);
    desenhar();

    if (ehTal && D.TAL[D.idTalento(v)]) sec.append(A.painelAtributoTalento(p, s, d, mudou));
    if (def.tipo === 'maestria' && sel.length) sec.append(h('ul.mini-lista', null, sel.map(id => {
      const w = D.ARMAS[id], m = w && D.MAESTRIAS[w.m];
      return w ? h('li', null, h('strong', null, w.n + ' · ' + m.n + ': '), m.d) : null;
    })));
    return sec;

    function agrupar(lista, fn) {
      const grupos = [];
      lista.forEach(o => { const g = o.grupo || ''; let gr = grupos.find(x => x.g === g); if (!gr) grupos.push(gr = { g, itens: [] }); gr.itens.push(o); });
      if (grupos.length <= 1) return lista.map(fn);
      return grupos.map(gr => h('div.op-grupo', null, h('h4.op-grupo-t', null, gr.g), h('div.op-grupo-itens', null, gr.itens.map(fn))));
    }
    function chip(o) {
      const on = sel.includes(o.id);
      const cheio = !on && multi && qtd > 1 && sel.length >= qtd;
      return h('button.op' + (on ? '.on' : '') + (o.off && !on ? '.bloq' : '') + (cheio ? '.cheio' : ''), {
        type: 'button', 'aria-pressed': on ? 'true' : 'false', 'aria-disabled': (o.off && !on) || cheio ? 'true' : null,
        'data-fk': s.key + '|' + o.id, title: o.d || '', onclick: () => alternar(o.id)
      },
      h('span.op-marca', null, on ? A.icone('check') : null),
      h('span.op-txt', null, h('span.op-n', null, o.n),
        o.atr ? h('span.op-sub', null, D.ATRN[o.atr].a) : null,
        o.off && !on ? h('span.op-sub.off', null, o.off) : null,
        def.tipo === 'pericOuEsp' && o.d ? h('span.op-sub', null, o.d) : null));
    }
    function cartao(o) {
      const on = sel.includes(o.id);
      return h('button.op-cartao' + (on ? '.on' : '') + (o.off && !on ? '.bloq' : ''), {
        type: 'button', 'aria-pressed': on ? 'true' : 'false', 'aria-disabled': o.off && !on ? 'true' : null,
        'data-fk': s.key + '|' + o.id, onclick: () => alternar(o.id)
      },
      h('span.op-cartao-topo', null, h('span.op-marca', null, on ? A.icone('check') : null), h('strong', null, o.n), o.extra ? A.chip(o.extra) : null),
      o.d ? h('span.op-desc', null, o.d) : null,
      o.tal && o.tal.atr ? h('span.op-sub', null, 'Aumenta ' + o.tal.atr.map(a => D.ATRN[a].a).join(' ou ') + ' em 1' + (o.tal.max === 30 ? ' (até 30)' : '')) : null,
      o.off && !on ? h('span.op-off', null, A.icone('alerta'), o.off) : null);
    }
  };

  /* +2/+1 do Aumento de Atributo, ou o +1 de um talento com atributo à escolha. */
  A.painelAtributoTalento = function (p, s, d, mudou) {
    const v = p.esc[s.key], t = D.TAL[v.id];
    const proprio = d.atrPorSrc[s.key] || {};
    const atual = a => d.atr[a] - (proprio[a] || 0);
    const max = t.max || 20;
    const opcao = (a, val) => h('option', { value: a, selected: val === a }, D.ATRN[a].n + ' (' + atual(a) + (atual(a) >= max ? ', no máximo' : '') + ')');
    if (t.asi) {
      const ks = Object.keys(v.asi || {});
      const a1 = ks[0] || '';
      const a2 = ks.length === 2 ? ks[1] : ks.length === 1 && v.asi[ks[0]] === 2 ? ks[0] : '';
      const gravar = (x, y) => { const asi = {}; if (x) asi[x] = 1; if (y) asi[y] = (asi[y] || 0) + 1; p.esc[s.key] = { id: 'asi', asi }; mudou(); };
      const sel = (val, fk, fn) => h('select.campo', { 'data-fk': s.key + fk, 'aria-label': '+1 em qual atributo', onchange: e => fn(e.target.value) },
        h('option', { value: '' }, '— atributo —'), D.ATR_ID.map(a => opcao(a, val)));
      return h('div.painel-atr', null,
        h('p.dica', null, 'Escolha o mesmo atributo duas vezes para +2, ou dois diferentes para +1 em cada (máximo 20).'),
        h('div.linha-campos', null, h('label.campo-rot', null, '+1 em', sel(a1, '|a1', x => gravar(x, a2))), h('label.campo-rot', null, '+1 em', sel(a2, '|a2', y => gravar(a1, y)))));
    }
    if (t.atr && t.atr.length > 1) return h('div.painel-atr', null, h('label.campo-rot', null, 'Atributo que sobe +1',
      h('select.campo', { 'data-fk': s.key + '|atr', onchange: e => { p.esc[s.key] = { id: t.id, atr: e.target.value || undefined }; mudou(); } },
        h('option', { value: '' }, '— escolha —'), t.atr.map(a => opcao(a, v.atr)))));
    if (t.atr && t.atr.length === 1) return h('p.dica', null, 'Este talento também aumenta ' + D.ATRN[t.atr[0]].n + ' em 1.');
    return null;
  };

  /* Magias que o personagem já tem por outras fontes (id → nome da fonte). `exceto` = chave da escolha ou id da classe. */
  A.magiasConhecidas = function (p, d, exceto) {
    const r = {};
    const por = (id, f) => { if (!r[id]) r[id] = f; };
    d.magiasExtra.forEach(g => { if (g.key === exceto || (g.cls === exceto && g.grimorio)) return; g.ids.forEach(id => por(id, g.fonte)); });
    d.conj.forEach(e => {
      if (e.cls === exceto) return;
      const m = (p.magias || {})[e.cls] || {};
      arr(m.truques).concat(arr(m.prep), arr(m.grim)).forEach(id => por(id, e.nome));
      e.sempre.forEach(x => por(x.id, e.nome));
    });
    return r;
  };

  /* Lista de magias de uma escolha (talentos, Arcana Mística, Descobertas Mágicas...). */
  A.listaEscolhaMagia = function (s, ops, sel, qtd, alternar, conhecidas) {
    conhecidas = conhecidas || {};
    const f = A.ui.filtros[s.key] = A.ui.filtros[s.key] || { q: '', nv: '' };
    const caixa = h('div.magia-lista');
    const niveis = [...new Set(ops.map(o => o.mag.nv))].sort((a, b) => a - b);
    const desenhar = () => {
      const q = A.norm(f.q);
      const l = ops.filter(o => (!f.nv || o.mag.nv === +f.nv) && (!q || A.norm(o.n + ' ' + o.mag.en + ' ' + o.mag.d).includes(q)));
      l.sort((a, b) => a.mag.nv - b.mag.nv || a.n.localeCompare(b.n, 'pt'));
      A.trocar(caixa, l.length ? l.slice(0, 120).map(o => A.linhaMagia(o.mag, { on: sel.includes(o.id), ctx: s.key, onToggle: alternar,
        nota: conhecidas[o.id] ? 'já tem: ' + conhecidas[o.id] : '',
        off: !sel.includes(o.id) && qtd > 1 && sel.length >= qtd ? 'Você já escolheu ' + qtd + '. Desmarque uma primeiro.' : '' })) : h('p.vazio', null, 'Nenhuma magia com esse filtro.'));
    };
    const r = h('div.escolha-magias', null,
      h('p.escolhidas', null, 'Escolhidas: ', sel.length ? sel.map(id => (D.MAG[id] || {}).n).filter(Boolean).join(', ') : h('span.muted', null, 'nenhuma ainda')),
      h('div.filtro-linha', null,
        h('label.busca', null, A.icone('busca'), h('input.campo', { type: 'search', placeholder: 'Buscar magia', value: f.q, 'data-fk': s.key + '|q', 'aria-label': 'Buscar magia', oninput: e => { f.q = e.target.value; desenhar(); } })),
        niveis.length > 1 ? h('select.campo.curto', { 'aria-label': 'Nível da magia', 'data-fk': s.key + '|nv', onchange: e => { f.nv = e.target.value; desenhar(); } },
          h('option', { value: '' }, 'Todos os níveis'), niveis.map(n => h('option', { value: n, selected: String(n) === String(f.nv) }, n === 0 ? 'Truques' : 'Nível ' + n))) : null),
      caixa);
    desenhar();
    return r;
  };

  /* ---------- magias ---------- */
  A.linhaMagia = function (m, o) {
    o = o || {};
    const on = !!o.on;
    const corpo = () => [
      h('dl.magia-meta', null,
        h('div', null, h('dt', null, 'Tempo'), h('dd', null, m.t)),
        h('div', null, h('dt', null, 'Alcance'), h('dd', null, m.alc)),
        h('div', null, h('dt', null, 'Componentes'), h('dd', null, m.comp)),
        h('div', null, h('dt', null, 'Duração'), h('dd', null, (m.conc ? 'Concentração, até ' : '') + m.dur))),
      h('p.magia-desc', null, m.d),
      h('p.magia-listas', null, 'Escola: ' + (D.ESCOLAS[m.esc] || {}).n + ' · Listas: ' + m.listas.map(l => (D.CLS[D.LISTAS[l]] || {}).n).join(', ') + ' · em inglês: ' + m.en)
    ];
    const resumo = h('span.magia-resumo', null,
      h('span.magia-n', null, m.n),
      h('span.magia-tags', null, A.escolaChip(m.esc), h('span.magia-nv', null, m.nv === 0 ? 'Truque' : 'Nv ' + m.nv),
        m.conc ? h('span.tag-c', { title: 'Concentração' }, 'C') : null, m.rit ? h('span.tag-r', { title: 'Ritual' }, 'R') : null,
        o.nota ? A.chip(o.nota, 'nota') : null));
    const det = A.det('mag:' + (o.ctx || '') + ':' + m.id, resumo, corpo, 'magia-det');
    if (!o.onToggle) return h('div.magia', null, det);
    return h('div.magia.selecionavel' + (on ? '.on' : '') + (o.off && !on ? '.bloq' : ''), null,
      h('button.magia-marca', { type: 'button', 'aria-pressed': on ? 'true' : 'false', 'aria-label': (on ? 'Desmarcar ' : 'Escolher ') + m.n,
        'aria-disabled': o.off && !on ? 'true' : null, title: o.off || '', 'data-fk': 'mt|' + (o.ctx || '') + '|' + m.id,
        onclick: () => { if (o.off && !on) { A.aviso(o.off); return; } o.onToggle(m.id); } }, on ? A.icone('check') : null),
      det);
  };

  /* Explicação das escolas de magia */
  A.explicaEscolas = () => A.det('escolas', h('span', null, A.icone('info'), ' O que são as escolas de magia?'), () =>
    h('div.escolas-grade', null, Object.keys(D.ESCOLAS).map(id => h('div.escola-item', null, A.escolaChip(id), h('span', null, D.ESCOLAS[id].d)))), 'escolas-det');

  /* Seletor das magias de uma classe (truques, grimório e preparadas). */
  A.seletorMagias = function (p, d, e, mudou) {
    const m = p.magias[e.cls] = p.magias[e.cls] || { truques: [], prep: [], grim: [] };
    m.truques = m.truques || []; m.prep = m.prep || []; m.grim = m.grim || [];
    const est = D.estadoMagias(p, e);
    /* abre na primeira aba que ainda falta completar */
    const idsAbas = [e.truques ? 't' : null, e.grimorio ? 'g' : null, 'p'].filter(Boolean);
    const falta = idsAbas.find(id => id === 't' ? est.truques < est.truquesMax : id === 'g' ? est.grim < est.grimMax : est.prep < est.prepMax);
    const st = A.ui.mag[e.cls] = A.ui.mag[e.cls] || { aba: falta || idsAbas[0], busca: '', escola: '', nivel: '' };
    const sempre = new Set(e.sempre.map(x => x.id));
    const savant = [].concat(...d.magiasExtra.filter(g => g.grimorio && g.cls === e.cls).map(g => g.ids));
    const conhecidas = A.magiasConhecidas(p, d, e.cls);
    const abas = [];
    if (e.truques) abas.push({ id: 't', n: 'Truques', a: est.truques, b: est.truquesMax });
    if (e.grimorio) abas.push({ id: 'g', n: 'Grimório', a: est.grim, b: est.grimMax });
    abas.push({ id: 'p', n: e.grimorio ? 'Preparadas (do grimório)' : 'Magias preparadas', a: est.prep, b: est.prepMax });
    if (!abas.some(x => x.id === st.aba)) st.aba = abas[0].id;
    const alvo = st.aba === 't' ? m.truques : st.aba === 'g' ? m.grim : m.prep;
    const max = st.aba === 't' ? e.truques : st.aba === 'g' ? e.grimMax : e.prep;
    const lista = h('div.magia-lista');

    const candidatos = () => {
      if (st.aba === 't') return D.magiasDaClasse(e, true);
      if (st.aba === 'g') return D.magiasDaClasse(e, false);
      if (e.grimorio) { const ids = new Set(m.grim.concat(savant)); return D.MAGIAS.filter(x => ids.has(x.id) && x.nv > 0 && x.nv <= e.maxNv); }
      return D.magiasDaClasse(e, false);
    };
    const alternar = id => {
      const i = alvo.indexOf(id);
      if (i >= 0) {
        alvo.splice(i, 1);
        if (st.aba === 'g') { const j = m.prep.indexOf(id); if (j >= 0) m.prep.splice(j, 1); }
      } else if (alvo.length < max) alvo.push(id);
      else { A.aviso('Limite atingido. Desmarque outra magia para trocar.'); return; }
      mudou();
    };
    const desenhar = () => {
      let l = candidatos();
      if (st.nivel && st.aba !== 't') l = l.filter(x => x.nv === +st.nivel);
      if (st.escola) l = l.filter(x => x.esc === st.escola);
      if (st.busca) { const q = A.norm(st.busca); l = l.filter(x => A.norm(x.n + ' ' + x.en + ' ' + x.d).includes(q)); }
      const linhas = l.map(x => {
        const on = alvo.includes(x.id);
        let off = '';
        if (sempre.has(x.id) && st.aba !== 'g') off = 'Esta já fica sempre preparada para você';
        else if (!on && alvo.length >= max) off = 'Limite atingido: desmarque outra primeiro';
        return A.linhaMagia(x, { on, off, ctx: e.cls + st.aba, onToggle: alternar,
          nota: savant.includes(x.id) ? 'grátis' : conhecidas[x.id] ? 'já tem: ' + conhecidas[x.id] : '' });
      });
      let vazio = 'Nenhuma magia com esses filtros.';
      if (st.aba === 'p' && e.grimorio && !m.grim.length && !savant.length) vazio = 'Primeiro escolha as magias do seu grimório na aba Grimório.';
      A.trocar(lista, linhas.length ? linhas : h('p.vazio', null, vazio));
    };

    const niveis = []; for (let i = 1; i <= e.maxNv; i++) niveis.push(i);
    const escolhidas = alvo.map(id => D.MAG[id]).filter(Boolean);
    const bloco = h('section.seletor-magias', null,
      h('div.seletor-topo', null,
        h('div', null, h('h3', null, 'Magias de ' + e.nome),
          h('p.escolha-origem', null, 'Atributo: ' + D.ATRN[e.atr].n + ' · CD ' + e.cd + ' · ataque ' + A.sinal(e.atq) +
            (e.maxNv ? ' · até magias de nível ' + e.maxNv : ''))),
        h('div.abas', { role: 'tablist', 'aria-label': 'Tipo de magia' }, abas.map(a => h('button.aba' + (st.aba === a.id ? '.on' : '') + (a.a === a.b ? '.ok' : ''), {
          type: 'button', role: 'tab', 'aria-selected': st.aba === a.id ? 'true' : 'false', 'data-fk': 'aba|' + e.cls + a.id,
          onclick: () => { st.aba = a.id; st.nivel = ''; mudou(); } }, a.n, h('span.aba-cont', null, a.a + '/' + a.b))))),
      h('p.dica', null, st.aba === 't' ? 'Truques são magias simples que você lança à vontade, sem gastar espaços de magia.' :
        st.aba === 'g' ? 'Seu grimório é o livro onde você anota as magias que conhece. Você prepara magias a partir dele.' :
          'Magias preparadas são as que você tem prontas para lançar, gastando espaços de magia. ' + (e.troca || '')),
      h('div.escolhidas-chips', null, h('span.rot', null, 'Escolhidas:'), escolhidas.length ? escolhidas.map(x =>
        h('button.chip.removivel', { type: 'button', 'aria-label': 'Remover ' + x.n, onclick: () => alternar(x.id) }, x.n, A.icone('x'))) : h('span.muted', null, 'nenhuma ainda')),
      h('div.filtro-linha', null,
        h('label.busca', null, A.icone('busca'), h('input.campo', { type: 'search', placeholder: 'Buscar por nome ou efeito', value: st.busca, 'data-fk': 'busca|' + e.cls,
          'aria-label': 'Buscar magia', oninput: ev => { st.busca = ev.target.value; desenhar(); } })),
        st.aba !== 't' && niveis.length > 1 ? h('select.campo.curto', { 'aria-label': 'Nível', 'data-fk': 'nv|' + e.cls, onchange: ev => { st.nivel = ev.target.value; desenhar(); } },
          h('option', { value: '' }, 'Todos os níveis'), niveis.map(n => h('option', { value: n, selected: String(st.nivel) === String(n) }, 'Nível ' + n))) : null),
      h('div.escolas-filtro', { role: 'group', 'aria-label': 'Filtrar por escola' },
        h('button.escola-btn' + (!st.escola ? '.on' : ''), { type: 'button', 'aria-pressed': !st.escola ? 'true' : 'false', onclick: () => { st.escola = ''; mudou(); } }, 'Todas'),
        Object.keys(D.ESCOLAS).map(id => h('button.escola-btn' + (st.escola === id ? '.on' : ''), { type: 'button', style: { '--esc': D.ESCOLAS[id].cor },
          'aria-pressed': st.escola === id ? 'true' : 'false', title: D.ESCOLAS[id].d, onclick: () => { st.escola = st.escola === id ? '' : id; mudou(); } }, D.ESCOLAS[id].n))),
      A.explicaEscolas(),
      lista,
      e.sempre.length ? h('div.sempre', null, h('h4', null, 'Sempre preparadas (não contam no limite)'),
        e.sempre.map(x => D.MAG[x.id] ? A.linhaMagia(D.MAG[x.id], { ctx: 'sempre' + e.cls, nota: x.nota || 'sempre' }) : null)) : null);
    desenhar();
    return bloco;
  };

  /* ---------- classes e subclasses ---------- */
  const ARMAS_TXT = { simples: 'Simples', marcial: 'Marciais', 'marcial-leve': 'Marciais com a propriedade Leve', 'marcial-ladino': 'Marciais com Acuidade ou Leve' };
  const TIPO_CONJ = { completo: 'conjurador completo (magias até o nível 9)', meio: 'meio conjurador (magias até o nível 5)', terco: 'um terço de conjurador', pacto: 'Magia de Pacto (poucos espaços, voltam no descanso curto)' };
  A.armasTxt = l => l.map(x => ARMAS_TXT[x] || x).join(', ') || 'Nenhuma';
  const fato = (t, v) => h('div.fato', null, h('dt', null, t), h('dd', null, v));
  A.tipoConjTxt = cj => 'Usa ' + D.ATRN[cj.atr].n + ' · ' + TIPO_CONJ[cj.tipo] + (cj.truques ? ' · tem truques' : '');

  A.tabelaProgressao = function (c, destaque) {
    const cols = c.tab ? c.tab.c : [];
    return h('div.tabela-rolagem', null, h('table.tabela', null,
      h('thead', null, h('tr', null, h('th', null, 'Nível'), h('th', null, 'BP'), h('th', null, 'Características'), cols.map(x => h('th', null, x)),
        c.conj ? h('th', null, c.conj.tipo === 'pacto' ? 'Magias prep.' : 'Prep.') : null)),
      h('tbody', null, Array.from({ length: 20 }, (_, i) => {
        const n = i + 1;
        const fs = (c.niv[n] || []).map(f => (f.subf ? 'Característica da subclasse' : f.n)).join(', ');
        const vals = c.tab ? c.tab.f(n) : [];
        return h('tr' + (destaque === n ? '.destaque' : ''), null, h('td', null, n), h('td', null, '+' + D.bp(n)), h('td', null, fs || '—'),
          vals.map(x => h('td', null, String(x))), c.conj ? h('td', null, String(c.conj.prep[n - 1] || '—')) : null);
      }))));
  };

  A.detalheClasse = function (c) {
    return h('div.detalhe', null,
      h('p.lead', null, c.d),
      h('dl.fatos', null,
        fato('Papel no grupo', c.papel), fato('Complexidade', c.cx), fato('Dado de Vida', 'd' + c.dv + ' por nível'),
        fato('Atributo principal', c.prim.map(a => D.ATRN[a].n).join(c.primOu ? ' ou ' : ' e ')),
        fato('Testes de resistência (TR)', 'Proficiente em ' + c.salv.map(a => D.ATRN[a].n).join(' e ') + ' (soma o bônus de proficiência nesses TR)'),
        fato('Perícias', 'Escolha ' + c.per.qtd + (c.per.de.length >= 18 ? ' quaisquer' : ': ' + c.per.de.map(id => D.PER[id].n).join(', '))),
        fato('Armas', A.armasTxt(c.armas)),
        fato('Armaduras', c.treino.length ? c.treino.map(t => D.TREINO_ARMADURA[t]).join(', ') : 'Nenhuma'),
        c.ferr || c.ferrFixas ? fato('Ferramentas', c.ferr ? c.ferr.rot || 'Escolha ' + c.ferr.qtd : arr(c.ferrFixas).map(f => D.FERR[f].n).join(', ')) : null,
        c.conj ? fato('Magia', A.tipoConjTxt(c.conj)) : fato('Magia', 'Não conjura (algumas subclasses ganham magias)')),
      h('h4', null, 'Nível 1'),
      h('ul.carac-lista', null, (c.niv[1] || []).filter(f => f.n).map(f => h('li', null, h('strong', null, f.n + '. '), f.d))),
      A.det('prog-' + c.id, 'Ver a progressão do nível 1 ao 20', () => A.tabelaProgressao(c)),
      h('h4', null, 'Subclasses (escolhidas no nível 3)'),
      h('div.subs-mini', null, c.subs.map(s => h('div.sub-mini', null, h('strong', null, s.n), h('span', null, s.d)))));
  };

  A.cartaoSubclasse = function (c, s, on, escolher) {
    const niveis = Object.keys(s.niv).map(Number).sort((a, b) => a - b);
    const [primeiro, ...resto] = niveis;
    const bloco = n => h('div.sub-nivel', null, h('span.nivel-tag', null, 'Nível ' + n),
      h('ul.carac-lista', null, s.niv[n].filter(f => f.n).map(f => h('li', null, h('strong', null, f.n + '. '), f.d))));
    const mag = s.magias ? Object.keys(s.magias).map(Number).sort((a, b) => a - b) : [];
    return h('article.sub-cartao' + (on ? '.on' : ''), null,
      h('div.sub-topo', null, A.emblema(c.id), h('div', null, h('h4', null, s.n), h('p.en', null, s.en)), on ? A.chip('Escolhida', 'ok') : null),
      h('p', null, s.d),
      primeiro ? bloco(primeiro) : null,
      resto.length ? A.det('sub-' + c.id + '-' + s.id, 'Ver os níveis ' + resto.join(', '), () => resto.map(bloco)) : null,
      mag.length ? A.det('subm-' + c.id + '-' + s.id, 'Magias sempre preparadas', () => h('ul.mini-lista', null, mag.map(n =>
        h('li', null, h('strong', null, 'Nível de classe ' + n + ': '), s.magias[n].map(id => (D.MAG[id] || {}).n || id).join(', '))))) : null,
      s.magiasOp ? h('p.dica', null, 'As magias deste círculo dependem do terreno que você escolher.') : null,
      escolher ? h('button.btn' + (on ? '.sec' : '.prim'), { type: 'button', 'aria-pressed': on ? 'true' : 'false', 'data-fk': 'sub|' + c.id + s.id, onclick: escolher },
        on ? A.icone('check') : null, on ? 'Subclasse escolhida' : 'Escolher ' + s.n) : null);
  };

  /* Lista de características (nome, origem, descrição e o que foi escolhido nelas). */
  A.listaCarac = function (itens) {
    return h('ul.carac-lista.grande', null, itens.map(it => h('li', null,
      h('div.carac-topo', null, h('strong', null, it.n), it.fonte ? h('span.carac-fonte', null, it.fonte) : null),
      it.d ? h('p', null, it.d) : null,
      it.esc ? h('p.carac-esc', null, A.icone('check'), it.esc) : null)));
  };
})(window.APP, window.DND);
