/* Testes dos avisos de sinergia (js/avisos.js).
   Rodar dentro da pasta forja-herois:   node testes/avisos.test.js
   Base: as duas fichas reais exportadas pelo app (testes/fichas), e variações feitas a partir delas.
     algor.json   Paladino 3 (Juramento de Vingança), aasimar, Combate com Armas Grandes, escudo e Espada Longa
     barbaro.json Bárbaro 3 (Fanático), orc, compra de pontos com Carisma 11 e antecedente For +2 / Con +1 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const RAIZ = path.join(__dirname, '..');

/* carrega o motor do app num contexto separado, na mesma ordem do index.html (sem a interface) */
const ctx = { window: {}, console };
ctx.window.window = ctx.window;
vm.createContext(ctx);
['regras.js', 'origens.js', 'classes.js', 'magias.js', 'motor.js', 'avisos.js'].forEach(f =>
  vm.runInContext(fs.readFileSync(path.join(RAIZ, 'js', f), 'utf8'), ctx, { filename: 'js/' + f }));
const D = ctx.window.DND;
const R = D.avisos.regras;

/* lê uma ficha exportada, aplica uma mudança opcional e normaliza como o app faz ao importar */
const bruta = nome => JSON.parse(fs.readFileSync(path.join(__dirname, 'fichas', nome), 'utf8')).fichas[0];
const ficha = (nome, mudar) => { const o = bruta(nome); if (mudar) mudar(o); return D.normalizar(o); };
const arma = (id, q) => ({ k: 'a', id, n: D.ARMAS[id].n, q: q || 1 });
const ids = l => l.map(a => a.id);
const achar = (l, id) => { const a = l.find(x => x.id === id); if (!a) throw new Error('aviso "' + id + '" não apareceu; vieram: ' + JSON.stringify(ids(l))); return a; };

let ok = 0, falhas = 0;
function teste(nome, fn) {
  try { fn(); ok++; console.log('  ok      ' + nome); }
  catch (e) { falhas++; console.log('  FALHOU  ' + nome + '\n          ' + e.message); }
}
function igual(atual, esperado, msg) {
  const a = JSON.stringify(atual), b = JSON.stringify(esperado);
  if (a !== b) throw new Error((msg ? msg + ': ' : '') + 'esperava ' + b + ', veio ' + a);
}
function contem(txt, trecho) { if (!String(txt).includes(trecho)) throw new Error('esperava "' + trecho + '" em: ' + txt); }
function naoContem(txt, trecho) { if (String(txt).includes(trecho)) throw new Error('não esperava "' + trecho + '" em: ' + txt); }
const texto = a => [a.titulo, a.explicacao, a.sugestao].join(' ');

/* ---------------------------------------------------------------- */
console.log('\nRegra 1 · estilo de luta × equipamento');

teste('Algor (Armas Grandes + escudo + Espada Longa) gera o alerta', () => {
  const l = R.estiloXEquipamento(ficha('algor.json'), D);
  igual(ids(l), ['estilo:estilo-armas-grandes:escudo']);
  const a = l[0];
  igual(a.nivel, 'alerta');
  contem(a.explicacao, 'Espada Longa');
  contem(a.sugestao, 'Duelismo');
  contem(a.sugestao, 'Usando escudo');
});
teste('Armas Grandes sem escudo e com Espada Longa (Versátil): nenhum alerta', () => {
  igual(R.estiloXEquipamento(ficha('algor.json', o => { o.veste.esc = false; }), D), []);
});
teste('Armas Grandes sem arma de Duas Mãos ou Versátil', () => {
  const l = R.estiloXEquipamento(ficha('algor.json', o => { o.veste.esc = false; o.inv = [arma('maca')]; }), D);
  igual(ids(l), ['estilo:estilo-armas-grandes:sem-arma']);
  contem(l[0].explicacao, 'Maça');
});
teste('Armas Grandes com escudo e sem arma que sirva: um alerta só, com os dois motivos', () => {
  const l = R.estiloXEquipamento(ficha('algor.json', o => { o.inv = [arma('maca')]; }), D);
  igual(ids(l), ['estilo:estilo-armas-grandes:escudo+sem-arma']);
});
teste('Duelismo com escudo e Espada Longa: nenhum alerta', () => {
  igual(R.estiloXEquipamento(ficha('algor.json', o => { o.esc['paladino.2.estilo'] = 'estilo-duelismo'; }), D), []);
});
teste('Duelismo com arma de Duas Mãos como única arma corpo a corpo', () => {
  const l = R.estiloXEquipamento(ficha('algor.json', o => { o.esc['paladino.2.estilo'] = 'estilo-duelismo'; o.inv = [arma('machado-grande'), arma('arco-longo')]; }), D);
  igual(ids(l), ['estilo:estilo-duelismo:duas-maos']);
  contem(l[0].explicacao, 'Machado Grande');
});
teste('Duelismo sem nenhuma arma corpo a corpo', () => {
  const l = R.estiloXEquipamento(ficha('algor.json', o => { o.esc['paladino.2.estilo'] = 'estilo-duelismo'; o.inv = [arma('arco-curto')]; }), D);
  igual(ids(l), ['estilo:estilo-duelismo:sem-arma']);
});
teste('Duas Armas com uma só arma Leve; com duas (quantidade 2) fica quieto', () => {
  const uma = R.estiloXEquipamento(ficha('algor.json', o => { o.esc['paladino.2.estilo'] = 'estilo-duas-armas'; o.inv = [arma('espada-curta'), arma('espada-longa')]; }), D);
  igual(ids(uma), ['estilo:estilo-duas-armas:sem-leves']);
  contem(uma[0].explicacao, 'Espada Curta');
  igual(R.estiloXEquipamento(ficha('algor.json', o => { o.esc['paladino.2.estilo'] = 'estilo-duas-armas'; o.inv = [arma('espada-curta', 2)]; }), D), []);
  igual(R.estiloXEquipamento(ficha('algor.json', o => { o.esc['paladino.2.estilo'] = 'estilo-duas-armas'; o.inv = [arma('cimitarra'), arma('adaga')]; }), D), []);
});
teste('Arquearia sem arma à distância (Azagaia arremessada não conta)', () => {
  const l = R.estiloXEquipamento(ficha('algor.json', o => { o.esc['paladino.2.estilo'] = 'estilo-arquearia'; o.inv = [arma('espada-longa'), arma('azagaia', 6)]; }), D);
  igual(ids(l), ['estilo:estilo-arquearia:sem-distancia']);
  contem(l[0].explicacao, 'Azagaia');
  igual(R.estiloXEquipamento(ficha('algor.json', o => { o.esc['paladino.2.estilo'] = 'estilo-arquearia'; }), D), [], 'com o Arco Curto do inventário');
});
teste('Defesa sem armadura vestida sugere vestir a Cota de Malha do inventário', () => {
  const l = R.estiloXEquipamento(ficha('algor.json', o => { o.esc['paladino.2.estilo'] = 'estilo-defesa'; o.veste.arm = ''; }), D);
  igual(ids(l), ['estilo:estilo-defesa:sem-armadura']);
  contem(l[0].sugestao, 'Cota de Malha');
  igual(R.estiloXEquipamento(ficha('algor.json', o => { o.esc['paladino.2.estilo'] = 'estilo-defesa'; }), D), [], 'vestindo a Cota de Malha');
});
teste('Sem estilo de luta (Bárbaro): a regra fica quieta', () => {
  igual(R.estiloXEquipamento(ficha('barbaro.json'), D), []);
});

/* ---------------------------------------------------------------- */
console.log('\nRegra 2 · ponto desperdiçado na compra');

teste('Barbaro (Car 11, antecedente For +2 / Con +1) gera a dica de Carisma: 11 → 10 libera 1 ponto', () => {
  const l = R.pontoNaCompra(ficha('barbaro.json'), D);
  const a = achar(l, 'compra:car:11');
  igual(a.nivel, 'dica');
  contem(a.titulo, '1 ponto');
  contem(a.sugestao, 'Carisma 10');
  contem(a.sugestao, 'sobraria 1 ponto');
  naoContem(texto(a), 'proposital');
});
teste('Atributo principal (Força do Bárbaro, 15 + 2 = 17) ganha o texto mais leve', () => {
  const a = achar(R.pontoNaCompra(ficha('barbaro.json'), D), 'compra:for:15');
  igual(a.nivel, 'dica');
  contem(a.sugestao, 'proposital');
  contem(a.sugestao, 'talento de +1 em Força no nível 4');
  contem(a.sugestao, 'liberaria 2 pontos');
});
teste('Barbaro: só Força e Carisma (Con 15 + 1 = 16 é par)', () => {
  igual(ids(R.pontoNaCompra(ficha('barbaro.json'), D)), ['compra:for:15', 'compra:car:11']);
});
teste('Algor: Força 17 e Carisma 15 são principais do Paladino', () => {
  const l = R.pontoNaCompra(ficha('algor.json'), D);
  igual(ids(l), ['compra:for:15', 'compra:car:15']);
  l.forEach(a => contem(a.sugestao, 'proposital'));
});
teste('Base 8 não tem o que baixar, mesmo ficando ímpar com o antecedente', () => {
  const l = R.pontoNaCompra(ficha('barbaro.json', o => { o.base.des = 8; o.bonusAnt = { for: 2, des: 1 }; }), D);
  igual(ids(l).filter(id => id.startsWith('compra:des')), []);
});
teste('Só vale para compra de pontos (valores padrão: nada)', () => {
  igual(R.pontoNaCompra(ficha('barbaro.json', o => { o.metodo = 'array'; }), D), []);
});
teste('No nível 4, sem o talento ainda escolhido, o texto fala do próximo nível de talento', () => {
  const p = ficha('barbaro.json', o => { o.niveis.push({ c: 'barbaro', pv: 7, modo: 'media' }); });
  contem(achar(R.pontoNaCompra(p, D), 'compra:for:15').sugestao, 'próximo nível de talento');
});
teste('Usa o valor final: com +1 em Força e Carisma no nível 4 (18 e 12) as dicas somem', () => {
  const p = ficha('barbaro.json', o => {
    o.niveis.push({ c: 'barbaro', pv: 7, modo: 'media' });
    o.esc['barbaro.4.talento'] = { id: 'asi', asi: { for: 1, car: 1 } };
  });
  igual(R.pontoNaCompra(p, D), []);
});

/* ---------------------------------------------------------------- */
console.log('\nRegra 3 · concentração em conflito');

teste('Algor: Escudo da Fé + Perdição e Marca do Caçador (sempre preparadas pelo Juramento de Vingança)', () => {
  const l = R.concentracaoEmConflito(ficha('algor.json'), D);
  igual(ids(l), ['concentracao']);
  const a = l[0];
  igual(a.nivel, 'dica');
  contem(a.titulo, '3 magias');
  ['Escudo da Fé', 'Perdição', 'Marca do Caçador', 'Juramento de Vingança'].forEach(t => contem(a.explicacao, t));
  naoContem(a.explicacao, 'Destruição Abrasadora');   /* em 2024 não pede Concentração */
  naoContem(a.explicacao, 'Destruição Divina');
});
teste('Uma magia de Concentração só (Juramento da Glória: Heroísmo) não gera dica', () => {
  const p = ficha('algor.json', o => { o.esc['paladino.sub'] = 'gloria'; o.magias.paladino.prep = ['destruicao-abrasadora', 'curar-ferimentos', 'comando']; });
  igual(R.concentracaoEmConflito(p, D), []);
});
teste('Sem magias (Bárbaro): nada', () => {
  igual(R.concentracaoEmConflito(ficha('barbaro.json'), D), []);
});
teste('Marcas de Concentração conferidas com as regras de 2024', () => {
  igual(D.MAG['destruicao-cegante'].conc, false, 'Destruição Cegante (Blinding Smite) não é mais Concentração');
  igual(D.MAG['jaula-de-forca'].conc, true, 'Jaula de Força (Forcecage) virou Concentração');
  igual(D.MAG['escudo-da-fe'].conc, true, 'Escudo da Fé');
  igual(D.MAG['favor-divino'].conc, false, 'Favor Divino');
});

/* ---------------------------------------------------------------- */
console.log('\nCaso sem nenhum aviso');

teste('Paladino ajustado (Duelismo com escudo, atributos pares, 1 magia de Concentração): nenhum aviso', () => {
  const p = ficha('algor.json', o => {
    o.esc['paladino.2.estilo'] = 'estilo-duelismo';
    o.esc['paladino.sub'] = 'gloria';
    o.magias.paladino.prep = ['destruicao-abrasadora', 'curar-ferimentos', 'comando'];
    o.base = { for: 14, des: 12, con: 13, int: 8, sab: 12, car: 14 };
  });
  igual(D.custoCompra(p.base), 27, 'a compra continua gastando os 27 pontos');
  igual(D.avisos.avaliar(p, D), []);
});
teste('Bárbaro ajustado (atributos finais pares): nenhum aviso', () => {
  const p = ficha('barbaro.json', o => { o.base = { for: 14, des: 14, con: 15, int: 8, sab: 10, car: 10 }; });
  igual(D.custoCompra(p.base), 27, 'a compra continua gastando os 27 pontos');
  igual(D.avisos.avaliar(p, D), []);
});

/* ---------------------------------------------------------------- */
console.log('\nPainel: juntar, ignorar e guardar na ficha');

teste('Avaliar junta as três regras na ordem da lista', () => {
  igual(ids(D.avisos.avaliar(ficha('algor.json'), D)), ['estilo:estilo-armas-grandes:escudo', 'compra:for:15', 'compra:car:15', 'concentracao']);
  igual(ids(D.avisos.avaliar(ficha('barbaro.json'), D)), ['compra:for:15', 'compra:car:11']);
});
teste('Ficha antiga, sem o campo avisosIgnorados, abre com a lista vazia', () => {
  igual('avisosIgnorados' in bruta('algor.json'), false, 'o export real não tem o campo');
  igual(ficha('algor.json').avisosIgnorados, []);
});
teste('Aviso ignorado fica guardado na ficha e sobrevive a exportar e importar', () => {
  const p = ficha('algor.json');
  p.avisosIgnorados = ['concentracao'];
  const importada = D.normalizar(JSON.parse(JSON.stringify({ formato: 'forja-de-herois', fichas: [p] })).fichas[0]);
  igual(importada.avisosIgnorados, ['concentracao']);
  const s = D.avisos.separar(importada, D.avisos.avaliar(importada, D));
  igual(ids(s.ignorados), ['concentracao']);
  igual(ids(s.ativos).includes('concentracao'), false);
});
teste('Lixo no campo avisosIgnorados é descartado ao importar', () => {
  igual(ficha('algor.json', o => { o.avisosIgnorados = ['a', 3, null, 'a', { x: 1 }]; }).avisosIgnorados, ['a']);
});
teste('As regras não mudam a ficha', () => {
  const p = ficha('algor.json'), antes = JSON.stringify(p);
  D.avisos.avaliar(p, D);
  igual(JSON.stringify(p), antes);
});
teste('Regra nova = uma função a mais na lista', () => {
  const nova = () => [{ id: 'teste:nova', nivel: 'dica', titulo: 'T', explicacao: 'E', sugestao: 'S' }];
  D.avisos.REGRAS.push(nova);
  try { igual(ids(D.avisos.avaliar(ficha('barbaro.json'), D)).pop(), 'teste:nova'); }
  finally { D.avisos.REGRAS.pop(); }
});
teste('Uma regra com erro não derruba as outras', () => {
  const quebrada = () => { throw new Error('de propósito'); };
  const erroOriginal = ctx.console.error;
  ctx.console.error = () => {};
  D.avisos.REGRAS.unshift(quebrada);
  try { igual(ids(D.avisos.avaliar(ficha('barbaro.json'), D)), ['compra:for:15', 'compra:car:11']); }
  finally { D.avisos.REGRAS.shift(); ctx.console.error = erroOriginal; }
});

console.log('\n' + ok + ' ok, ' + falhas + ' falha(s).');
process.exitCode = falhas ? 1 : 0;
