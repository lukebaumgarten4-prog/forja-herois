/* Teste de fumaça do motor: cria personagens de todas as classes e subclasses, sobe até o nível 20 escolhendo
   automaticamente, e confere se nada quebra e se as pendências somem. Também confere multiclasse e a limpeza
   de fichas estragadas. Rodar dentro da pasta forja-herois:   node testes/motor.test.js   (--detalhes mostra cada classe) */
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = path.join(__dirname, '..', 'js');
const DETALHES = process.argv.includes('--detalhes');
const ctx = { window: {}, console };
vm.createContext(ctx);
['regras.js', 'origens.js', 'classes.js', 'magias.js', 'motor.js'].forEach(f => {
  vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
});
const D = ctx.window.DND;
const arr = D.arr;
let erros = 0;
function preencher(p) {
  for (let volta = 0; volta < 200; volta++) {
    const d = D.derivar(p);
    if (!d.pend.length) return d;
    d.pend.slice(0, 1).forEach(({ s, e }) => {
      if (e) {
        const m = p.magias[e.cls] = p.magias[e.cls] || { truques: [], prep: [], grim: [] };
        const tr = D.magiasDaClasse(e, true).map(x => x.id);
        m.truques = tr.slice(0, e.truques);
        const lv = D.magiasDaClasse(e, false).map(x => x.id);
        if (e.grimorio) { m.grim = lv.slice(0, e.grimMax); m.prep = m.grim.slice(0, e.prep); }
        else m.prep = lv.slice(0, e.prep);
        return;
      }
      const def = s.def;
      const ops = D.opcoes(p, s, d).filter(o => !o.off);
      if (def.tipo === 'talento' || def.tipo === 'dadiva') {
        const prim = D.PRIORIDADE[p.niveis[0].c][0];
        if (def.tipo === 'dadiva') { const o = ops.find(x => x.tal.cat === 'dadiva'); p.esc[s.key] = { id: o.id, atr: o.tal.atr[0] }; }
        else p.esc[s.key] = { id: 'asi', asi: { [prim]: 2 } };
        return;
      }
      if (!D.multipla(def)) { if (ops[0]) p.esc[s.key] = ops[0].id; else { console.log('SEM OPCOES', s.key); erros++; } return; }
      const q = D.qtdDe(def, d);
      const atuais = arr(p.esc[s.key]).filter(x => ops.some(o => o.id === x));
      const novos = ops.map(o => o.id).filter(x => !atuais.includes(x));
      p.esc[s.key] = atuais.concat(novos).slice(0, q);
      if (p.esc[s.key].length < q) { console.log('POUCAS OPCOES', s.key, p.esc[s.key].length, '/', q); erros++; }
    });
  }
  return D.derivar(p);
}
const especies = D.ESPECIES.map(e => e.id), ants = D.ANTECEDENTES.map(a => a.id);
D.CLASSES.forEach((c, ci) => {
  c.subs.forEach((sub, si) => {
    const p = D.novo();
    p.nome = 'Teste ' + c.n;
    p.especie = especies[(ci + si) % especies.length];
    p.antecedente = ants[(ci * 3 + si) % ants.length];
    p.niveis = [{ c: c.id, pv: c.dv, modo: 'max' }];
    p.metodo = 'compra';
    D.sugerirAtributos(p); D.sugerirBonus(p);
    p.esc[c.id + '.sub'] = sub.id;
    let d;
    try {
      d = preencher(p);
      for (let n = 2; n <= 20; n++) {
        p.niveis.push({ c: c.id, pv: Math.floor(c.dv / 2) + 1, modo: 'media' });
        if (n === 3) p.esc[c.id + '.sub'] = sub.id;
        d = preencher(p);
      }
      const eq = D.montarEquipamento(p); p.inv = eq.inv; p.po = eq.po; D.vestirMelhor(p);
      d = D.derivar(p);
      if (d.pend.length) { erros++; console.log('PENDENTE', c.id, sub.id, d.pend.map(x => x.s ? x.s.key + ':' + JSON.stringify(x.st) : 'magia ' + x.magia + JSON.stringify(x.st))); }
      if (DETALHES && ci < 12 && si === 0) console.log(c.n.padEnd(11), sub.n.padEnd(28), 'nv', d.nivel, 'PV', d.pvMax, 'CA', d.ca, 'Ini', d.iniciativa, 'Desl', d.desloc, 'slots', JSON.stringify(d.slots), d.pacto ? 'pacto ' + JSON.stringify(d.pacto) : '', 'atr', JSON.stringify(d.atr), 'carac', d.carac.length, 'tal', d.talentos.length, 'magExtra', d.magiasExtra.length);
    } catch (e) { erros++; console.log('ERRO', c.id, sub.id, e.stack); }
  });
});
// multiclasse: guerreiro 2 / mago 3
const p = D.novo(); p.especie = 'humano'; p.antecedente = 'soldado'; p.niveis = [{ c: 'guerreiro', pv: 10 }]; D.sugerirAtributos(p); D.sugerirBonus(p);
p.base.int = 14; preencher(p);
p.niveis.push({ c: 'guerreiro', pv: 6 }); preencher(p);
let d = D.derivar(p);
const conferir = (nome, cond, info) => { if (!cond) { erros++; console.log('FALHOU', nome, info === undefined ? '' : JSON.stringify(info)); } };
conferir('Int 14 libera multiclasse em mago', D.podeMulticlasse(d, 'mago').length === 0, D.podeMulticlasse(d, 'mago'));
conferir('clérigo pede Sabedoria 13', D.podeMulticlasse(d, 'clerigo').length === 1 && /Sabedoria 13/.test(D.podeMulticlasse(d, 'clerigo')[0]), D.podeMulticlasse(d, 'clerigo'));
p.base.int = 13; d = D.derivar(p);
conferir('Int 13 ainda libera mago', d.atr.int === 13 && D.podeMulticlasse(d, 'mago').length === 0, [d.atr.int, D.podeMulticlasse(d, 'mago')]);
p.niveis.push({ c: 'mago', pv: 4 }, { c: 'mago', pv: 4 }, { c: 'mago', pv: 4 }); p.esc['mago.sub'] = 'evocador'; d = preencher(p);
/* Guerreiro 2 / Mago 3 (regras 2024): nível 5, bônus +3, espaços de conjurador multiclasse nível 3 = 4 de 1º e 2 de 2º;
   Mago 3 tem 3 truques e 6 magias preparadas, até o 2º círculo; os TR são os da primeira classe (Força e Constituição). */
const mago = d.conj.find(e => e.nome === 'Mago');
conferir('G2/M3 nível e bônus', d.nivel === 5 && d.bp === 3, [d.nivel, d.bp]);
conferir('G2/M3 espaços de magia', JSON.stringify(d.slots) === '[4,2]', d.slots);
conferir('G2/M3 magias do mago', !!mago && mago.maxNv === 2 && mago.prep === 6 && mago.truques === 3, mago && [mago.maxNv, mago.prep, mago.truques]);
conferir('G2/M3 TR da primeira classe', Object.keys(d.salvSrc).sort().join(',') === 'con,for', Object.keys(d.salvSrc));
conferir('G2/M3 sem pendências', d.pend.length === 0, d.pend.length);
const eq = D.montarEquipamento(p);
conferir('equipamento inicial montado', eq.inv.length > 0 && eq.po >= 0, [eq.inv.length, eq.po]);
if (DETALHES) console.log('equip', eq.inv.map(i => i.n + (i.q > 1 ? ' x' + i.q : '')).join(', '), 'PO', eq.po);
// normalização de lixo
const lixo = D.normalizar({ id: '"><img>', nome: 42, niveis: [{ c: 'xx' }, { c: 'mago', pv: 99 }], esc: { a: { id: 'x', atr: 'zz' } }, inv: [{ k: 'a', id: 'nao-existe', n: '<b>' }], base: { for: 99 } });
conferir('ficha estragada: id trocado', lixo.id !== '"><img>', lixo.id);
conferir('ficha estragada: classe inexistente sai e PV do d6 limitado', JSON.stringify(lixo.niveis) === '[{"c":"mago","pv":6,"modo":"media"}]', lixo.niveis);
conferir('ficha estragada: item desconhecido vira item livre', JSON.stringify(lixo.inv) === '[{"k":"x","n":"<b>","q":1}]', lixo.inv);
conferir('ficha estragada: atributo absurdo volta ao padrão', lixo.base.for === 8, lixo.base.for);
console.log(erros ? 'FALHAS: ' + erros : 'TUDO OK: todas as classes e subclasses do 1 ao 20, multiclasse e limpeza de fichas');
process.exitCode = erros ? 1 : 0;
