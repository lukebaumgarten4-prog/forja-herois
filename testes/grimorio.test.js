/* Testes do grimório em livreto (js/grimorio.js, parte pura D.grimorio).
   Rodar dentro da pasta forja-herois:   node testes/grimorio.test.js
   Confere a escolha das magias de cada modo e a ordem de impressão do livreto (folhas A4 deitadas, dobradas ao meio,
   frente e verso virando na borda curta). */
'use strict';
const T = require('./montar-ficha');
const { igual, verdade } = T;
const D = T.carregar(['grimorio.js']);
const G = D.grimorio;
const P = T.placar();
const nomes = gr => gr.itens.map(x => x.m.n);
const grupo = (grupos, nv) => grupos.find(g => g.nv === nv) || { itens: [] };

console.log('\nOrdem de impressão');
P.teste('livreto de 4 páginas: frente 4|1, verso 2|3', () => {
  igual(G.impor(4), [{ frente: [4, 1], verso: [2, 3] }]);
});
P.teste('livreto de 8 páginas: a folha de fora leva a capa e a contracapa', () => {
  igual(G.impor(8), [{ frente: [8, 1], verso: [2, 7] }, { frente: [6, 3], verso: [4, 5] }]);
});
P.teste('livreto de 12 páginas: a folha do meio leva as páginas centrais (6 e 7 lado a lado)', () => {
  igual(G.impor(12), [
    { frente: [12, 1], verso: [2, 11] },
    { frente: [10, 3], verso: [4, 9] },
    { frente: [8, 5], verso: [6, 7] }
  ]);
});
P.teste('qualquer tamanho: cada página sai uma vez, e cada lado soma n + 1 (é o que faz a dobra dar certo)', () => {
  for (let n = 4; n <= 64; n += 4) {
    const f = G.impor(n);
    igual(f.length, n / 4, 'folhas de ' + n);
    const todas = f.flatMap(x => x.frente.concat(x.verso)).sort((a, b) => a - b);
    igual(todas, Array.from({ length: n }, (_, i) => i + 1), 'páginas de ' + n);
    f.forEach(x => { igual(x.frente[0] + x.frente[1], n + 1); igual(x.verso[0] + x.verso[1], n + 1); });
    /* virando a folha na borda curta, a página da direita na frente fica atrás da página da esquerda no verso */
    f.forEach(x => { igual(x.verso[0], x.frente[1] + 1); igual(x.verso[1], x.frente[0] - 1); });
  }
});
P.teste('número de páginas que não é múltiplo de 4 é recusado', () => {
  [0, 2, 6, -4, NaN].forEach(n => {
    let erro = null;
    try { G.impor(n); } catch (e) { erro = e; }
    verdade(erro, 'devia recusar ' + n);
  });
});
P.teste('lados na ordem da impressora: frente e verso de cada folha, ou só um lado', () => {
  igual(G.lados(8, 'tudo'), [
    { folha: 1, lado: 'frente', pags: [8, 1] }, { folha: 1, lado: 'verso', pags: [2, 7] },
    { folha: 2, lado: 'frente', pags: [6, 3] }, { folha: 2, lado: 'verso', pags: [4, 5] }]);
  igual(G.lados(8, 'frentes').map(l => l.pags), [[8, 1], [6, 3]]);
  igual(G.lados(8, 'versos').map(l => l.pags), [[2, 7], [4, 5]]);
  igual(G.lados(8, 'versos', true).map(l => l.folha), [2, 1]);
  verdade(G.lados(8, 'frentes').every(l => l.lado === 'frente'));
});
P.teste('livro aberto: capa sozinha, pares 2-3, 4-5... e a contracapa sozinha', () => {
  igual(G.abertas(4), [[1], [2, 3], [4]]);
  igual(G.abertas(8), [[1], [2, 3], [4, 5], [6, 7], [8]]);
});
P.teste('páginas de anotações completam o múltiplo de 4 (de 0 a 3)', () => {
  igual(G.paginasEmBranco(1, 1), 3);   /* capa, conjuração, 1 de magias, 3 de anotações, índice, contracapa = 8 */
  igual(G.paginasEmBranco(3, 1), 1);
  igual(G.paginasEmBranco(4, 1), 0);
  igual(G.paginasEmBranco(2, 2), 1);
  for (let m = 1; m <= 20; m++) for (let i = 1; i <= 3; i++) {
    const b = G.paginasEmBranco(m, i);
    verdade(b >= 0 && b <= 3, 'entre 0 e 3');
    igual((3 + m + i + b) % 4, 0, m + ' de magias e ' + i + ' de índice');
  }
});

console.log('\nQuais magias entram');
const algorP = T.fixture(D, 'algor.json'), algorD = D.derivar(algorP);
P.teste('quem tem magia: classe conjuradora ou magia de espécie/talento; o Bárbaro não', () => {
  verdade(G.temMagia(algorD), 'Algor (Paladino)');
  const barbP = T.fixture(D, 'barbaro.json');
  igual(G.temMagia(D.derivar(barbP)), false);
  const humano = T.criar(D, 'guerreiro', 1, { especie: 'humano', ant: 'acolito' });
  verdade(G.temMagia(humano.d), 'Guerreiro com Iniciado em Magia');
  igual(G.modos(humano.d), ['prep']);
  const g = G.magias(humano.p, humano.d, 'prep');
  verdade(grupo(g, 1).itens.length >= 1 && grupo(g, 1).itens.every(x => x.prep), 'magia de nível 1 do talento, preparada');
});
P.teste('Paladino (Algor): truque da espécie + 4 preparadas + 3 sempre preparadas', () => {
  igual(G.modos(algorD), ['prep', 'lista']);
  igual(G.modoPadrao(algorD), 'prep');
  const g = G.magias(algorP, algorD, 'prep');
  igual(g.map(x => x.titulo), ['Truques', 'Nível 1']);
  igual(nomes(grupo(g, 0)), ['Luz']);
  igual(grupo(g, 0).itens[0].notas, ['Aasimar']);
  const n1 = grupo(g, 1).itens;
  igual(n1.length, 7);
  verdade(n1.every(x => x.prep), 'todas preparadas');
  igual(n1.filter(x => x.sempre).map(x => x.id).sort(), ['destruicao-divina', 'marca-do-cacador', 'perdicao']);
  igual(nomes(grupo(g, 1)), nomes(grupo(g, 1)).slice().sort((a, b) => a.localeCompare(b, 'pt')), 'ordem alfabética');
});
P.teste('"Todas que posso preparar": a lista inteira do Paladino até o nível de espaço que ele tem', () => {
  const g = G.magias(algorP, algorD, 'lista');
  const ids = grupo(g, 1).itens.map(x => x.id);
  D.magiasDaClasse(algorD.conj[0], false).forEach(m => verdade(ids.includes(m.id), m.id + ' na lista'));
  verdade(ids.includes('perdicao') && ids.includes('marca-do-cacador'), 'as do juramento continuam');
  igual(grupo(g, 1).itens.filter(x => x.prep).length, 7, 'as preparadas continuam marcadas');
  verdade(g.every(gr => gr.nv <= 1), 'nada acima do nível 1 com Paladino 3');
});
P.teste('truque nunca leva bolinha de preparada', () => {
  const g = G.magias(algorP, algorD, 'lista');
  verdade(grupo(g, 0).itens.every(x => !x.prep && !x.sempre));
});
const mago = T.criar(D, 'mago', 3, { base: { int: 16 }, magias: { mago: {
  truques: ['raio-de-fogo', 'mao-magica', 'luz'],
  grim: ['missil-magico', 'escudo-arcano', 'sono', 'detectar-magia', 'queda-suave', 'invisibilidade', 'teia'],
  prep: ['missil-magico', 'escudo-arcano', 'invisibilidade'] } } });
P.teste('Mago: o padrão é o grimório inteiro; preparadas com bolinha pintada', () => {
  igual(G.modos(mago.d), ['prep', 'grim']);
  igual(G.modoPadrao(mago.d), 'grim');
  const g = G.magias(mago.p, mago.d, 'grim');
  igual(grupo(g, 0).itens.length, 3);
  const n1 = grupo(g, 1).itens, n2 = grupo(g, 2).itens;
  ['missil-magico', 'escudo-arcano', 'sono', 'detectar-magia', 'queda-suave'].forEach(id => verdade(n1.some(x => x.id === id), id));
  igual(n1.filter(x => x.prep).map(x => x.id).sort(), ['escudo-arcano', 'missil-magico']);
  igual(n2.map(x => (x.prep ? '●' : '○') + x.m.n), ['●Invisibilidade', '○Teia']);
});
P.teste('Mago só com as preparadas: fica de fora o que está só no grimório', () => {
  const g = G.magias(mago.p, mago.d, 'prep');
  igual(grupo(g, 1).itens.map(x => x.id).sort(), ['escudo-arcano', 'missil-magico']);
  igual(grupo(g, 2).itens.map(x => x.id), ['invisibilidade']);
  verdade(g.every(gr => gr.itens.every(x => !x.notas.includes('no grimório'))), 'sem magias que só estão no grimório');
});
P.teste('magias que a subclasse põe no grimório entram só no modo grimório, com nota', () => {
  const extras = mago.d.magiasExtra.filter(x => x.grimorio).flatMap(x => x.ids);
  const g = G.magias(mago.p, mago.d, 'grim').flatMap(gr => gr.itens);
  extras.forEach(id => {
    const it = g.find(x => x.id === id);
    verdade(it, id + ' no grimório');
    verdade(it.prep || it.notas.includes('no grimório'), id + ' com nota');
  });
});
P.teste('multiclasse: cada magia diz de qual classe é; "lista" aparece pelo Paladino', () => {
  const r = T.criar(D, 'paladino', 3, { niveis: ['paladino', 'paladino', 'bruxo'], base: { for: 15, car: 15 },
    magias: { paladino: { prep: ['bencao'] }, bruxo: { truques: ['rajada-mistica'], prep: ['armadura-gelida'] } } });
  igual(G.modos(r.d), ['prep', 'lista']);
  const g = G.magias(r.p, r.d, 'prep');
  igual(grupo(g, 1).itens.find(x => x.id === 'bencao').notas, ['Paladino']);
  igual(grupo(g, 1).itens.find(x => x.id === 'armadura-gelida').notas, ['Bruxo']);
  igual(grupo(g, 0).itens.find(x => x.id === 'rajada-mistica').notas, ['Bruxo']);
});
P.teste('magia que não existe mais nos dados é ignorada sem quebrar o livro', () => {
  const r = T.criar(D, 'clerigo', 1, { base: { sab: 16 }, magias: { clerigo: { truques: ['luz', 'nao-existe'], prep: ['bencao', 'sumiu-da-lista'] } } });
  const ids = G.magias(r.p, r.d, 'prep').flatMap(gr => gr.itens.map(x => x.id));
  verdade(ids.includes('luz') && ids.includes('bencao'));
  verdade(!ids.includes('nao-existe') && !ids.includes('sumiu-da-lista'));
});

P.fim();
