/* Testes da mesa ao vivo (js/vivo.js): código da mesa, link da ligação, dados, presença,
   limite de tamanho da sala, jogadores que entram na campanha e iniciativa.
   Rodar dentro da pasta forja-herois:   node testes/vivo.test.js */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const RAIZ = path.join(__dirname, '..');

function carregar() {
  const ctx = { window: {}, console, TextEncoder, TextDecoder, Blob, Response, CompressionStream, DecompressionStream, URL, crypto: globalThis.crypto };
  ctx.window.window = ctx.window;
  vm.createContext(ctx);
  ['regras.js', 'origens.js', 'classes.js', 'magias.js', 'motor.js', 'avisos.js', 'codigo.js', 'mesa.js', 'mapa.js', 'vivo.js'].forEach(f =>
    vm.runInContext(fs.readFileSync(path.join(RAIZ, 'js', f), 'utf8'), ctx, { filename: 'js/' + f }));
  return ctx.window.DND;
}
const D = carregar();
const V = D.vivo, M = D.mesa;

const bruta = nome => JSON.parse(fs.readFileSync(path.join(__dirname, 'fichas', nome), 'utf8')).fichas[0];
const ficha = (nome, mudar) => { const o = bruta(nome); if (mudar) mudar(o); return D.normalizar(o); };
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };
const bytes = o => Buffer.byteLength(JSON.stringify(o), 'utf8');
const SALA = /^[a-z0-9][a-z0-9_.-]{0,47}$/;

const fila = [];
const grupo = nome => fila.push({ grupo: nome });
const teste = (nome, fn) => fila.push({ nome, fn });
function igual(atual, esperado, msg) {
  const a = JSON.stringify(atual), b = JSON.stringify(esperado);
  if (a !== b) throw new Error((msg ? msg + ': ' : '') + 'esperava ' + b + ', veio ' + a);
}
function certo(v, msg) { if (!v) throw new Error(msg); }

/* ---------------------------------------------------------------- */
grupo('Código da mesa, sala e link da ligação');
teste('Código novo: 6 letras, sem 0, 1, I e O', () => {
  for (let i = 0; i < 300; i++) certo(/^[2-9A-HJ-NP-Z]{6}$/.test(V.novoCodigo()), 'código fora do alfabeto');
  igual(V.novoCodigo(() => 0), '222222');
  igual(V.novoCodigo(() => 31), 'ZZZZZZ');
});
teste('Ler código aceita minúsculas, espaço e traço', () => {
  igual(V.lerCodigo('k7q 2px'), 'K7Q2PX');
  igual(V.lerCodigo(' K7Q-2PX '), 'K7Q2PX');
  igual(V.lerCodigo('k7q.2px'), 'K7Q2PX');
  igual(V.lerCodigo('K7Q2P'), '');
  igual(V.lerCodigo('K7Q2PXX'), '');
  igual(V.lerCodigo('O0I1AB'), '', 'letras que confundem');
  igual(V.lerCodigo(null), '');
});
teste('Nome da sala segue a regra do Claude', () => {
  for (let i = 0; i < 100; i++) certo(SALA.test(V.nomeSala(V.novoCodigo())), 'nome de sala inválido');
  igual(V.nomeSala('K7Q2PX'), 'forja-mesa-k7q2px');
});
teste('Link da ligação: só https, sem usuário e senha', () => {
  igual(V.link('https://discord.gg/abc123'), 'https://discord.gg/abc123');
  igual(V.link('  https://meet.google.com/abc-defg-hij  '), 'https://meet.google.com/abc-defg-hij');
  igual(V.link('http://discord.gg/abc'), '');
  igual(V.link('javascript:alert(1)'), '');
  igual(V.link('https://user:senha@exemplo.com/'), '');
  igual(V.link('https://exemplo.com/"onmouseover=x'), '');
  igual(V.link('https://' + 'a'.repeat(400) + '.com'), '');
  igual(V.link(42), '');
  igual(V.hostDe('https://www.discord.com/invite/x'), 'discord.com');
});

grupo('Dados');
teste('d20 normal soma o modificador', () => {
  const r = V.rolarD20(5, 'normal', () => 12);
  igual([r.total, r.d20, r.expr, r.modo], [17, 12, '1d20+5', '']);
  igual(r.detalhe, '1d20 [12] + 5');
  const n = V.rolarD20(-1, 'normal', () => 3);
  igual([n.total, n.expr, n.detalhe], [2, '1d20-1', '1d20 [3] − 1']);
});
teste('Vantagem fica com o maior, desvantagem com o menor', () => {
  const v = V.rolarD20(2, 'vantagem', seq(4, 17));
  igual([v.total, v.d20, v.expr, v.modo], [19, 17, '2d20kh1+2', 'vantagem']);
  certo(v.detalhe.includes('[4, 17]') && v.detalhe.includes('com vantagem'), v.detalhe);
  const d = V.rolarD20(0, 'desvantagem', seq(4, 17));
  igual([d.total, d.d20, d.expr], [4, 4, '2d20kl1']);
});
teste('Rolagem escrita: d20, vantagem, outros dados e lixo', () => {
  igual(V.rolar('1d20+3', () => 10).total, 13);
  igual(V.rolar('d20', () => 20).d20, 20);
  const k = V.rolar('2d20kh1-1', seq(2, 15));
  igual([k.total, k.d20, k.modo], [14, 15, 'vantagem']);
  const dano = V.rolar('2d6+3', seq(4, 5));
  igual([dano.total, dano.d20], [12, null]);
  igual(V.rolar('1d8 − 1', () => 6).total, 5, 'menos tipográfico (dano da ficha)');
  igual(V.rolar('4d6kh3', seq(1, 6, 5, 4)).total, 15);
  igual(V.rolar('banana'), null);
  igual(V.rolar(''), null);
  igual(V.rolar('1d20+' + '1'.repeat(80)), null);
});
teste('Rolagem guardada: id, tipo e detalhe limpos', () => {
  const r = V.novaRolagem(V.rolarD20(3, 'normal', () => 20), { rot: 'Ataque: Espada\nlonga', tipo: 'atq' });
  certo(/^[a-z0-9]{4,24}$/.test(r.id), 'id: ' + r.id);
  igual([r.tipo, r.total, r.d20, r.rot], ['atq', 23, 20, 'Ataque: Espada longa']);
  igual(V.novaRolagem(V.rolar('2d6', () => 1), { tipo: 'hack' }).tipo, '');
  igual(V.limparRolagem({ id: 'X!' }), null, 'id inválido');
  const longa = V.limparRolagem({ id: 'abcd1234', detalhe: 'x'.repeat(500), d20: 21, total: 'abc' });
  igual([Array.from(longa.detalhe).length, longa.detalhe.endsWith('…'), longa.d20, longa.total], [200, true, null, 0]);
});

grupo('Presença (o que cada pessoa mostra na sala)');
teste('Presença de outro app ou sem papel é ignorada', () => {
  igual(V.limparPresenca(null), null);
  igual(V.limparPresenca({ app: 'outro', papel: 'mestre' }), null);
  igual(V.limparPresenca({ app: 'forja', papel: 'rei' }), null);
  igual(V.limparPresenca({ cursor: { x: 1 } }), null);
});
teste('Jogador: nome limpo, ficha em pedaços, cortes conhecidos', async () => {
  const cod = await D.codigo.gerar(ficha('algor.json'));
  const p = V.limparPresenca({ app: 'forja', papel: 'jogador', nome: 'Ana\u202E\u0000 da\nSilva' + 'x'.repeat(60), ficha: V.pedacos(cod),
    personagem: 'Algor', classe: 'Mago 3', cortes: ['notas', 'notas', 'hack'], rolagens: [{ id: 'abcd1', total: 9 }, { id: 'abcd1', total: 9 }, { id: '!!' }] });
  igual(p.papel, 'jogador');
  certo(!/[\u202E\u0000\n]/.test(p.nome) && Array.from(p.nome).length <= 40, 'nome sujo: ' + JSON.stringify(p.nome));
  igual(p.ficha, cod, 'ficha remontada');
  igual(p.cortes, ['notas']);
  igual(p.rolagens.length, 1, 'rolagem repetida ou inválida');
  const ruim = V.limparPresenca({ app: 'forja', papel: 'jogador', ficha: ['FORJA1abc', 7] });
  igual(ruim.ficha, '');
  igual(V.limparPresenca({ app: 'forja', papel: 'jogador', ficha: 'FORJA1 0OIl' }).ficha, '', 'letras fora do alfabeto');
});
teste('Pedaços do código têm até 900 letras e voltam iguais', () => {
  const s = 'FORJA1' + 'a'.repeat(2500);
  const p = V.pedacos(s);
  igual(p.length, 3);
  certo(p.every(x => x.length <= 900), 'pedaço grande');
  igual(p.join(''), s);
  igual(V.pedacos(''), []);
});
teste('Mestre: link validado e tela limpa', () => {
  const p = V.limparPresenca({ app: 'forja', papel: 'mestre', nome: 'Mestre', mesa: 'Campanha', ligacao: 'javascript:alert(1)',
    tela: { ini: { r: 0, v: 9, l: [['Goblin', 'c', 15, 1], ['Ana', 'p', '12', 0], 'lixo', ['', 'x', 99999, 'sim']] }, txt: { t: '', c: '  ' }, img: { k: 'abc123', n: 'Mapa' } } });
  igual(p.ligacao, '');
  igual(p.tela.ini, { r: 1, v: 2, l: [['Goblin', 'c', 15, 1], ['Ana', 'p', 12, 0], ['Sem nome', 'c', 99, 0]] });
  igual(p.tela.txt, null, 'texto vazio');
  igual(p.tela.img, { k: 'abc123', n: 'Mapa' });
  igual(V.limparPresenca({ app: 'forja', papel: 'mestre', tela: { img: { k: '../x' } } }).tela.img, null);
  igual(V.limparPresenca({ app: 'forja', papel: 'mestre', encerrada: 'sim' }).encerrada, false);
});
teste('Mapa na mesa: marca do mestre, pedido de movimento e sinal limpos', () => {
  const gm = V.limparPresenca({ app: 'forja', papel: 'mestre', tela: { mapa: { k: 'abc123', b: 'x'.repeat(50) } }, ping: { x: 3.33, y: 2, t: 1700000000000 } });
  igual(gm.tela.mapa, { k: 'abc123' }, 'só a marca da versão');
  igual(gm.ping, { x: 3.3, y: 2, t: 1700000000000 });
  igual(V.limparPresenca({ app: 'forja', papel: 'mestre', tela: { mapa: { k: '<x>' } } }).tela.mapa, null);
  igual(V.limparPresenca({ app: 'forja', papel: 'mestre', mov: { id: 'f1', x: 1, y: 1, n: 1 } }).mov, undefined, 'mestre não pede movimento');
  const j = V.limparPresenca({ app: 'forja', papel: 'jogador', mov: { id: 'f1', x: 2.26, y: 4, n: 3 }, ping: { x: 999, y: 1, t: 5 } });
  igual(j.mov, { id: 'f1', x: 2.5, y: 4, n: 3 });
  igual(j.ping, null, 'sinal fora do mapa');
  igual(V.limparPresenca({ app: 'forja', papel: 'jogador', mov: { id: '../x', x: 1, y: 1, n: 1 } }).mov, null);
  igual(V.limparPresenca({ app: 'forja', papel: 'jogador', mov: { id: 'f1', x: 1, y: 1, n: 1.5 } }).mov, null);
});
teste('Ordem de iniciativa para a mesa não mostra PV', () => {
  const m = M.nova('Teste');
  m.combate.lista.push({ id: 'c1', tipo: 'criatura', nome: 'Ogro', ini: 8, mod: 0, ca: 11, pv: 0, pvMax: 59, conds: [] },
    { id: 'c2', tipo: 'pj', nome: 'Ana', ini: 17, mod: 3, ca: 15, pv: 20, pvMax: 20, conds: [] });
  m.combate.rodada = 3; m.combate.turno = 1;
  const t = V.telaIniciativa(m);
  igual(t, { r: 3, v: 1, l: [['Ogro', 'c', 8, 1], ['Ana', 'p', 17, 0]] });
  certo(!JSON.stringify(t).includes('59'), 'vazou PV');
  igual(V.telaIniciativa(M.nova('Vazia')), { r: 1, v: -1, l: [] });
});

grupo('Limite da sala (4 KiB por pessoa)');
const presencaJogador = (cod, nRol) => ({
  v: 1, app: 'forja', papel: 'jogador', nome: 'Jogadora', desde: Date.now(), ficha: V.pedacos(cod), cortes: [], personagem: 'Algor', classe: 'Mago 5',
  rolagens: Array.from({ length: nRol }, (_, i) => V.novaRolagem({ total: 10 + i, d20: 9, expr: '2d20kh1+7', detalhe: '2d20 [9, 3] com vantagem, fica 9 + 7 · vantagem: Instinto Selvagem; desvantagem: armadura sem treino' }, { rot: 'Ataque: Arco Longo de Caça ' + i, tipo: 'atq' }))
});
teste('Presença pequena passa sem cortes', () => {
  const r = V.caber({ v: 1, app: 'forja', papel: 'jogador', nome: 'Ana', rolagens: [] });
  igual(r.cortes, []);
});
teste('Ficha grande + 5 rolagens: corta rolagens antes da ficha', async () => {
  const cod = 'FORJA1' + 'a'.repeat(2794);
  const r = V.caber(presencaJogador(cod, 5));
  certo(bytes(r.obj) <= V.LIM.presenca, 'passou do limite: ' + bytes(r.obj));
  certo(r.cortes.includes('rolagens') && !r.cortes.includes('ficha'), 'cortes: ' + r.cortes);
  igual(r.obj.ficha.join(''), cod, 'ficha intacta');
  certo(r.obj.rolagens.length >= 1, 'ficou sem a última rolagem');
});
teste('Ficha real + 5 rolagens cabe e volta inteira', async () => {
  const cod = (await V.codigoMesa(ficha('barbaro.json'))).codigo;
  const r = V.caber(presencaJogador(cod, 5));
  certo(bytes(r.obj) <= V.LIM.presenca, 'passou do limite');
  igual(V.limparPresenca(r.obj).ficha, cod);
});
teste('Mestre com texto e combate enormes: corta texto e lista, nunca passa', () => {
  const l = Array.from({ length: 30 }, (_, i) => ['Combatente de nome bem comprido ' + i, 'c', 10, 0]);
  const p = { v: 1, app: 'forja', papel: 'mestre', nome: 'Mestre', desde: 1, rolagens: [], mesa: 'Campanha', ligacao: 'https://discord.gg/x', encerrada: false,
    tela: { ini: { r: 1, v: 29, l }, txt: { t: 'Título', c: 'é'.repeat(1200) }, img: null } };
  const r = V.caber(p);
  certo(bytes(r.obj) <= V.LIM.presenca, 'passou do limite: ' + bytes(r.obj));
  certo(r.cortes.includes('texto'), 'não cortou o texto');
  const limpa = V.limparPresenca(r.obj);
  certo(limpa.tela.ini.v < limpa.tela.ini.l.length, 'vez aponta para fora da lista');
});
teste('Último recurso: só quem é a pessoa', () => {
  const p = { v: 1, app: 'forja', papel: 'jogador', nome: 'Ana', desde: 5, ficha: ['x'.repeat(900), 'x'.repeat(900), 'x'.repeat(900), 'x'.repeat(900), 'x'.repeat(900)], personagem: 'P'.repeat(80), classe: 'é'.repeat(2500), cortes: [], rolagens: [] };
  const r = V.caber(p);
  certo(bytes(r.obj) <= V.LIM.presenca, 'passou do limite');
  igual([r.obj.app, r.obj.papel, r.obj.nome], ['forja', 'jogador', 'Ana']);
  certo(r.cortes.includes('tudo'), 'cortes: ' + r.cortes);
  igual(r.obj.cortes, ['ficha'], 'quem vê precisa saber que a ficha saiu');
  igual(V.limparPresenca(r.obj).cortes, ['ficha']);
});
teste('Histórico junta sem repetir, mais nova em cima', () => {
  let log = V.juntarLog([], [{ k: 'a', t: 1 }, { k: 'b', t: 3 }]);
  log = V.juntarLog(log, [{ k: 'b', t: 3 }, { k: 'c', t: 2 }]);
  igual(log.map(e => e.k), ['c', 'b', 'a']);
  const muitas = Array.from({ length: 200 }, (_, i) => ({ k: 'k' + i, t: i }));
  igual(V.juntarLog([], muitas).length, 150);
});

grupo('A ficha na mesa');
teste('Código da mesa da ficha real volta igual', async () => {
  const f = ficha('algor.json');
  const r = await V.codigoMesa(f);
  igual(r.cortes, []);
  certo(r.codigo.length <= V.LIM.ficha, 'código grande: ' + r.codigo.length);
  const volta = await D.codigo.ler(r.codigo);
  igual(D.codigo.assinatura(volta), D.codigo.assinatura(f));
});
teste('Notas enormes saem antes do resto', async () => {
  let x = 7;
  const aleat = () => { x = (x * 1103515245 + 12345) % 2147483648; return 'abcdefghijklmnopqrstuvwxyzáéíóúç ,.'[x % 35]; };
  const f = ficha('algor.json', o => { o.notas = Array.from({ length: 20000 }, aleat).join(''); });
  const r = await V.codigoMesa(f);
  igual(r.cortes, ['notas']);
  const volta = await D.codigo.ler(r.codigo);
  igual(volta.notas, '');
  igual(volta.nome, f.nome);
});
teste('Inventário gigante também pode sair', async () => {
  let x = 3;
  const nome = () => Array.from({ length: 110 }, () => { x = (x * 1103515245 + 12345) % 2147483648; return 'bcdfghjklmnpqrstvwxz'[x % 20]; }).join('');
  const f = ficha('barbaro.json', o => { o.notas = ''; o.inv = Array.from({ length: 120 }, () => ({ k: 'x', n: nome(), q: 1 })); });
  const r = await V.codigoMesa(f);
  certo(r.cortes.includes('inventario') || r.cortes.includes('ficha'), 'cortes: ' + r.cortes);
  certo(r.codigo.length <= V.LIM.ficha, 'código grande');
});
teste('Resumo da ficha: nome e classe', () => {
  const r = V.resumoFicha(ficha('barbaro.json'));
  certo(r.personagem && /Bárbaro/.test(r.classe), JSON.stringify(r));
  igual(V.resumoFicha({}).personagem, 'Sem nome');
});

grupo('Jogadores que entram na campanha');
teste('Primeira vez: cria o jogador ligado à pessoa e ao código', async () => {
  const m = M.nova('Campanha');
  const f = ficha('barbaro.json');
  const cod = await D.codigo.gerar(f);
  const r = V.jogadorVivo(m, 'u:abc', f, null, cod, 'Bia');
  certo(r.criado, 'não criou');
  igual([m.jogadores.length, r.j.vivo, r.j.codigo, r.j.fichaId], [1, 'u:abc', cod, '']);
  igual(r.j.nome, f.nome);
  const normal = M.normalizar(JSON.parse(JSON.stringify(m))).jogadores[0];
  igual([normal.vivo, normal.codigo], ['u:abc', cod], 'a campanha salva guarda quem é e o código');
  igual(M.normalizar({ jogadores: [{ vivo: 'u:x', codigo: 'FORJA1<script>' }] }).jogadores[0].codigo, '', 'código estranho não entra');
});
teste('Atualização: só muda o que mudou na ficha (o dano do mestre fica)', () => {
  const m = M.nova('Campanha');
  const f1 = ficha('barbaro.json');
  const j = V.jogadorVivo(m, 'u:abc', f1, null, '', 'Bia').j;
  const pvCheio = j.pvMax;
  j.pv = pvCheio - 7;                                       /* o mestre marcou dano no painel */
  const f2 = ficha('barbaro.json', o => { o.notas = 'mudou só a nota'; });
  V.jogadorVivo(m, 'u:abc', f2, f1, '', 'Bia');
  igual(j.pv, pvCheio - 7, 'dano do mestre sumiu');
  const f3 = ficha('barbaro.json', o => { o.pvAtual = 3; });
  V.jogadorVivo(m, 'u:abc', f3, f2, '', 'Bia');
  igual(j.pv, 3, 'o jogador mudou os PV na ficha');
  igual(m.jogadores.length, 1, 'duplicou o jogador');
});
teste('Campanha cheia não aceita mais ninguém', () => {
  const m = M.nova('Cheia');
  for (let i = 0; i < M.LIM.jogadores; i++) m.jogadores.push(M.novoJogador());
  const r = V.jogadorVivo(m, 'u:novo', ficha('algor.json'), null, '', 'Zé');
  igual(r, { j: null, cheio: true });
});
teste('Iniciativa rolada entra no combate e arruma a ordem', () => {
  const m = M.nova('Combate');
  const j = V.jogadorVivo(m, 'u:abc', ficha('barbaro.json'), null, '', 'Bia').j;
  m.combate.lista.push({ id: 'c9', tipo: 'criatura', nome: 'Lobo', ini: 12, mod: 2, ca: 13, pv: 11, pvMax: 11, conds: [], jogadorId: '', fichaId: '' });
  const r = V.iniciativaDeRolagem(m, 'u:abc', 18);
  certo(r.novo, 'devia entrar no combate');
  igual(m.combate.lista.map(e => e.nome), [j.nome, 'Lobo']);
  const r2 = V.iniciativaDeRolagem(m, 'u:abc', 5);
  certo(!r2.novo, 'entrou duas vezes');
  igual(m.combate.lista.map(e => e.ini), [12, 5]);
  igual(V.iniciativaDeRolagem(m, 'u:ninguem', 10), null);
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
