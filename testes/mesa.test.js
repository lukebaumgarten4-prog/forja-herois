/* Testes do Painel do Mestre.
   - js/mesa.js: dados da mesa, combate, dados (rolagens) e importação do Grimório de Heróis.
   - js/armazem.js: fichas e mesas guardadas lado a lado, com um banco de mentira no lugar da
     conta do Claude (mesma forma de chamar: collection/doc/set/delete/onSnapshot).
   Rodar dentro da pasta forja-herois:   node testes/mesa.test.js */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const RAIZ = path.join(__dirname, '..');
const ler = f => fs.readFileSync(path.join(RAIZ, 'js', f), 'utf8');
const MOTOR = ['regras.js', 'origens.js', 'classes.js', 'magias.js', 'motor.js', 'mesa.js'];

function contexto(extra) {
  const ctx = Object.assign({ window: {}, console, TextEncoder, TextDecoder, setTimeout, clearTimeout }, extra || {});
  ctx.window.window = ctx.window;
  vm.createContext(ctx);
  MOTOR.forEach(f => vm.runInContext(ler(f), ctx, { filename: 'js/' + f }));
  return ctx;
}
const D = contexto().window.DND;
const M = D.mesa;

const bruta = nome => JSON.parse(fs.readFileSync(path.join(__dirname, 'fichas', nome), 'utf8')).fichas[0];
const ficha = (nome, mudar) => { const o = bruta(nome); if (mudar) mudar(o); return D.normalizar(o); };
/* dado de mentira: devolve os valores na ordem (e repete) */
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };
const clone = o => JSON.parse(JSON.stringify(o));
const congelar = o => { if (o && typeof o === 'object') { Object.values(o).forEach(congelar); Object.freeze(o); } return o; };
const esperar = ms => new Promise(r => setTimeout(r, ms));

const fila = [];
const grupo = nome => fila.push({ grupo: nome });
const teste = (nome, fn) => fila.push({ nome, fn });
function igual(atual, esperado, msg) {
  const a = JSON.stringify(atual), b = JSON.stringify(esperado);
  if (a !== b) throw new Error((msg ? msg + ': ' : '') + 'esperava ' + b + ', veio ' + a);
}
function certo(v, msg) { if (!v) throw new Error(msg); }
function erroCom(fn, trecho) {
  try { fn(); } catch (e) { if (!String(e.message).includes(trecho)) throw new Error('mensagem errada: ' + e.message); return; }
  throw new Error('esperava erro com "' + trecho + '"');
}

/* mesa de exemplo com um pouco de tudo */
function exemplo() {
  const m = M.nova('Sombras de Baróvia');
  const j1 = Object.assign(M.novoJogador(), { nome: 'Algor', ca: 15, pv: 20, pvMax: 24, ini: 2 });
  const j2 = Object.assign(M.novoJogador(), { nome: 'Brisa', ca: 13, pv: 9, pvMax: 9, ini: 4, vantIni: true });
  m.jogadores.push(j1, j2);
  m.npcs.push(Object.assign(M.novoNpc(), { nome: 'Ismark', atitude: 'aliado' }));
  m.missoes.push(Object.assign(M.novaMissao(), { titulo: 'Levar a carta', status: 'ativa' }));
  m.sessoes.push(Object.assign(M.novaSessao(), { titulo: 'Chegada', resumo: 'Névoa por todo lado.' }));
  return M.normalizar(m);
}

/* campanha como o Grimório de Heróis exporta (campos em inglês) */
const GRIMORIO = {
  id: 'Abc_def-123', name: 'A Maldição de Strahd', system: 'D&D 5e', setting: 'Baróvia', pitch: 'Névoa e um conde.', nextSession: 'Sábado, 20h', notes: 'Strahd é o vilão.',
  createdAt: 1764000000000, updatedAt: 1764500000000,
  players: [{ id: 'pl1', charId: 'ch1', name: 'Ireena', player: 'Ana', cls: 'Clériga 5', ac: 16, hpCur: 30, hpMax: 38, pp: 14, initMod: 1, notes: 'Mordida no pescoço' }],
  npcs: [{ id: 'np1', name: 'Ismark', role: 'Burgomestre', place: 'Vallaki', attitude: 'aliado', desc: 'Alto e cansado' }],
  quests: [{ id: 'q1', title: 'Levar Ireena', status: 'concluida', reward: '100 PO', desc: 'Até Vallaki' }],
  sessions: [{ id: 's1', title: 'Chegada', date: '01/12/2026', log: 'A névoa fechou a estrada.' }],
  encounter: { round: 3, turn: 1, list: [
    { id: 'e1', playerId: 'pl1', charId: 'ch1', kind: 'pc', name: 'Ireena', init: 15, initMod: 1, ac: 16, hp: 30, hpMax: 38, conds: ['Exausto', 'Concentrando'] },
    { id: 'e2', mobId: 'mob1', kind: 'mob', name: 'Lobo 1', init: 12, initMod: 2, ac: 13, hp: 0, hpMax: 11, conds: [] }] }
};

/* ---------------------------------------------------------------- */
grupo('Mesa: dados sempre arrumados');

teste('Lixo vira mesa vazia válida', () => {
  for (const x of [null, undefined, 'texto', 42, [1, 2], { jogadores: 'x', combate: [] }]) {
    const m = M.normalizar(x);
    certo(/^[A-Za-z0-9_-]+$/.test(m.id), 'id ruim');
    igual([m.jogadores, m.npcs, m.missoes, m.sessoes, m.combate], [[], [], [], [], { rodada: 1, turno: 0, lista: [] }]);
  }
});
teste('Limites de texto, quantidade e números', () => {
  const m = M.normalizar({
    nome: 'x'.repeat(500), notas: 'n'.repeat(50000),
    jogadores: Array.from({ length: 60 }, (_, i) => ({ nome: 'J' + i, ca: 500, pv: -5, pvMax: '12', ini: 'abc', pp: 7.6 })),
    combate: { rodada: -3, turno: 99, lista: [{ nome: 'Lobo', ini: '13', pv: 4, pvMax: 11, conds: ['Caído', 'Caído', 3, ''] }] }
  });
  igual([m.nome.length, m.notas.length, m.jogadores.length], [80, 20000, 40]);
  const j = m.jogadores[0];
  igual([j.ca, j.pv, j.pvMax, j.ini, j.pp], [99, 0, 12, 0, 8]);
  igual([m.combate.rodada, m.combate.turno, m.combate.lista[0].ini, m.combate.lista[0].conds], [1, 0, 13, ['Caído', '3']]);
});
teste('Ids repetidos ou estranhos ganham id novo', () => {
  const m = M.normalizar({ npcs: [{ id: 'a', nome: '1' }, { id: 'a', nome: '2' }, { id: '../x', nome: '3' }, { id: '__proto__', nome: '4' }] });
  const ids = m.npcs.map(n => n.id);
  igual(ids[0], 'a');
  certo(new Set(ids).size === 4, 'ids repetidos: ' + ids);
  certo(ids.every(id => /^[A-Za-z0-9_-]{1,64}$/.test(id)), 'id inválido: ' + ids);
});
teste('Combate só liga a jogador que existe', () => {
  const m = M.normalizar({ jogadores: [{ id: 'j1', nome: 'A' }], combate: { lista: [{ nome: 'A', jogadorId: 'j1' }, { nome: 'B', jogadorId: 'sumiu' }] } });
  igual(m.combate.lista.map(e => e.jogadorId), ['j1', '']);
});
teste('Arrumar duas vezes dá o mesmo resultado', () => {
  const m = exemplo();
  igual(M.normalizar(clone(m)), m);
});
teste('Lê dado congelado (como chega da conta) sem mexer nele', () => {
  const m = congelar(clone(exemplo()));
  const antes = JSON.stringify(m);
  const n = M.normalizar(m);
  n.jogadores[0].pv = 1;
  igual(JSON.stringify(m), antes);
});
teste('Nomes de propriedades do JavaScript não quebram nada', () => {
  const nomes = ['__proto__', 'constructor', 'prototype', 'toString', 'hasOwnProperty', 'valueOf'];
  for (const n of nomes) {
    const o = { id: n, nome: n, sistema: n, jogadores: [{ id: n, fichaId: n, nome: n, ca: n }], npcs: [{ id: n, atitude: n }],
      missoes: [{ id: n, status: n }], sessoes: [{ id: n }], combate: { rodada: n, turno: n, lista: [{ id: n, tipo: n, jogadorId: n, conds: [n] }] } };
    const m = M.normalizar(JSON.parse(JSON.stringify(o)));
    igual([m.npcs[0].atitude, m.missoes[0].status, m.combate.lista[0].tipo], ['neutro', 'ativa', 'criatura']);
    certo(JSON.stringify(M.normalizar(clone(m))) === JSON.stringify(m), 'não é estável com ' + n);
  }
  certo(({}).nome === undefined && ({}).ca === undefined, 'poluiu o Object.prototype');
});

/* ---------------------------------------------------------------- */
grupo('Importar e exportar');

teste('Mesa do Grimório vira mesa da Forja', () => {
  const [m] = M.importar(JSON.stringify(GRIMORIO));
  igual([m.id, m.nome, m.sistema, m.cenario, m.proxima, m.premissa, m.notas], ['Abc_def-123', 'A Maldição de Strahd', 'D&D 5e', 'Baróvia', 'Sábado, 20h', 'Névoa e um conde.', 'Strahd é o vilão.']);
  igual(m.criado, new Date(1764000000000).toISOString());
  const j = m.jogadores[0];
  igual([j.id, j.nome, j.jogador, j.classe, j.ca, j.pv, j.pvMax, j.pp, j.ini, j.notas, j.fichaId], ['pl1', 'Ireena', 'Ana', 'Clériga 5', 16, 30, 38, 14, 1, 'Mordida no pescoço', '']);
  igual(m.npcs[0], { id: 'np1', nome: 'Ismark', papel: 'Burgomestre', local: 'Vallaki', atitude: 'aliado', desc: 'Alto e cansado' });
  igual(m.missoes[0], { id: 'q1', titulo: 'Levar Ireena', status: 'concluida', recompensa: '100 PO', desc: 'Até Vallaki' });
  igual(m.sessoes[0], { id: 's1', titulo: 'Chegada', data: '01/12/2026', resumo: 'A névoa fechou a estrada.' });
  igual([m.combate.rodada, m.combate.turno], [3, 1]);
  const [e1, e2] = m.combate.lista;
  igual([e1.tipo, e1.jogadorId, e1.ini, e1.mod, e1.conds], ['pj', 'pl1', 15, 1, ['Exaustão 1', 'Concentração']]);
  igual([e2.tipo, e2.nome, e2.pv, e2.pvMax], ['criatura', 'Lobo 1', 0, 11]);
});
teste('Backup completo do Grimório: entram só as mesas', () => {
  const outra = Object.assign(clone(GRIMORIO), { id: 'outra', name: 'Tormenta' });
  const backup = { characters: [{ id: 'c' }], templates: [], campaigns: [GRIMORIO, outra], bestiary: [] };
  igual(M.importar(JSON.stringify(backup)).map(m => m.nome), ['A Maldição de Strahd', 'Tormenta']);
  igual(M.importar(JSON.stringify({ state: backup })).length, 2);
});
teste('Exportar e importar devolve a mesma mesa', () => {
  const m = exemplo();
  M.adicionarGrupo(m);
  M.adicionarCondicao(m.combate.lista[0], 'Envenenado');
  igual(M.importar(M.exportar(m))[0], m);
  igual(JSON.parse(M.exportar(m)).formato, 'forja-de-herois-mesa');
});
teste('Lista de mesas e mesa pura também entram', () => {
  const a = exemplo(), b = exemplo();
  igual(M.importar(JSON.stringify([a, b])).length, 2);
  igual(M.importar(JSON.stringify(a))[0].nome, a.nome);
});
teste('Mensagens claras quando não é mesa', () => {
  erroCom(() => M.importar('{ isso não é json'), 'não é um JSON válido');
  erroCom(() => M.importar(JSON.stringify({ formato: 'forja-de-herois', versao: 1, fichas: [bruta('algor.json')] })), 'ficha de personagem');
  erroCom(() => M.importar(JSON.stringify({ characters: [], templates: [] })), 'backup do Grimório não tem nenhuma mesa');
  erroCom(() => M.importar('{}'), 'Não encontrei nenhuma mesa');
  erroCom(() => M.importar('[1, "a", null]'), 'Não encontrei nenhuma mesa');
});

/* ---------------------------------------------------------------- */
grupo('Fichas da Forja como jogadores');

teste('Números vêm do motor da ficha', () => {
  for (const nome of ['algor.json', 'barbaro.json']) {
    const p = ficha(nome), d = D.derivar(p), j = M.jogadorDeFicha(p);
    igual([j.fichaId, j.nome, j.ca, j.pvMax, j.pp, j.ini, j.vantIni], [p.id, p.nome, d.ca, d.pvMax, d.percPassiva, d.iniciativa, d.iniVant.length > 0], nome);
    certo(j.classe.includes(d.classes[0].c.n), 'classe faltando: ' + j.classe);
  }
});
teste('PV atuais da ficha ficam entre 0 e o máximo', () => {
  const max = D.derivar(ficha('algor.json')).pvMax;
  igual(M.deFicha(ficha('algor.json', o => { o.pvAtual = null; })).pv, max);
  igual(M.deFicha(ficha('algor.json', o => { o.pvAtual = -3; })).pv, 0);
  igual(M.deFicha(ficha('algor.json', o => { o.pvAtual = 999; })).pv, max);
  igual(M.deFicha(ficha('algor.json', o => { o.pvAtual = 5; })).pv, 5);
});
teste('Atualizar da ficha mantém as notas do mestre e o combate acompanha', () => {
  const m = exemplo(), p = ficha('algor.json');
  const j = m.jogadores[0];
  j.notas = 'Segredo'; j.jogador = 'Lu'; j.fichaId = p.id;
  M.adicionarGrupo(m);
  certo(M.sincronizar(j, Object.assign(clone(p), { jogador: '' })), 'não sincronizou');
  M.espelhar(m, j);
  const d = D.derivar(p), e = m.combate.lista.find(x => x.jogadorId === j.id);
  igual([j.notas, j.jogador, j.ca, j.pvMax], ['Segredo', 'Lu', d.ca, d.pvMax]);
  igual([e.ca, e.pvMax, e.mod, e.fichaId], [d.ca, d.pvMax, d.iniciativa, p.id]);
});
teste('Ficha que o motor não consegue ler não entra', () => {
  igual(M.deFicha({ niveis: 'quebrado' }), null);
});

/* ---------------------------------------------------------------- */
grupo('Combate');

const montar = () => {
  const m = M.nova('Teste');
  [['A', 10, 1], ['B', 15, 0], ['C', 10, 3], ['D', 5, 0]].forEach(([nome, ini, mod]) => m.combate.lista.push({ id: 'c' + nome, tipo: 'criatura', nome, ini, mod, vant: false, ca: 12, pv: 10, pvMax: 10, conds: [], jogadorId: '', fichaId: '' }));
  return m;
};
const nomes = m => m.combate.lista.map(e => e.nome).join('');
teste('Ordena por iniciativa e desempata pelo modificador', () => {
  const m = montar();
  M.ordenar(m);
  igual([nomes(m), m.combate.turno], ['BCAD', 0]);
});
teste('Quem está na vez continua na vez depois de reordenar', () => {
  const m = montar();
  M.ordenar(m);
  M.proximoTurno(m); M.proximoTurno(m);           /* vez de A */
  igual(m.combate.lista[m.combate.turno].nome, 'A');
  m.combate.lista.find(e => e.nome === 'D').ini = 20;
  M.ordenar(m);
  igual([nomes(m), m.combate.lista[m.combate.turno].nome], ['DBCA', 'A']);
});
teste('Antes do combate andar, a vez fica com o primeiro', () => {
  const m = montar();
  M.ordenar(m);
  m.combate.lista.find(e => e.nome === 'D').ini = 30;
  M.ordenar(m);
  igual(m.combate.lista[m.combate.turno].nome, 'D');
});
teste('Próximo turno dá a volta e conta a rodada; voltar desfaz', () => {
  const m = montar();
  M.ordenar(m);
  for (let i = 0; i < 4; i++) M.proximoTurno(m);
  igual([m.combate.rodada, m.combate.turno], [2, 0]);
  M.turnoAnterior(m);
  igual([m.combate.rodada, m.combate.turno], [1, 3]);
  M.turnoAnterior(m); M.turnoAnterior(m); M.turnoAnterior(m); M.turnoAnterior(m);
  igual([m.combate.rodada, m.combate.turno], [1, 0]);
});
teste('Dano e cura ficam entre 0 e o máximo, e o jogador acompanha', () => {
  const m = exemplo();
  M.adicionarGrupo(m);
  const j = m.jogadores[0], e = m.combate.lista.find(x => x.jogadorId === j.id);
  M.alterarPV(m, e.id, -7);
  igual([e.pv, j.pv], [13, 13]);
  M.alterarPV(m, e.id, -50);
  igual([e.pv, j.pv], [0, 0]);
  M.alterarPVJogador(m, j.id, 100);
  igual([e.pv, j.pv], [24, 24]);
  e.pv = 30;                                          /* mestre digitou acima do máximo */
  M.alterarPV(m, e.id, 2);
  igual(e.pv, 30, 'cura não pode baixar os PV');
});
teste('Iniciativa com vantagem rola dois d20 e fica com o maior', () => {
  igual(M.rolarIniciativa(3, true, seq(4, 17)), { total: 20, dados: [4, 17], dado: 17, mod: 3 });
  igual(M.rolarIniciativa(-1, false, seq(12)), { total: 11, dados: [12], dado: 12, mod: -1 });
});
teste('Rolar todas usa modificador e vantagem, ordena e volta a vez para o primeiro', () => {
  const m = exemplo();
  M.adicionarGrupo(m);
  m.combate.turno = 1;
  M.rolarTodas(m, seq(10, 3, 15));                    /* Brisa (vantagem): max(10, 3) + 4; Algor: 15 + 2 */
  igual([m.combate.lista.map(e => e.nome + e.ini).join(' '), m.combate.turno], ['Algor17 Brisa14', 0]);
});
teste('Adicionar grupo põe só quem ainda não está', () => {
  const m = exemplo();
  igual(M.adicionarGrupo(m), 2);
  igual(M.adicionarGrupo(m), 0);
  m.jogadores.push(Object.assign(M.novoJogador(), { nome: 'Cora' }));
  igual(M.adicionarGrupo(m), 1);
  const cora = m.combate.lista.find(e => e.nome === 'Cora');
  igual([cora.tipo, cora.pv, cora.pvMax], ['pj', 10, 10]);
});
teste('Criaturas: numeração continua e modos de iniciativa', () => {
  const m = M.nova('T');
  let novos = M.adicionarCriaturas(m, { nome: 'Goblin', qtd: 3, ca: 15, pv: 7, mod: 2, modo: 'cada' }, seq(5, 10, 15));
  igual(novos.map(e => e.nome + ':' + e.ini), ['Goblin 1:7', 'Goblin 2:12', 'Goblin 3:17']);
  novos = M.adicionarCriaturas(m, { nome: 'goblin', qtd: 2, modo: 'grupo', mod: 2 }, seq(9));
  igual(novos.map(e => e.nome + ':' + e.ini), ['goblin 4:11', 'goblin 5:11']);
  novos = M.adicionarCriaturas(m, { nome: 'Ogro', qtd: 1, modo: 'zerada' }, seq(20));
  igual(novos.map(e => e.nome + ':' + e.ini), ['Ogro:0']);
  igual(M.adicionarCriaturas(m, { nome: 'Ogro', qtd: 1, modo: 'zerada' })[0].nome, 'Ogro 2');
});
teste('Criaturas: PV pela fórmula, fórmula ruim e limite do combate', () => {
  const m = M.nova('T');
  const novos = M.adicionarCriaturas(m, { nome: 'Lobo', qtd: 2, pv: 11, formula: '2d8+2', rolarPV: true, modo: 'zerada' }, seq(1, 1, 8, 8));
  igual(novos.map(e => e.pv + '/' + e.pvMax), ['4/4', '18/18']);
  igual(M.adicionarCriaturas(m, { nome: 'Lobo', qtd: 1, formula: '2d8+', rolarPV: true }), null);
  for (let i = 0; i < 5; i++) M.adicionarCriaturas(m, { nome: 'Rato', qtd: 20, modo: 'zerada' });
  igual(m.combate.lista.length, M.LIM.combate);
  igual(M.adicionarCriaturas(m, { nome: 'Rato', qtd: 3 }).length, 0);
  igual(M.adicionarAvulso(m, { nome: 'X' }), null);
});
teste('Tirar do combate não muda de quem é a vez', () => {
  const m = montar();
  M.ordenar(m);                                       /* B C A D */
  M.proximoTurno(m); M.proximoTurno(m);               /* vez de A */
  M.removerEntrada(m, 'cB');
  igual(m.combate.lista[m.combate.turno].nome, 'A');
  M.removerEntrada(m, 'cA');                          /* sai quem estava na vez: passa para o próximo */
  igual(m.combate.lista[m.combate.turno].nome, 'D');
  M.removerEntrada(m, 'cD');                          /* era o último: volta ao topo */
  igual([nomes(m), m.combate.turno], ['C', 0]);
});
teste('Avulso entra com os números do diálogo', () => {
  const m = M.nova('T');
  const e = M.adicionarAvulso(m, { nome: ' Armadilha ', ini: '14', ca: '', pv: '0', tipo: 'npc' });
  igual([e.nome, e.ini, e.ca, e.pv, e.pvMax, e.tipo], ['Armadilha', 14, 12, 1, 1, 'npc']);
});
teste('Tirar jogador da mesa solta a linha do combate', () => {
  const m = exemplo();
  M.adicionarGrupo(m);
  const id = m.jogadores[0].id;
  M.removerJogador(m, id);
  igual([m.jogadores.length, m.combate.lista.length, m.combate.lista.some(e => e.jogadorId === id)], [1, 2, false]);
});

/* ---------------------------------------------------------------- */
grupo('Condições (2024)');

teste('Lista: as 15 condições do livro mais Concentração', () => {
  const l = M.condicoes();
  igual(l.length, 16);
  certo(l.includes('Exaustão') && l.includes('Caído') && l[15] === 'Concentração', l.join(', '));
});
teste('Exaustão sobe de 1 em 1 até 6 e desce um nível por clique', () => {
  const e = { conds: [] };
  for (let i = 0; i < 6; i++) certo(M.adicionarCondicao(e, 'Exaustão'), 'não subiu no ' + (i + 1));
  igual(e.conds, ['Exaustão 6']);
  certo(!M.adicionarCondicao(e, 'exaustão'), 'passou de 6');
  M.removerCondicao(e, 'Exaustão 6');
  igual(e.conds, ['Exaustão 5']);
  e.conds = ['Exaustão 1'];
  M.removerCondicao(e, 'Exaustão 1');
  igual(e.conds, []);
});
teste('Exaustão explica o efeito de 2024', () => {
  igual(M.infoCondicao('Exaustão 2'), 'Exaustão 2: −4 nos testes de d20 e deslocamento −3 m. Um descanso longo tira 1 nível.');
  igual(M.infoCondicao('Exaustão 3'), 'Exaustão 3: −6 nos testes de d20 e deslocamento −4,5 m. Um descanso longo tira 1 nível.');
  igual(M.infoCondicao('Exaustão 6'), 'Exaustão 6: a criatura morre.');
});
teste('Sem condição repetida e com limite', () => {
  const e = { conds: [] };
  certo(M.adicionarCondicao(e, 'Caído'), 'não pôs');
  certo(!M.adicionarCondicao(e, 'caído '), 'repetiu');
  certo(!M.adicionarCondicao(e, '   '), 'pôs vazio');
  for (let i = 0; i < 20; i++) M.adicionarCondicao(e, 'Efeito ' + i);
  igual(e.conds.length, M.LIM.conds);
});

/* ---------------------------------------------------------------- */
grupo('Rolagem de dados');

teste('Expressões comuns', () => {
  igual(M.rolar('2d6+3', seq(4, 5)).total, 12);
  igual(M.rolar('1d20', seq(13)).total, 13);
  igual(M.rolar('4d6kh3', seq(1, 6, 3, 5)).total, 14);
  igual(M.rolar('2d20kl1', seq(18, 7)).total, 7);
  igual(M.rolar('2d8 − 1', seq(3, 4)).total, 6);
  igual(M.rolar('d4', seq(2)).total, 2);
  igual(M.rolar('2d6+3', seq(4, 5)).detalhe, '2d6 [4, 5] + 3');
});
teste('Expressões inválidas', () => {
  for (const x of ['', 'abc', '2d6+', 'd', '1d6++2', '2x6', '3d6+3d6'.repeat(20), '200d6+200d6+200d6']) igual(M.rolar(x, seq(1)), null, x);
});
teste('Dado ruim não sai do intervalo', () => {
  igual(M.rolar('3d6', seq(0, 99, NaN)).total, 1 + 6 + 1);
  igual(M.rolar('1d1', seq(5)).total, 2, 'd1 vira d2');
});

/* ---------------------------------------------------------------- */
grupo('Armazenamento: fichas e mesas lado a lado');

/* banco de mentira com as mesmas chamadas do banco do Claude */
function bancoFalso(uid) {
  const docs = new Map(), subs = [], log = [];
  let falharProxima = null;
  const colDe = p => p.split('/').slice(0, -1).join('/');
  const entregar = s => {
    const atuais = [...docs].filter(([k]) => colDe(k) === s.col).map(([k, v]) => ({ id: k.split('/').pop(), exists: true, data: () => congelar(clone(v)) }));
    const mudancas = [...s.vistos].filter(id => !atuais.some(d => d.id === id)).map(id => ({ type: 'removed', doc: { id } }));
    s.vistos = new Set(atuais.map(d => d.id));
    s.next({ metadata: { fromCache: false, hasPendingWrites: false }, docs: atuais, docChanges: () => mudancas });
  };
  const avisar = col => subs.filter(s => s.col === col).forEach(s => setTimeout(() => entregar(s), 0));
  const db = {
    collection(p) {
      if (p.split('/').length % 2 === 0) throw new TypeError('caminho de documento');
      return {
        doc: id => ({
          async set(data) {
            if (falharProxima) { const e = falharProxima; falharProxima = null; throw e; }
            log.push('set ' + p + '/' + id); docs.set(p + '/' + id, clone(data)); avisar(p);
          },
          async delete() { log.push('del ' + p + '/' + id); docs.delete(p + '/' + id); avisar(p); }
        }),
        onSnapshot(next) { const s = { col: p, next, vistos: new Set() }; subs.push(s); setTimeout(() => entregar(s), 0); return () => {}; }
      };
    }
  };
  return {
    docs, log,
    falhar(code) { falharProxima = { code }; },
    remoto: { set(caminho, data) { docs.set(caminho, clone(data)); avisar(colDe(caminho)); }, apagar(caminho) { docs.delete(caminho); avisar(colDe(caminho)); } },
    claude: { use: async nome => (nome === 'db' ? db : nome === 'user' ? { id: async () => uid } : null) }
  };
}
/* abre o app (só motor + armazém) com um localStorage e, se quiser, uma conta */
function abrir(guardado, banco) {
  const avisos = [];
  const ctx = contexto();
  const w = ctx.window;
  w.localStorage = { getItem: () => null };
  w.APP = {
    ls: { get: k => (guardado.has(k) ? guardado.get(k) : null), set: (k, v) => { guardado.set(k, v); return true; }, del: k => guardado.delete(k) },
    aviso: (msg, tipo) => avisos.push((tipo ? tipo + ': ' : '') + msg)
  };
  if (banco) w.claude = banco.claude;
  vm.runInContext(ler('armazem.js'), ctx, { filename: 'js/armazem.js' });
  const A = w.APP, chamadas = [];
  A.mesas.ouvir(mudou => chamadas.push(mudou));
  A.armazem.iniciar();
  return { A, avisos, chamadas, D: w.DND };
}

teste('Fora do Claude: mesa fica no navegador, separada das fichas', () => {
  const guardado = new Map();
  let app = abrir(guardado);
  igual([app.A.armazem.estado(), app.A.mesas.estado()], ['local', 'local']);
  const m = app.D.mesa.nova('Local');
  app.A.mesas.salvar(m);
  app.A.armazem.salvar(app.D.normalizar(bruta('algor.json')));
  certo(JSON.parse(guardado.get('forja.mesas.v1'))[m.id], 'mesa não foi para o navegador');
  certo(!JSON.parse(guardado.get('forja.fichas.v1'))[m.id], 'mesa caiu nas fichas');
  app = abrir(guardado);                              /* recarregou a página */
  igual([app.A.mesas.lista().length, app.A.armazem.lista().length, app.A.mesas.obter(m.id).nome], [1, 1, 'Local']);
  igual([app.A.mesas.obter('__proto__'), app.A.armazem.obter('constructor')], [null, null]);
});
teste('No Claude: mesas numa pasta própria da conta, fichas onde sempre estiveram', async () => {
  const banco = bancoFalso('u1'), guardado = new Map();
  const app = abrir(guardado, banco);
  await esperar(30);
  igual([app.A.armazem.estado(), app.A.mesas.estado()], ['nuvem', 'nuvem']);
  const m = app.D.mesa.nova('Na conta'), p = app.D.normalizar(bruta('algor.json'));
  app.A.mesas.salvar(m);
  app.A.armazem.salvar(p);
  await esperar(30);
  certo(banco.docs.has('data/users/u1/forja.mestre/mesas/' + m.id), 'mesa não chegou na conta: ' + banco.log);
  certo(banco.docs.has('data/users/u1/' + p.id), 'ficha não chegou na conta');
  igual([app.A.armazem.lista().length, app.A.mesas.lista().length], [1, 1]);
  certo(guardado.has('forja.mesas.v1.u1'), 'sem cópia no navegador');
});
teste('Mesa criada antes de conectar sobe; apagada em outro aparelho some', async () => {
  const banco = bancoFalso('u1'), guardado = new Map();
  const velha = Object.assign(M.nova('Antiga'), { atualizado: '2026-01-01T00:00:00.000Z' });
  guardado.set('forja.mesas.v1.u1', JSON.stringify({ [velha.id]: velha }));
  const app = abrir(guardado, banco);
  await esperar(30);
  certo(banco.docs.has('data/users/u1/forja.mestre/mesas/' + velha.id), 'não subiu');
  banco.remoto.apagar('data/users/u1/forja.mestre/mesas/' + velha.id);
  await esperar(30);
  igual(app.A.mesas.lista().length, 0);
});
teste('Mudança vinda de outro aparelho avisa a tela; o eco do próprio salvamento não', async () => {
  const banco = bancoFalso('u1');
  const app = abrir(new Map(), banco);
  await esperar(30);
  const m = app.D.mesa.nova('Eco');
  app.A.mesas.salvar(m);
  await esperar(30);
  app.chamadas.length = 0;
  app.A.mesas.salvar(m);                              /* eco: mesmo atualizado */
  await esperar(30);
  certo(app.chamadas.length && app.chamadas.every(x => x === false), 'eco marcou mudança: ' + app.chamadas);
  const remota = Object.assign(clone(m), { nome: 'Mudou lá', atualizado: new Date(Date.now() + 60000).toISOString() });
  banco.remoto.set('data/users/u1/forja.mestre/mesas/' + m.id, remota);
  await esperar(30);
  igual([app.A.mesas.obter(m.id).nome, app.chamadas[app.chamadas.length - 1]], ['Mudou lá', true]);
});
teste('Enquanto digita, junta tudo numa escrita só', async () => {
  const banco = bancoFalso('u1');
  const app = abrir(new Map(), banco);
  await esperar(30);
  const m = app.D.mesa.nova('Digitando');
  app.A.mesas.salvar(m);
  await esperar(30);
  banco.log.length = 0;
  for (let i = 0; i < 6; i++) { m.notas += 'abc'; app.A.mesas.salvar(m, true); await esperar(40); }
  await esperar(1100);
  igual(banco.log, ['set data/users/u1/forja.mestre/mesas/' + m.id]);
  igual(banco.docs.get('data/users/u1/forja.mestre/mesas/' + m.id).notas, 'abc'.repeat(6));
});
teste('Mesa grande demais fica no navegador e avisa', async () => {
  const banco = bancoFalso('u1'), guardado = new Map();
  const app = abrir(guardado, banco);
  await esperar(30);
  const m = app.D.mesa.nova('Enorme');
  for (let i = 0; i < 60; i++) m.sessoes.push(Object.assign(app.D.mesa.novaSessao(), { resumo: 'ã'.repeat(6000) }));
  app.A.mesas.salvar(m);
  await esperar(30);
  certo(!banco.docs.has('data/users/u1/forja.mestre/mesas/' + m.id), 'mandou mesa grande');
  certo(app.A.mesas.grande(m.id), 'não marcou como grande');
  certo(app.avisos.some(a => a.includes('passou do tamanho')), 'não avisou: ' + app.avisos);
  certo(JSON.parse(guardado.get('forja.mesas.v1.u1'))[m.id], 'nem no navegador ficou');
  m.sessoes.length = 1;                               /* apagou sessões: volta a sincronizar */
  app.A.mesas.salvar(m);
  await esperar(30);
  certo(banco.docs.has('data/users/u1/forja.mestre/mesas/' + m.id) && !app.A.mesas.grande(m.id), 'não voltou a sincronizar');
});
teste('Sem permissão de escrita: fica só no navegador', async () => {
  const banco = bancoFalso('u1');
  const app = abrir(new Map(), banco);
  await esperar(30);
  banco.falhar('invalid_argument');
  app.A.mesas.salvar(app.D.mesa.nova('X'));
  await esperar(30);
  igual(app.A.mesas.estado(), 'somente-leitura');
  igual(app.A.armazem.estado(), 'nuvem');
});
teste('Documento estranho na pasta das fichas é ignorado', async () => {
  const banco = bancoFalso('u1');
  banco.docs.set('data/users/u1/forja.mestre', { lixo: true });
  const app = abrir(new Map(), banco);
  await esperar(30);
  igual(app.A.armazem.lista().length, 0);
});
teste('Apagar mesa apaga da conta', async () => {
  const banco = bancoFalso('u1');
  const app = abrir(new Map(), banco);
  await esperar(30);
  const m = app.D.mesa.nova('Some');
  app.A.mesas.salvar(m);
  await esperar(30);
  app.A.mesas.excluir(m.id);
  await esperar(30);
  certo(!banco.docs.has('data/users/u1/forja.mestre/mesas/' + m.id), 'continua na conta');
  igual(app.A.mesas.lista().length, 0);
});

/* ---------------------------------------------------------------- */
(async () => {
  let ok = 0, falhas = 0;
  for (const t of fila) {
    if (t.grupo) { console.log('\n' + t.grupo); continue; }
    try { await t.fn(); ok++; console.log('  ok      ' + t.nome); }
    catch (e) { falhas++; console.log('  FALHOU  ' + t.nome + '\n          ' + e.message); }
  }
  console.log('\n' + ok + ' ok, ' + falhas + ' falha(s).');
  process.exitCode = falhas ? 1 : 0;
})();
