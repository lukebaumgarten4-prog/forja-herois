/* Testes de regras 2024 do motor: testes de resistência, iniciativa, CA, ataques, maestrias e complexidade das classes.
   Rodar dentro da pasta forja-herois:   node testes/regras.test.js */
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = path.join(__dirname, '..', 'js');
const ctx = { window: {}, console };
vm.createContext(ctx);
['regras.js', 'origens.js', 'classes.js', 'magias.js', 'motor.js'].forEach(f => {
  vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
});
const D = ctx.window.DND, arr = D.arr;
let falhas = 0, ok = 0;
const conf = (nome, cond, info) => { if (cond) ok++; else { falhas++; console.log('FALHOU:', nome, info === undefined ? '' : JSON.stringify(info)); } };

function preencher(p) {
  for (let volta = 0; volta < 300; volta++) {
    const d = D.derivar(p);
    const pend = d.pend.filter(x => x.s);
    if (!pend.length) return d;
    const { s } = pend[0], def = s.def;
    const ops = D.opcoes(p, s, d).filter(o => !o.off);
    if (def.tipo === 'talento' || def.tipo === 'dadiva') {
      if (def.tipo === 'dadiva') { const o = ops.find(x => x.tal.cat === 'dadiva'); p.esc[s.key] = { id: o.id, atr: o.tal.atr[0] }; }
      else p.esc[s.key] = { id: 'asi', asi: { con: 2 } };
      continue;
    }
    if (!D.multipla(def)) { p.esc[s.key] = ops[0].id; continue; }
    const q = D.qtdDe(def, d);
    const atuais = arr(p.esc[s.key]).filter(x => ops.some(o => o.id === x));
    p.esc[s.key] = atuais.concat(ops.map(o => o.id).filter(x => !atuais.includes(x))).slice(0, q);
  }
  return D.derivar(p);
}
function criar(cls, nivel, o) {
  o = o || {};
  const p = D.novo();
  p.especie = o.especie || 'anao'; p.antecedente = o.ant || 'soldado';
  p.metodo = 'array';
  p.base = Object.assign({ for: 10, des: 10, con: 10, int: 10, sab: 10, car: 10 }, o.base || {});
  p.bonusAnt = {};
  p.niveis = [];
  for (let i = 0; i < nivel; i++) p.niveis.push({ c: cls, pv: 0 });
  if (o.sub) p.esc[cls + '.sub'] = o.sub;
  Object.assign(p.esc, o.esc || {});
  p.inv = (o.inv || []).map(s => D.itemDe(s, p));
  p.veste = o.veste || { arm: '', esc: false };
  const d = preencher(p);
  return { p, d };
}

// 1. Bardo: Pau para Toda Obra NÃO entra na Iniciativa (2024), mas entra em perícias sem proficiência
{
  const { d } = criar('bardo', 5, { base: { des: 14, car: 16 } });
  conf('bardo iniciativa = Des', d.iniciativa === d.mod.des, { ini: d.iniciativa, des: d.mod.des });
  const semProf = d.pericias.find(x => !x.prof);
  conf('bardo perícia sem prof tem ½ BP', semProf && semProf.v === d.mod[semProf.atr] + Math.floor(d.bp / 2), semProf);
  conf('bardo iniDet só Destreza', d.iniDet.length === 1);
}
// 2. Escudo sem treino não soma; com treino soma
{
  const { d } = criar('mago', 1, { base: { des: 14 }, inv: ['r:escudo'], veste: { arm: '', esc: true } });
  conf('mago com escudo: CA = 10 + Des', d.ca === 10 + d.mod.des, { ca: d.ca, det: d.caDet });
  conf('aviso de escudo sem treino', d.avisos.some(a => /escudos/.test(a)), d.avisos);
  const g = criar('guerreiro', 1, { base: { des: 14 }, inv: ['r:escudo'], veste: { arm: '', esc: true } }).d;
  conf('guerreiro com escudo: CA = 12 + Des', g.ca === 12 + g.mod.des, { ca: g.ca, det: g.caDet });
}
// 3. Monge: Artes Marciais só sem armadura e sem escudo; Besta de Mão não é arma de Monge
{
  const sem = criar('monge', 5, { base: { des: 16, sab: 14 }, inv: ['a:bordao', 'a:besta-mao'] }).d;
  conf('monge sem armadura: CA = 10 + Des + Sab', sem.ca === 10 + sem.mod.des + sem.mod.sab, sem.caDet);
  const u = sem.ataques.find(a => a.n === 'Ataque Desarmado');
  conf('monge desarmado 1d8 + Des', u.dano === '1d8 + ' + sem.mod.des && u.atr === 'des', u);
  const bord = sem.ataques.find(a => a.id === 'bordao');
  conf('bordão vira 1d8 com Des', bord.dano.startsWith('1d8') && bord.atr === 'des', bord);
  const bm = sem.ataques.find(a => a.id === 'besta-mao');
  conf('besta de mão não é arma de monge', !bm.notas.some(n => /Monge/.test(n)), bm.notas);
  const com = criar('monge', 5, { base: { des: 16, sab: 14, for: 12 }, inv: ['a:bordao', 'r:couro'], veste: { arm: 'couro', esc: false } }).d;
  const u2 = com.ataques.find(a => a.n === 'Ataque Desarmado');
  conf('monge de armadura: desarmado volta a 1 + For', u2.dano === String(1 + com.mod.for) && u2.atr === 'for', u2);
  conf('monge de armadura: sem deslocamento extra', com.desloc === 9, com.desloc);
  conf('monge de armadura: aviso nas notas', u2.notas.some(n => /desligadas/.test(n)), u2.notas);
}
// 4. Paladino: Aura de Proteção soma Car (mín. +1) em todos os TR a partir do nível 6
{
  const { d } = criar('paladino', 6, { base: { for: 15, car: 14, sab: 12 } });
  const aura = Math.max(1, d.mod.car);
  conf('aura = max(1, Car)', d.salvAura === aura, { aura: d.salvAura, car: d.mod.car });
  conf('TR For (sem prof) = mod + aura', d.salv.for.v === d.mod.for + aura, d.salv.for);
  conf('TR Sab (prof) = mod + BP + aura', d.salv.sab.v === d.mod.sab + d.bp + aura, d.salv.sab);
  conf('fontes do TR Sab', d.salv.sab.fontes[0] === 'Paladino (classe inicial)', d.salv.sab.fontes);
  const fraco = criar('paladino', 6, { base: { for: 15, car: 8 } }).d;
  conf('aura mínima +1 com Car baixo', fraco.salvAura === 1 && fraco.salv.des.v === fraco.mod.des + 1, fraco.salv.des);
  const n5 = criar('paladino', 5, { base: { car: 16 } }).d;
  conf('sem aura no nível 5', n5.salvAura === 0 && n5.salv.for.v === n5.mod.for, n5.salv.for);
}
// 5. Ladino: Ataque Furtivo só com Acuidade ou à distância; Assassino tem vantagem na Iniciativa
{
  const { d } = criar('ladino', 5, { base: { des: 16 }, inv: ['a:rapieira', 'a:arco-curto', 'a:clava'], sub: 'assassino' });
  const nota = id => d.ataques.find(a => a.id === id).notas.join(' ');
  conf('furtivo 3d6 na rapieira', /\+3d6/.test(nota('rapieira')), nota('rapieira'));
  conf('furtivo no arco curto', /Furtivo/.test(nota('arco-curto')));
  conf('sem furtivo na clava', !/Furtivo/.test(nota('clava')), nota('clava'));
  conf('assassino: vantagem na iniciativa', d.iniVant.includes('Assassinar'), d.iniVant);
}
// 6. Bárbaro: dano de Fúria e Instinto Selvagem
{
  const { d } = criar('barbaro', 9, { base: { for: 16, con: 14 }, inv: ['a:machado-grande', 'a:arco-curto'] });
  conf('fúria +3 no nível 9', /Fúria: \+3/.test(d.ataques.find(a => a.id === 'machado-grande').notas.join(' ')));
  conf('fúria não vale no arco (Des)', !/Fúria/.test(d.ataques.find(a => a.id === 'arco-curto').notas.join(' ')));
  conf('instinto selvagem', d.iniVant.includes('Instinto Selvagem'), d.iniVant);
  conf('notas de TR do bárbaro', d.trNotas.some(n => n.n === 'Sentido de Perigo'), d.trNotas.map(n => n.n));
}
// 7. Alerta soma BP na iniciativa
{
  const { d } = criar('guerreiro', 1, { ant: 'criminoso', base: { des: 14 } });
  conf('alerta: Des + BP', d.iniciativa === d.mod.des + d.bp, d.iniDet);
  conf('alerta nomeado', d.iniDet.some(x => /Alerta/.test(x.n)), d.iniDet);
}
// 8. Armadura sem treino; arma Pesada sem Força 13
{
  const { d } = criar('mago', 1, { base: { for: 8 }, inv: ['r:cota-malha', 'a:espada-grande'], veste: { arm: 'cota-malha', esc: false } });
  conf('armadura sem treino marcada', d.armSemTreino && d.trNotas.some(n => n.n === 'Armadura sem treino'));
  const eg = d.ataques.find(a => a.id === 'espada-grande');
  conf('sem proficiência: sem BP', !eg.prof && eg.atq === d.mod.for, eg);
  conf('nota de arma Pesada', eg.notas.some(n => /Pesada/.test(n)), eg.notas);
  conf('furtividade com desvantagem', d.furtDesv === true);
}
// 9. Maestrias: armas do equipamento primeiro, todas com proficiência
{
  const { p, d } = criar('guerreiro', 1, { inv: ['a:espada-longa', 'a:arco-longo'] });
  const s = d.escolhasLista.find(x => x.def.tipo === 'maestria');
  const ops = D.opcoes(p, s, d);
  conf('maestria: equipamento primeiro', ops[0].grupo === 'Armas do seu equipamento' && ops[1].grupo === 'Armas do seu equipamento', ops.slice(0, 3).map(o => o.n + '/' + o.grupo));
  conf('maestria: guerreiro sem bloqueios por proficiência', !ops.some(o => o.off === 'Sem proficiência com esta arma'));
}
// 10. Monge 14 e Resiliente: fontes de proficiência
{
  const { d } = criar('monge', 14, { base: { des: 16, sab: 14 } });
  conf('monge 14: proficiente em todos os TR', D.ATR_ID.every(a => d.salv[a].prof), D.ATR_ID.map(a => d.salv[a].prof));
  conf('fonte nomeada (Sobrevivente)', d.salv.car.fontes.some(f => /Sobrevivente/.test(f)), d.salv.car.fontes);
}
{ // Complexidade das classes (Livro do Jogador 2024, tabela Class Overview, p. 33)
  const esperado = { barbaro: 'Média', bardo: 'Alta', clerigo: 'Média', druida: 'Alta', guerreiro: 'Baixa', monge: 'Alta', paladino: 'Média', patrulheiro: 'Média', ladino: 'Baixa', feiticeiro: 'Alta', bruxo: 'Alta', mago: 'Média' };
  Object.keys(esperado).forEach(id => conf('complexidade ' + id, D.CLS[id].cx === esperado[id], D.CLS[id].cx));
}
console.log(ok + ' verificações OK' + (falhas ? ', ' + falhas + ' FALHAS' : ''));
process.exitCode = falhas ? 1 : 0;
