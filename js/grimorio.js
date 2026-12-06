/* Forja de Heróis — grimório em livreto para imprimir.
   Cada folha A4 deitada leva quatro páginas A5 (duas na frente, duas no verso); dobradas juntas ao meio, viram um livrinho
   com capa ("Grimório de <nome>"), uma página de conjuração, as magias por nível, anotações e um índice.
   D.grimorio (puro: escolha das magias e ordem de impressão) roda no Node: testes/grimorio.test.js.
   A.telaGrimorio desenha a tela #grimorio-<id>: monta as páginas medindo o texto, mostra a prévia, imprime e baixa. */
window.DND = window.DND || {};
(function (D) {
  'use strict';
  const arr = D.arr;
  const G = D.grimorio = {};

  /* Quem tem magia: classe conjuradora, ou magias de espécie, talento ou subclasse. */
  G.temMagia = d => !!(d.conj.length || d.magiasExtra.some(g => g.ids.length));

  /* Quais magias entram no livro:
     prep  = truques, preparadas e as sempre preparadas (o que a pessoa usa hoje)
     grim  = truques e o grimório inteiro do Mago, com bolinha para marcar as preparadas
     lista = truques e todas as magias que a classe pode preparar (até o maior nível de espaço); o Mago usa o grimório */
  G.modos = function (d) {
    const r = ['prep'];
    if (d.conj.some(e => e.grimorio)) r.push('grim');
    if (d.conj.some(e => !e.grimorio)) r.push('lista');
    return r;
  };
  G.modoPadrao = d => (d.conj.some(e => e.grimorio) ? 'grim' : 'prep');

  const notaExtra = (g, m) => g.nota || (g.livre && m.nv > 0 ? 'grátis 1×/descanso longo' : g.ritual ? 'ritual' : '');

  /* Magias agrupadas por nível: [{ nv, titulo, itens: [{ id, m, prep, sempre, notas }] }], em ordem alfabética. */
  G.magias = function (p, d, modo) {
    modo = modo || G.modoPadrao(d);
    const multi = d.conj.length > 1;
    const mapa = new Map();
    const add = (id, o) => {
      const m = D.MAG[id];
      if (!m) return;
      let it = mapa.get(id);
      if (!it) mapa.set(id, it = { id, m, prep: false, sempre: false, notas: [] });
      if (o.prep && m.nv > 0) it.prep = true;
      if (o.sempre && m.nv > 0) it.sempre = true;
      (o.notas || []).forEach(n => { if (n && !it.notas.includes(n)) it.notas.push(n); });
    };
    d.conj.forEach(e => {
      const sel = (p.magias || {})[e.cls] || {};
      const tag = multi ? e.nome : '';
      arr(sel.truques).forEach(id => add(id, { notas: [tag] }));
      arr(sel.prep).forEach(id => add(id, { prep: true, notas: [tag] }));
      e.sempre.forEach(x => add(x.id, { prep: true, sempre: true, notas: [tag, 'sempre preparada' + (x.nota ? ' (' + x.nota + ')' : '')] }));
      if (modo !== 'prep' && e.grimorio) arr(sel.grim).forEach(id => add(id, { notas: [tag] }));
      if (modo === 'lista' && !e.grimorio) D.magiasDaClasse(e, false).forEach(m => add(m.id, { notas: [tag] }));
    });
    d.magiasExtra.forEach(g => g.ids.forEach(id => {
      const m = D.MAG[id];
      if (!m) return;
      if (g.grimorio) { if (modo !== 'prep') add(id, { notas: [g.fonte, 'no grimório'] }); return; }
      add(id, { prep: true, sempre: true, notas: [g.fonte, notaExtra(g, m)] });   /* de espécie, talento ou invocação: não precisa preparar */
    }));
    const grupos = [];
    for (let nv = 0; nv <= 9; nv++) {
      const itens = [...mapa.values()].filter(x => x.m.nv === nv).sort((a, b) => a.m.n.localeCompare(b.m.n, 'pt'));
      if (itens.length) grupos.push({ nv, titulo: nv ? 'Nível ' + nv : 'Truques', itens });
    }
    return grupos;
  };

  /* Páginas em branco (anotações) para o total fechar em múltiplo de 4:
     capa + conjuração + páginas de magia + índice + contracapa. */
  G.paginasEmBranco = (magias, indice) => (4 - ((3 + magias + indice) % 4)) % 4;

  /* Ordem de impressão de um livreto de n páginas (n múltiplo de 4), contando as páginas a partir de 1.
     Folha s (a 1ª fica por fora): frente = [n − 2s, 2s + 1], verso = [2s + 2, n − 2s − 1] (esquerda, direita).
     Impressão frente e verso virando na borda curta. */
  G.impor = function (n) {
    if (!(n > 0) || n % 4) throw new Error('o livreto precisa de um múltiplo de 4 páginas');
    const folhas = [];
    for (let s = 0; s < n / 4; s++) folhas.push({ frente: [n - 2 * s, 2 * s + 1], verso: [2 * s + 2, n - 2 * s - 1] });
    return folhas;
  };

  /* Lados na ordem em que vão para a impressora.
     tudo = frente e verso de cada folha; frentes / versos = um lado só (impressão manual), versos podem ir na ordem inversa. */
  G.lados = function (n, modo, inverter) {
    const f = G.impor(n);
    if (modo === 'frentes') return f.map((x, i) => ({ folha: i + 1, lado: 'frente', pags: x.frente }));
    if (modo === 'versos') {
      const v = f.map((x, i) => ({ folha: i + 1, lado: 'verso', pags: x.verso }));
      return inverter ? v.reverse() : v;
    }
    return f.flatMap((x, i) => [{ folha: i + 1, lado: 'frente', pags: x.frente }, { folha: i + 1, lado: 'verso', pags: x.verso }]);
  };

  /* Pares de páginas como aparecem no livro aberto: a capa sozinha, depois 2-3, 4-5... e a contracapa sozinha. */
  G.abertas = function (n) {
    const r = [[1]];
    for (let i = 2; i < n; i += 2) r.push([i, i + 1]);
    r.push([n]);
    return r;
  };
})(window.DND);

window.APP = window.APP || {};
(function (A, D) {
  'use strict';
  if (!A.h) return;   /* no Node (testes) só a parte de cima roda */
  const h = A.h, G = D.grimorio, sinal = v => D.sinal(v);
  const PX_MM = 96 / 25.4;
  const NOMES_MODO = {
    prep: ['Preparadas e truques', 'As magias que você usa hoje, com as sempre preparadas.'],
    grim: ['Grimório inteiro', 'Todas as magias do grimório do Mago, com uma bolinha para marcar a lápis as preparadas do dia.'],
    lista: ['Todas que posso preparar', 'Todas as magias da lista da sua classe que você já pode preparar, com bolinha para marcar a lápis as preparadas.']
  };
  const NOMES_IMP = {
    tudo: ['Frente e verso', 'A impressora vira o papel sozinha.', 'Imprimir livreto'],
    frentes: ['Só as frentes', 'Primeiro passo da impressão manual.', 'Imprimir as frentes'],
    versos: ['Só os versos', 'Segundo passo: com as folhas já impressas de volta na bandeja.', 'Imprimir os versos']
  };

  /* Fontes do livro: espera carregarem (no máximo 3 s) para medir o texto do jeito que vai sair. */
  let fontesProntas = null;
  const esperarFontes = () => fontesProntas || (fontesProntas = (() => {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    const faces = ['400 12px "Alegreya Sans"', 'italic 400 12px "Alegreya Sans"', '700 12px "Alegreya Sans"', '600 12px Cinzel', '700 12px Cinzel'];
    return Promise.race([Promise.all(faces.map(f => document.fonts.load(f).catch(() => null))), new Promise(r => setTimeout(r, 3000))])
      .then(() => document.fonts.ready).catch(() => null);
  })());

  /* ---------- montagem das páginas (DOM medido) ---------- */
  function montarLivro(p, d, modo, grande) {
    const nome = String(p.nome || '').trim() || 'Sem nome';
    const grupos = G.magias(p, d, modo);
    const marcar = modo !== 'prep';
    const esp = D.ESP[p.especie];
    const medidor = h('div.gl-raiz.grim-medidor' + (grande ? '.gl-grande' : ''), { 'aria-hidden': 'true' });
    document.body.append(medidor);
    const circulos = (q, rot) => h('span.gl-circs', { 'aria-label': rot || (q + ' espaços') }, Array.from({ length: q }, () => h('span.gl-circ')));
    const pagina = (tipo, comCabeca) => {
      const corpo = h('div.gl-corpo'), pe = h('div.gl-pe');
      const cab = comCabeca ? h('div.gl-cabeca', null, h('span.gl-cab-nome', null, 'Grimório de ' + nome), h('span.gl-cab-sec', null, '·')) : null;
      const el = h('div.gl-pag.gl-p-' + tipo, null, cab, corpo, pe);
      medidor.append(el);
      return { el, corpo, pe, cab, tipo, secoes: [], niveis: [] };
    };
    const cabe = pg => pg.corpo.scrollHeight <= pg.corpo.clientHeight + 0.5;

    try {
      /* capa */
      const capa = pagina('capa');
      const tam = nome.length <= 10 ? 30 : nome.length <= 16 ? 25 : nome.length <= 26 ? 20 : 16;
      capa.corpo.append(h('div.gl-moldura', null, h('div.gl-moldura2', null,
        ['tl', 'tr', 'bl', 'br'].map(c => h('span.gl-canto.' + c)),
        h('p.gl-capa-de', null, 'Grimório de'),
        h('h1.gl-capa-nome', { style: { fontSize: tam + 'pt' } }, nome),
        h('div.gl-orn', null, h('span')),
        h('div.gl-capa-emb', null, A.emblema(d.primeira ? d.primeira.id : 'mago')),
        h('p.gl-capa-sub', null, d.classes.map(x => x.c.n + ' ' + x.n).join(' / ') || 'Aventureiro'),
        h('p.gl-capa-sub2', null, [d.classes.map(x => x.s && x.s.n).filter(Boolean).join(' · '), esp && esp.n].filter(Boolean).join(' · ')),
        h('p.gl-capa-pe', null, 'Forja de Heróis'))));

      /* página 2: conjuração */
      const conj = pagina('conj');
      const num = (v, rot) => h('div.gl-num', null, h('b', null, String(v)), h('span', null, rot));
      const extras = d.magiasExtra.filter(g => g.ids.length && g.atr && !g.grimorio);   /* as do grimório usam os números do Mago */
      const vistos = new Set();
      const legendaEscolas = h('div.gl-escolas', null, Object.keys(D.ESCOLAS).map(id => h('span.gl-esc', { style: { '--esc': D.ESCOLAS[id].cor } }, D.ESCOLAS[id].n)));
      conj.corpo.append(
        h('h2.gl-titulo', null, 'Conjuração'),
        ...d.conj.map(e => h('section.gl-conj', null,
          h('h3', null, e.nome + ' ' + e.n),
          h('div.gl-nums', null, num(D.ATRN[e.atr].n + ' ' + sinal(e.mod), 'Atributo'), num(e.cd, 'CD das magias'), num(sinal(e.atq), 'Ataque mágico')),
          h('p.gl-pq', null, 'CD = 8 + ' + D.ATRN[e.atr].n + ' + proficiência (+' + d.bp + '). Ataque = ' + D.ATRN[e.atr].n + ' + proficiência.'),
          e.foco ? h('p.gl-pq', null, 'Foco de conjuração: ' + e.foco + '.') : null,
          e.troca ? h('p.gl-pq', null, e.troca) : null)),
        ...extras.filter(g => { const k = g.fonte + g.atr; if (vistos.has(k)) return false; vistos.add(k); return true; })
          .map(g => h('p.gl-pq.gl-extra', null, h('b', null, g.fonte + ': '), D.ATRN[g.atr].n + ' · CD ' + g.cd + ' · ataque ' + sinal(g.atq))),
        d.slots.length || d.pacto ? h('h3.gl-sub', null, 'Espaços de magia') : null,
        d.slots.length || d.pacto ? h('table.gl-espacos-tab', null, h('tbody', null,
          d.slots.map((q, i) => h('tr', null, h('th', null, 'Nível ' + (i + 1)), h('td', null, circulos(q)))),
          d.pacto ? h('tr', null, h('th', null, 'Pacto · nível ' + d.pacto.nv), h('td', null, circulos(d.pacto.qtd))) : null)) : null,
        d.slots.length || d.pacto ? h('p.gl-pq', null, 'Marque a lápis os espaços gastos. O descanso longo devolve todos' + (d.pacto ? '; os de Pacto voltam também no descanso curto.' : '.')) : null,
        h('h3.gl-sub', null, 'Como ler'),
        h('ul.gl-legenda', null,
          h('li', null, h('span.gl-tag', null, 'C'), ' Concentração · ', h('span.gl-tag', null, 'R'), ' Ritual'),
          h('li', null, 'Componentes: V verbal, S somático, M material'),
          grupos.length ? h('li', null, h('span.gl-aba-mini', null, '1'), ' aba na borda: o nível das magias da página (T = truques)') : null,
          marcar ? h('li', null, h('span.gl-marca'), ' pinte a lápis as preparadas · ', h('span.gl-marca.sempre'), ' não precisa preparar') : null),
        legendaEscolas);
      if (!cabe(conj)) legendaEscolas.remove();

      /* páginas de magia */
      const pagsMagia = [];
      let atual = null;
      const nova = () => { atual = pagina('magias', true); pagsMagia.push(atual); };
      const tituloNivel = (gr, cont) => {
        const q = gr.nv ? d.slots[gr.nv - 1] || 0 : 0, pac = d.pacto && d.pacto.nv === gr.nv ? d.pacto.qtd : 0;
        return h('header.gl-nivel' + (cont ? '.cont' : ''), null, h('h2', null, gr.titulo + (cont ? ' (continuação)' : '')),
          cont ? null : h('span.gl-espacos', null, gr.nv === 0 ? 'à vontade, sem gastar espaço'
            : q || pac ? [q ? ['Espaços ', circulos(q)] : null, pac ? [q ? '  Pacto ' : 'Pacto ', circulos(pac)] : null]
            : d.pacto && d.pacto.nv > gr.nv ? 'com espaço de Pacto (nível ' + d.pacto.nv + ')' : ''));
      };
      const blocoMagia = it => {
        const m = it.m, e = D.ESCOLAS[m.esc] || {};
        return h('article.gl-magia', null,
          h('div.gl-m-topo', null,
            marcar && m.nv > 0 ? (it.sempre ? h('span.gl-marca.sempre', { title: 'Não precisa preparar' }) : h('span.gl-marca', { title: 'Pinte a lápis quando estiver preparada' })) : null,
            h('h3.gl-m-nome', null, m.n),
            h('span.gl-m-tags', null, h('span.gl-esc', { style: { '--esc': e.cor || '#888' } }, e.n || m.esc),
              m.conc ? h('span.gl-tag', { title: 'Concentração' }, 'C') : null, m.rit ? h('span.gl-tag', { title: 'Ritual' }, 'R') : null)),
          h('p.gl-m-meta', null, h('b', null, 'Tempo '), m.t, ' · ', h('b', null, 'Alcance '), m.alc, ' · ', h('b', null, 'Comp. '), m.comp,
            ' · ', h('b', null, 'Duração '), (m.conc ? 'Concentração, até ' : '') + m.dur),
          h('p.gl-m-desc', null, m.d),
          it.notas.length ? h('p.gl-m-nota', null, it.notas.join(' · ')) : null);
      };
      const ondeEsta = new Map();
      if (grupos.length) nova();
      grupos.forEach(gr => gr.itens.forEach((it, i) => {
        const blocos = (i === 0 ? [tituloNivel(gr)] : []).concat(blocoMagia(it));
        atual.corpo.append(...blocos);
        if (!cabe(atual) && atual.corpo.childElementCount > blocos.length) {
          blocos.forEach(b => b.remove());
          nova();
          if (i > 0) blocos.unshift(tituloNivel(gr, true));
          atual.corpo.append(...blocos);
        }
        if (!atual.secoes.includes(gr.titulo)) { atual.secoes.push(gr.titulo); atual.niveis.push(gr.nv); }
        ondeEsta.set(it.id, pagsMagia.length);
      }));
      if (!grupos.length) { nova(); atual.corpo.append(h('p.gl-pq', null, 'Nenhuma magia escolhida ainda. Escolha as magias na ficha e monte o livro de novo.')); }
      /* cabeçalho com os níveis da página e as abas na borda de fora (uma altura por nível, como num dicionário) */
      pagsMagia.forEach(pg => {
        pg.cab.lastChild.textContent = pg.secoes.join(' · ') || 'Magias';
        if (pg.niveis.length) pg.el.append(h('div.gl-abas', { 'aria-hidden': 'true' },
          pg.niveis.map(nv => h('span.gl-aba', { style: { '--nv': String(nv) } }, nv ? String(nv) : 'T'))));
      });

      /* índice (as páginas de magia começam na 3) */
      const entradas = grupos.flatMap(gr => gr.itens).map(it => ({ n: it.m.n, nv: it.m.nv, pag: 2 + ondeEsta.get(it.id) }))
        .sort((a, b) => a.n.localeCompare(b.n, 'pt'));
      const pagsIndice = [];
      let lista = null;
      const novoIndice = () => {
        const pg = pagina('indice');
        pg.corpo.append(h('h2.gl-titulo', null, pagsIndice.length ? 'Índice (continuação)' : 'Índice'));
        lista = h('ol.gl-indice');
        pg.corpo.append(lista);
        pagsIndice.push(pg);
        return pg;
      };
      let pgI = novoIndice();
      entradas.forEach(x => {
        const li = h('li', null, h('span.gl-i-n', null, x.n), h('span.gl-i-nv', null, x.nv ? 'nv ' + x.nv : 'truque'), h('span.gl-pontos'), h('span.gl-i-p', null, String(x.pag)));
        lista.append(li);
        if (!cabe(pgI) && lista.childElementCount > 1) { li.remove(); pgI = novoIndice(); lista.append(li); }
      });

      /* anotações para fechar o múltiplo de 4, e a contracapa */
      const brancas = Array.from({ length: G.paginasEmBranco(pagsMagia.length, pagsIndice.length) }, () => {
        const pg = pagina('notas');
        pg.corpo.append(h('h2.gl-titulo', null, 'Anotações'), h('div.gl-linhas', null, Array.from({ length: 40 }, () => h('div'))));
        return pg;
      });
      const contra = pagina('contra');
      contra.corpo.append(h('div.gl-contra-dentro', null,
        h('div.gl-contra-emb', null, A.emblema(d.primeira ? d.primeira.id : 'mago')),
        h('p.gl-contra-nome', null, 'Grimório de ' + nome),
        h('p.gl-capa-pe', null, 'Forja de Heróis')));

      const todas = [capa, conj, ...pagsMagia, ...brancas, ...pagsIndice, contra];
      todas.forEach((pg, i) => {
        const n = i + 1;
        pg.el.classList.add(n % 2 ? 'gl-impar' : 'gl-par');
        pg.el.dataset.pagina = String(n);
        if (pg.tipo !== 'capa' && pg.tipo !== 'contra') pg.pe.textContent = String(n);
        pg.el.remove();
      });
      const nMagias = grupos.reduce((s, g) => s + g.itens.length, 0);
      return { paginas: todas.map(pg => pg.el), total: todas.length, nMagias, nome, grande };
    } finally {
      medidor.remove();
    }
  }

  /* Folhas A4 prontas para a impressora (ou para a prévia "como sai da impressora"). */
  function folhasDe(livro, modo, inverter, comRotulo) {
    return G.lados(livro.total, modo, inverter).map(l => {
      const folha = h('div.gl-folha', null, l.pags.map(n => livro.paginas[n - 1].cloneNode(true)));
      if (!comRotulo) return folha;
      return h('figure.grim-folha-fig', null, h('figcaption', null, 'Folha ' + l.folha + ' · ' + l.lado + ' (páginas ' + l.pags.join(' e ') + ')'), folha);
    });
  }

  /* @page só durante a impressão do livreto (A4 deitado, sem margem); por CSSOM, que vale mesmo com CSP rígida. */
  function ligarPaginaA4() {
    const css = '@page { size: A4 landscape; margin: 0; }';
    try {
      const s = new CSSStyleSheet();
      s.replaceSync(css);
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, s];
      return () => { document.adoptedStyleSheets = document.adoptedStyleSheets.filter(x => x !== s); };
    } catch (e) {
      const st = document.createElement('style');
      st.textContent = css;
      document.head.append(st);
      return () => st.remove();
    }
  }

  let limparImpressao = null;
  function imprimir(livro, modo, inverter) {
    if (limparImpressao) limparImpressao();
    const caixa = h('div.gl-raiz' + (livro.grande ? '.gl-grande' : ''), { id: 'gl-impressao' }, folhasDe(livro, modo, inverter, false));
    document.body.append(caixa);
    const desligar = ligarPaginaA4();
    document.body.classList.add('grim-imprimindo');
    let abriu = false;
    const antes = () => { abriu = true; };
    const limpar = () => {
      caixa.remove(); desligar(); document.body.classList.remove('grim-imprimindo');
      window.removeEventListener('beforeprint', antes); window.removeEventListener('afterprint', limpar); window.removeEventListener('hashchange', limpar);
      limparImpressao = null;
    };
    limparImpressao = limpar;
    window.addEventListener('beforeprint', antes);
    window.addEventListener('afterprint', limpar);
    window.addEventListener('hashchange', limpar);
    try { window.print(); } catch (e) { /* sem impressão aqui: o aviso abaixo explica */ }
    setTimeout(() => {
      if (abriu) return;
      A.aviso(A.podeBaixar() ? 'A janela de impressão não abriu aqui. Use "Baixar para imprimir" e abra o arquivo no navegador.'
        : 'A janela de impressão não abriu aqui. Abra o app no navegador (fora do Claude) para imprimir.', 'erro');
    }, 1500);
  }

  /* Arquivo HTML sozinho, para abrir no navegador e imprimir (dentro do Claude a impressão pode não abrir). */
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  function cssDoLivro() {
    const regras = [];
    [...document.styleSheets].forEach(s => {
      let rs;
      try { rs = s.cssRules; } catch (e) { return; }   /* folhas de outro site (as fontes) não deixam ler */
      [...(rs || [])].forEach(r => { if (r.cssText.includes('.gl-')) regras.push(r.cssText); });
    });
    return regras.join('\n');
  }
  function arquivoHtml(livro) {
    const lados = G.lados(livro.total, 'tudo');
    const folhas = lados.map(l => '<section class="arq-folha" data-lado="' + l.lado + '" data-folha="' + l.folha + '">' +
      '<p class="arq-rot">Folha ' + l.folha + ' · ' + l.lado + ' (páginas ' + l.pags.join(' e ') + ')</p>' +
      '<div class="gl-folha">' + l.pags.map(n => livro.paginas[n - 1].outerHTML).join('') + '</div></section>').join('\n');
    const nFolhas = livro.total / 4;
    return '<!DOCTYPE html>\n<html lang="pt-BR">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>Grimório de ' + esc(livro.nome) + ' — para imprimir</title>\n' +
      '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Alegreya+Sans:ital,wght@0,400;0,500;0,700;1,400&amp;family=Cinzel:wght@600;700&amp;display=swap">\n' +
      '<style>\n@page { size: A4 landscape; margin: 0; }\n' + cssDoLivro() + '\n' + CSS_ARQUIVO + '\n</style>\n</head>\n' +
      '<body class="gl-raiz' + (livro.grande ? ' gl-grande' : '') + '">\n' +
      '<header class="arq-barra">\n<h1>Grimório de ' + esc(livro.nome) + '</h1>\n' +
      '<p>' + livro.total + ' páginas em ' + nFolhas + (nFolhas === 1 ? ' folha' : ' folhas') + ' A4. Na janela de impressão: papel A4, orientação <b>paisagem</b>, escala <b>100%</b> (ou "tamanho real") e margens <b>nenhuma</b>.</p>\n' +
      '<div class="arq-botoes">\n<button type="button" data-imprimir="tudo">Imprimir frente e verso</button>\n' +
      '<button type="button" data-imprimir="frentes">Só as frentes</button>\n<button type="button" data-imprimir="versos">Só os versos</button>\n' +
      '<label><input type="checkbox" id="arq-inverter"> versos na ordem inversa</label>\n</div>\n' +
      '<ol>\n<li><b>Frente e verso automático:</b> escolha virar na <b>borda curta</b>.</li>\n' +
      '<li><b>Sem frente e verso:</b> imprima "Só as frentes", coloque as folhas de volta na bandeja para imprimir no outro lado e clique em "Só os versos". ' +
      'Teste antes com a primeira folha: cada impressora puxa o papel de um jeito. Se os versos saírem na ordem errada, marque "versos na ordem inversa".</li>\n' +
      '<li>Empilhe as folhas na ordem (a folha 1 por fora), dobre todas juntas ao meio e, se quiser, grampeie na dobra.</li>\n</ol>\n</header>\n' +
      '<main class="arq-folhas">\n' + folhas + '\n</main>\n<script>\n' + JS_ARQUIVO + '\n</' + 'script>\n</body>\n</html>\n';
  }
  const CSS_ARQUIVO = [
    'html { background: #e9e3da; }',
    'body { margin: 0; font-family: "Alegreya Sans", "Segoe UI", Arial, sans-serif; }',
    '.arq-barra { max-width: 860px; margin: 0 auto; padding: 18px 20px 6px; color: #231a1c; font-size: 16px; line-height: 1.5; }',
    '.arq-barra h1 { font: 700 26px/1.2 Cinzel, Georgia, serif; color: #8e1b2e; margin: 0 0 6px; }',
    '.arq-barra ol { padding-left: 20px; }',
    '.arq-botoes { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; margin: 10px 0; }',
    '.arq-botoes button { font: 600 16px "Alegreya Sans", sans-serif; padding: 10px 16px; border-radius: 10px; border: 1.5px solid #8e1b2e; background: #fff; color: #8e1b2e; cursor: pointer; }',
    '.arq-botoes button:first-child { background: #8e1b2e; color: #fff; }',
    '.arq-folhas { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 10px 10px 40px; }',
    '.arq-rot { margin: 10px 0 2px; font-size: 14px; color: #5e5052; }',
    '.arq-folha .gl-folha { box-shadow: 0 2px 14px rgb(0 0 0 / .2); zoom: var(--arq-zoom, 1); }',
    '@media print {',
    '  html, body { background: #fff; }',
    '  .arq-barra, .arq-rot { display: none !important; }',
    '  .arq-folhas { display: block; padding: 0; }',
    '  .arq-folha .gl-folha { box-shadow: none; zoom: 1; }',
    '  .arq-folha { break-after: page; page-break-after: always; }',
    '  .arq-folha.arq-ultima { break-after: auto; page-break-after: auto; }',
    '  body[data-modo="frentes"] .arq-folha[data-lado="verso"], body[data-modo="versos"] .arq-folha[data-lado="frente"] { display: none; }',
    '}'
  ].join('\n');
  const JS_ARQUIVO = `(function () {
  'use strict';
  var b = document.body, cont = document.querySelector('.arq-folhas');
  var todas = Array.prototype.slice.call(cont.querySelectorAll('.arq-folha'));
  /* a prévia cabe na tela */
  function caberNaTela() {
    var larg = Math.min(window.innerWidth - 24, 1200);
    b.style.setProperty('--arq-zoom', String(Math.min(1, larg / 1123)));
  }
  /* se as fontes não carregarem (sem internet), a letra diminui um pouco até nada passar do fim da página */
  function caberNaPagina() {
    var corpos = Array.prototype.slice.call(document.querySelectorAll('.gl-corpo'));
    var z = 1;
    var estoura = function () { return corpos.some(function (c) { return c.scrollHeight > c.clientHeight + 1; }); };
    b.style.removeProperty('--gl-ajuste');
    while (estoura() && z > 0.8) { z -= 0.03; b.style.setProperty('--gl-ajuste', String(z)); }
  }
  function arrumar(modo) {
    var inverter = document.getElementById('arq-inverter').checked;
    var frentes = todas.filter(function (s) { return s.dataset.lado === 'frente'; });
    var versos = todas.filter(function (s) { return s.dataset.lado === 'verso'; });
    var ordem = modo === 'versos' && inverter ? versos.slice().reverse() : modo === 'frentes' ? frentes : modo === 'versos' ? versos : todas;
    ordem.forEach(function (s) { cont.appendChild(s); });
    if (modo !== 'tudo') (modo === 'frentes' ? versos : frentes).forEach(function (s) { cont.appendChild(s); });
    todas.forEach(function (s) { s.classList.remove('arq-ultima'); });
    ordem[ordem.length - 1].classList.add('arq-ultima');
    b.dataset.modo = modo;
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-imprimir]'), function (bt) {
    bt.addEventListener('click', function () {
      arrumar(bt.getAttribute('data-imprimir'));
      (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () { caberNaPagina(); window.print(); });
    });
  });
  window.addEventListener('resize', caberNaTela);
  caberNaTela();
  arrumar('tudo');
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(caberNaPagina);
})();`;

  /* ---------- a tela ---------- */
  A.telaGrimorio = function (raiz, id) {
    const p = A.armazem.obter(id);
    if (!p) { A.naoEncontrada(raiz); return; }
    const d = D.derivar(p);
    if (!A.ui.grim || A.ui.grim.id !== id) A.ui.grim = { id, modo: G.modoPadrao(d), grande: false, vista: 'livro', imp: 'tudo', inverter: false };
    const ui = A.ui.grim;
    const modos = G.modos(d);
    if (!modos.includes(ui.modo)) ui.modo = modos[0];
    const redesenhar = () => A.telaGrimorio(raiz, id);
    const voltar = h('a.btn.sec', { href: '#ficha-' + id }, A.icone('voltar'), 'Voltar à ficha');

    if (!G.temMagia(d)) {
      A.trocar(raiz, h('article.grimorio', null, h('header.papel-topo', null, h('h1', null, 'Grimório'), h('div.ficha-acoes', null, voltar)),
        h('p.vazio', null, (p.nome || 'Este personagem') + ' não tem magias: nem de classe, nem de espécie ou talento.')));
      return;
    }

    const resumo = h('p.grim-resumo', { 'aria-live': 'polite' }, 'Montando o livreto…');
    const previa = h('div.grim-previa', { 'aria-label': 'Prévia do livreto' });
    const btnImp = h('button.btn.prim', { type: 'button', disabled: true, onclick: () => ui.livro && imprimir(ui.livro, ui.imp, ui.inverter) }, A.icone('pergaminho'), NOMES_IMP[ui.imp][2]);
    const btnBaixar = A.podeBaixar() ? h('button.btn.sec', { type: 'button', disabled: true, onclick: () => {
      if (!ui.livro) return;
      A.baixar('grimorio-' + (D.slug(ui.livro.nome) || 'personagem') + '.html', arquivoHtml(ui.livro), {
        tipo: 'text/html;charset=utf-8',
        falha: code => A.aviso((code === 'extension_not_enabled' ? 'Aqui não dá para baixar arquivos HTML. ' : 'Não deu para baixar o arquivo aqui. ') +
          'Tente "' + NOMES_IMP[ui.imp][2] + '" ou abra o app no navegador de um computador.', 'erro')
      });
    } }, A.icone('baixar'), 'Baixar para imprimir') : null;

    const radios = (nome, ops, atual, aoMudar) => h('div.grim-ops', { role: 'radiogroup', 'aria-label': nome }, ops.map(([v, t, s]) => h('label.grim-op' + (v === atual ? '.on' : ''), null,
      h('input', { type: 'radio', name: 'gl-' + nome, value: v, checked: v === atual, 'data-fk': 'gl-' + nome + '-' + v, onchange: () => aoMudar(v) }),
      h('span', null, h('strong', null, t), s ? h('span.grim-op-sub', null, s) : null))));
    /* "Todas que posso preparar" diz de quais listas: "da lista de Clérigo", "das listas de Paladino e Bruxo" */
    const naoMagos = d.conj.filter(e => !e.grimorio).map(e => e.nome);
    const listaDe = naoMagos.length > 1 ? 'das listas de ' + naoMagos.slice(0, -1).join(', ') + ' e ' + naoMagos[naoMagos.length - 1]
      : naoMagos.length ? 'da lista de ' + naoMagos[0] : 'da lista da sua classe';
    const subModo = m => m === 'lista'
      ? 'Todas as magias ' + listaDe + ' que você já pode preparar, com bolinha para marcar a lápis as preparadas.' : NOMES_MODO[m][1];
    /* "Como imprimir" troca só o próprio quadro e o texto do botão: o livro não precisa ser montado de novo */
    const campoImp = () => h('fieldset.grim-campo', null, h('legend', null, 'Como imprimir'),
      radios('imp', Object.keys(NOMES_IMP).map(k => [k, NOMES_IMP[k][0], NOMES_IMP[k][1]]), ui.imp, v => {
        ui.imp = v;
        btnImp.lastChild.textContent = NOMES_IMP[v][2];
        const novo = campoImp();
        fsImp.replaceWith(novo);
        fsImp = novo;
        const radio = novo.querySelector('input[value="' + v + '"]');
        if (radio) radio.focus();
      }),
      ui.imp === 'versos' ? h('label.alternar.pequeno', null, h('input', { type: 'checkbox', checked: ui.inverter, 'data-fk': 'gl-inverter',
        onchange: e => { ui.inverter = e.target.checked; } }), 'Versos na ordem inversa') : null);
    let fsImp = campoImp();
    const abas = h('div.abas', { role: 'tablist', 'aria-label': 'Tipo de prévia' }, abasVista());

    A.trocar(raiz, h('article.grimorio', null,
      h('header.papel-topo', null,
        h('div', null, h('h1', null, 'Grimório de ' + (String(p.nome || '').trim() || 'Sem nome')),
          h('p.sub', null, 'Um livrinho com as suas magias, feito de folhas A4 dobradas ao meio.')),
        h('div.ficha-acoes', null, voltar, h('a.btn.sec', { href: '#papel-' + id }, A.icone('pergaminho'), 'Ficha de papel'))),
      h('section.cartao.grim-opcoes', null,
        h('div.grim-grade', null,
          modos.length > 1 ? h('fieldset.grim-campo', null, h('legend', null, 'Quais magias'),
            radios('modo', modos.map(m => [m, NOMES_MODO[m][0], subModo(m)]),
              ui.modo, v => { ui.modo = v; redesenhar(); })) : null,
          h('fieldset.grim-campo', null, h('legend', null, 'Tamanho da letra'),
            radios('letra', [['normal', 'Normal', 'Cabe mais em cada página.'], ['grande', 'Grande', 'Mais fácil de ler na mesa.']], ui.grande ? 'grande' : 'normal',
              v => { ui.grande = v === 'grande'; redesenhar(); })),
          fsImp),
        resumo,
        h('div.ficha-acoes', null, btnImp, btnBaixar),
        A.det('gl-como', h('span', null, A.icone('info'), ' Como imprimir e dobrar'), () => h('div.explica', null,
          h('ol', null,
            h('li', null, 'Papel A4. Na janela de impressão: orientação ', h('strong', null, 'paisagem'), ', escala ', h('strong', null, '100%'),
              ' (ou "tamanho real") e margens ', h('strong', null, 'nenhuma'), ' (ou mínimas).'),
            h('li', null, h('strong', null, 'Frente e verso automático: '), 'escolha virar na ', h('strong', null, 'borda curta'), ' (em inglês, "flip on short edge").'),
            h('li', null, h('strong', null, 'Sem frente e verso: '), 'imprima "Só as frentes", coloque as folhas de volta na bandeja para imprimir no outro lado e imprima "Só os versos". ',
              'Teste antes com a primeira folha, porque cada impressora puxa o papel de um jeito. Se os versos saírem na ordem errada, marque "Versos na ordem inversa".'),
            h('li', null, 'Empilhe as folhas na ordem (a folha 1 fica por fora), dobre todas juntas ao meio e, se quiser, grampeie na dobra.')),
          A.podeBaixar() ? h('p', null, 'Se a janela de impressão não abrir aqui, use "Baixar para imprimir": o arquivo abre em qualquer navegador e tem os mesmos botões.') : null))),
      h('section.grim-previa-cartao', null,
        h('div.cartao-topo', null, h('h2', null, 'Prévia'),
          abas),
        previa)));

    /* troca a prévia sem montar o livro de novo (A.trocar devolve o foco à aba pelo data-fk) */
    function abasVista() {
      return [['livro', 'Como livro'], ['folhas', 'Como sai da impressora']].map(([v, t]) =>
        h('button.aba' + (ui.vista === v ? '.on' : ''), { type: 'button', role: 'tab', 'aria-selected': ui.vista === v ? 'true' : 'false', 'data-fk': 'gl-vista-' + v,
          onclick: () => { ui.vista = v; desenharPrevia(); A.trocar(abas, abasVista()); } }, t));
    }

    function desenharPrevia() {
      const livro = ui.livro;
      if (!livro) return;
      const estreita = previa.clientWidth < 760;
      const raizLivro = h('div.gl-raiz.grim-escala' + (livro.grande ? '.gl-grande' : ''));
      if (ui.vista === 'folhas') {
        raizLivro.append(...folhasDe(livro, 'tudo', false, true));
      } else {
        G.abertas(livro.total).forEach(par => {
          const lado = estreita ? par.map(n => [n]) : [par];
          lado.forEach(ps => raizLivro.append(h('figure.grim-aberta' + (ps.length === 1 ? '.so' : ''), null,
            h('div.grim-aberta-pags', null, ps.map(n => livro.paginas[n - 1].cloneNode(true))),
            h('figcaption', null, ps.length === 1 ? (ps[0] === 1 ? 'Capa' : ps[0] === livro.total ? 'Contracapa' : 'Página ' + ps[0]) : 'Páginas ' + ps.join(' e ')))));
        });
      }
      A.trocar(previa, raizLivro);
      const larg = previa.clientWidth - 24;
      const base = (ui.vista === 'folhas' || !estreita ? 297 : 148.5) * PX_MM;
      const z = Math.max(0.2, Math.min(1, larg / base));
      raizLivro.style.zoom = String(z);
      raizLivro.style.setProperty('--grim-zoom', String(z));   /* as legendas da prévia desfazem o zoom e ficam legíveis */
    }

    const vez = ui.vez = (ui.vez || 0) + 1;
    esperarFontes().then(() => {
      if (ui.vez !== vez || !document.body.contains(previa)) return;   /* a tela mudou enquanto as fontes carregavam */
      let livro;
      try { livro = montarLivro(p, d, ui.modo, ui.grande); } catch (e) { console.error(e); resumo.textContent = 'Não consegui montar o livreto.'; return; }
      ui.livro = livro;
      const nf = livro.total / 4;
      resumo.textContent = A.plural(livro.nMagias, 'magia', 'magias') + ' · ' + livro.total + ' páginas · ' + A.plural(nf, 'folha A4', 'folhas A4') + ' (frente e verso)';
      btnImp.disabled = false;
      if (btnBaixar) btnBaixar.disabled = false;
      desenharPrevia();
    });
  };
})(window.APP, window.DND);
