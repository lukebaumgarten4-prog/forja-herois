/* Apoio dos testes do guia da ficha de papel e do grimório (não é um teste: o rodar.js só roda *.test.js).
   Carrega o motor do app num contexto separado, na ordem do index.html, e monta fichas de exemplo. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const RAIZ = path.join(__dirname, '..');

function carregar(extras) {
  const ctx = { window: {}, console };
  ctx.window.window = ctx.window;
  vm.createContext(ctx);
  ['regras.js', 'origens.js', 'classes.js', 'magias.js', 'motor.js'].concat(extras || []).forEach(f =>
    vm.runInContext(fs.readFileSync(path.join(RAIZ, 'js', f), 'utf8'), ctx, { filename: 'js/' + f }));
  return ctx.window.DND;
}

/* Resolve as escolhas pendentes com a primeira opção possível (como em testes/regras.test.js). */
function preencher(D, p) {
  const arr = D.arr;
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

/* criar(D, 'mago', 3, { especie, ant, base, esc, inv, veste, magias, niveis: ['paladino', 'bruxo', ...] }) */
function criar(D, cls, nivel, o) {
  o = o || {};
  const p = D.novo();
  p.nome = o.nome || 'Teste';
  p.especie = o.especie || 'anao'; p.antecedente = o.ant || 'soldado';
  p.metodo = 'array';
  p.base = Object.assign({ for: 10, des: 10, con: 10, int: 10, sab: 10, car: 10 }, o.base || {});
  p.bonusAnt = {};
  p.niveis = (o.niveis || Array.from({ length: nivel }, () => cls)).map(c => ({ c, pv: 0 }));
  if (o.sub) p.esc[cls + '.sub'] = o.sub;
  Object.assign(p.esc, o.esc || {});
  p.inv = (o.inv || []).map(s => D.itemDe(s, p));
  p.veste = o.veste || { arm: '', esc: false };
  if (o.po != null) p.po = o.po;
  if (o.magias) p.magias = o.magias;
  const d = preencher(D, p);
  return { p, d };
}

/* As fichas reais exportadas pelo app (testes/fichas), normalizadas como no importar. */
const fixture = (D, nome) => D.normalizar(JSON.parse(fs.readFileSync(path.join(__dirname, 'fichas', nome), 'utf8')).fichas[0]);

/* Mini-arcabouço de testes, igual ao dos outros arquivos. */
function placar() {
  let ok = 0, falhas = 0;
  return {
    teste(nome, fn) {
      try { fn(); ok++; console.log('  ok      ' + nome); }
      catch (e) { falhas++; console.log('  FALHOU  ' + nome + '\n          ' + e.message); }
    },
    fim() {
      console.log('\n' + ok + ' ok, ' + falhas + ' falha(s).');
      process.exitCode = falhas ? 1 : 0;
    }
  };
}
function igual(atual, esperado, msg) {
  const a = JSON.stringify(atual), b = JSON.stringify(esperado);
  if (a !== b) throw new Error((msg ? msg + ': ' : '') + 'esperava ' + b + ', veio ' + a);
}
function contem(txt, trecho) { if (!String(txt).includes(trecho)) throw new Error('esperava "' + trecho + '" em: ' + txt); }
function verdade(cond, msg) { if (!cond) throw new Error(msg || 'condição falsa'); }

module.exports = { carregar, criar, fixture, placar, igual, contem, verdade };
