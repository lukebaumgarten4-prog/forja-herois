/* Testes da mesa ao vivo fora do Claude (js/rede.js): pacotes MQTT, chave e canal tirados do código da mesa,
   recados em pedaços e uma sala de verdade entre "abas" (contextos separados do Node, cada um com o próprio
   armazenamento), ligadas por um servidor de mensagens local (testes/mqtt-local.js). Sem internet.
   A ligação direta (WebRTC) não existe no Node: aqui tudo passa pelo servidor de mensagens, que é o caminho
   de reserva da mesa. A ligação direta, a voz e a tela são testadas no navegador.
   Rodar dentro da pasta forja-herois:   node testes/rede.test.js */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const mqttLocal = require('./mqtt-local.js');
const CODIGO = fs.readFileSync(path.join(__dirname, '..', 'js', 'rede.js'), 'utf8');

/* uma "aba": contexto próprio, com localStorage próprio */
function aba(cfg) {
  const dados = {};
  const win = {
    console, TextEncoder, TextDecoder, crypto: globalThis.crypto, WebSocket: globalThis.WebSocket, performance,
    RTCPeerConnection: function () { throw new Error('sem WebRTC no Node'); },
    localStorage: { getItem: k => (k in dados ? dados[k] : null), setItem: (k, v) => { dados[k] = String(v); }, removeItem: k => { delete dados[k]; } },
    isSecureContext: true, addEventListener() {}, removeEventListener() {}, setTimeout, clearTimeout, setInterval, clearInterval
  };
  win.window = win;
  vm.createContext(win);
  vm.runInContext(CODIGO, win, { filename: 'js/rede.js' });
  if (cfg) win.__forjaRede = cfg;
  win.dados = dados;
  return win;
}
const R0 = aba().APP.rede, P = R0._puro;
const bytes = a => Array.from(a);
const esperar = ms => new Promise(r => setTimeout(r, ms));
async function ate(cond, ms, msg) {
  const fim = Date.now() + ms;
  while (Date.now() < fim) { if (cond()) return; await esperar(40); }
  throw new Error(msg + ' (esperei ' + ms + ' ms)');
}
async function entrar(w, nome) { const room = await w.APP.rede.use('room'); return room.join(nome); }
/* acompanha a lista de pessoas de uma sala */
function observar(sala) {
  const o = { peers: [], vezes: 0 };
  sala.onPeers(ch => { o.peers = ch.peers; o.vezes++; });
  o.outros = () => o.peers.filter(p => !(p.isMe && p.sameTab));
  o.nomes = () => o.outros().map(p => p.presence && p.presence.nome).filter(Boolean).sort();
  o.de = nome => o.outros().find(p => p.presence && p.presence.nome === nome);
  return o;
}

const fila = [];
const grupo = nome => fila.push({ grupo: nome });
const teste = (nome, fn) => fila.push({ nome, fn });
function igual(atual, esperado, msg) {
  const a = JSON.stringify(atual), b = JSON.stringify(esperado);
  if (a !== b) throw new Error((msg ? msg + ': ' : '') + 'esperava ' + b + ', veio ' + a);
}
function certo(v, msg) { if (!v) throw new Error(msg); }
async function falha(p, code, msg) {
  try { await p; } catch (e) { igual(e && e.code, code, msg); return; }
  throw new Error(msg + ': devia ter falhado');
}

/* ---------------------------------------------------------------- */
grupo('Pacotes MQTT');
teste('Tamanho restante em 1 a 4 bytes', () => {
  igual(P.tamanhoRestante(0), [0]);
  igual(P.tamanhoRestante(127), [127]);
  igual(P.tamanhoRestante(128), [0x80, 1]);
  igual(P.tamanhoRestante(16383), [0xFF, 0x7F]);
  igual(P.tamanhoRestante(16384), [0x80, 0x80, 1]);
  igual(P.tamanhoRestante(2097151), [0xFF, 0xFF, 0x7F]);
  igual(P.tamanhoRestante(2097152), [0x80, 0x80, 0x80, 1]);
  igual(P.tamanhoRestante(268435455), [0xFF, 0xFF, 0xFF, 0x7F]);
});
teste('CONNECT sem e com usuário e senha', () => {
  igual(bytes(P.mqttConectar('abc', undefined, undefined, 30)), [0x10, 15, 0, 4, 77, 81, 84, 84, 4, 0x02, 0, 30, 0, 3, 97, 98, 99]);
  const c = P.mqttConectar('id', 'public', 'public', 30);
  igual(c[9], 0xC2, 'flags de usuário e senha');
  igual(c[1], c.length - 2, 'tamanho restante');
});
teste('SUBSCRIBE e PUBLISH', () => {
  igual(bytes(P.mqttAssinar(1, ['a/b'])), [0x82, 8, 0, 1, 0, 3, 97, 47, 98, 0]);
  igual(bytes(P.mqttPublicar('t', new Uint8Array([9, 8]))), [0x30, 5, 0, 1, 116, 9, 8]);
});
teste('PUBLISH grande (20 KB) vai e volta igual', () => {
  const carga = new Uint8Array(20000).map((_, i) => i % 251);
  const r = P.mqttLer(P.mqttPublicar('forja-herois/v1/x/todos', carga));
  igual(r.pacotes.length, 1);
  igual(r.resto.length, 0);
  const m = P.mqttLerPublicacao(r.pacotes[0]);
  igual(m.topico, 'forja-herois/v1/x/todos');
  certo(m.dados.length === carga.length && m.dados.every((x, i) => x === carga[i]), 'carga diferente');
});
teste('Pacotes juntos e cortados em qualquer ponto', () => {
  const todos = new Uint8Array([0x20, 2, 0, 0, ...P.mqttPublicar('a', new Uint8Array(300).fill(7)), 0xD0, 0]);
  for (let corte = 0; corte <= todos.length; corte++) {
    const r1 = P.mqttLer(todos.slice(0, corte));
    const resto = new Uint8Array([...r1.resto, ...todos.slice(corte)]);
    const r2 = P.mqttLer(resto);
    igual(r1.pacotes.length + r2.pacotes.length, 3, 'corte em ' + corte);
    igual(r2.resto.length, 0, 'sobrou depois do corte em ' + corte);
    igual(r1.pacotes.concat(r2.pacotes).map(p => p.tipo), [2, 3, 13], 'ordem no corte em ' + corte);
  }
});
teste('Tamanho inválido é recusado; QoS 1 traz o número do pacote', () => {
  let erro = null;
  try { P.mqttLer(new Uint8Array([0x30, 0xFF, 0xFF, 0xFF, 0xFF, 0x01])); } catch (e) { erro = e; }
  certo(erro, 'devia recusar 5 bytes de tamanho');
  const corpo = new Uint8Array([0, 1, 120, 0x12, 0x34, 5, 6]);
  const m = P.mqttLerPublicacao({ tipo: 3, flags: 0x02, corpo });
  igual([m.topico, m.qos, m.pid, bytes(m.dados)], ['x', 1, 0x1234, [5, 6]]);
  igual(P.mqttLerPublicacao({ tipo: 3, flags: 0, corpo: new Uint8Array([0, 9, 1]) }), null, 'tópico maior que o pacote');
});

grupo('Chave e canal tirados do código da mesa');
teste('O mesmo código dá o mesmo canal; outro código, outro canal', async () => {
  const a = await P.derivar('forja-mesa-abc234'), b = await P.derivar('forja-mesa-abc234'), c = await P.derivar('forja-mesa-abc235');
  certo(/^forja-herois\/v1\/[0-9a-f]{32}$/.test(a.topico), 'formato do canal: ' + a.topico);
  igual(a.topico, b.topico);
  certo(a.topico !== c.topico, 'códigos diferentes deram o mesmo canal');
  certo(!a.topico.includes('abc234'), 'o canal mostra o código');
});
teste('Recado criptografado vai e volta; chave errada e recado mexido falham', async () => {
  const a = await P.derivar('forja-mesa-abc234'), c = await P.derivar('forja-mesa-zzz999');
  const obj = { tipo: 'pres', p: { nome: 'Ção 🐉', txt: 'ação, êxito e "aspas"' } };
  const x = await P.cifrar(a.chave, obj), y = await P.cifrar(a.chave, obj);
  igual(await P.decifrar(a.chave, x), obj);
  certo(bytes(x).join() !== bytes(y).join(), 'o mesmo recado saiu igual duas vezes (IV repetido)');
  let erros = 0;
  try { await P.decifrar(c.chave, x); } catch (e) { erros++; }
  const mexido = x.slice(); mexido[20] ^= 1;
  try { await P.decifrar(a.chave, mexido); } catch (e) { erros++; }
  try { await P.decifrar(a.chave, x.slice(0, 20)); } catch (e) { erros++; }
  igual(erros, 3, 'chave errada, recado mexido e recado curto');
});

grupo('Recados em pedaços');
teste('Texto pequeno não é cortado; grande volta inteiro em qualquer ordem, mesmo repetido', () => {
  igual(P.partir('abc', 10), null);
  const texto = JSON.stringify({ img: 'data:image/jpeg;base64,' + 'A'.repeat(50000), nome: 'Dragão 🐉🐉🐉' });
  const partes = P.partir(texto, 3000);
  certo(partes.length === Math.ceil(texto.length / 3000), 'número de pedaços');
  certo(partes.every(p => p.s.length <= 3000), 'pedaço grande demais');
  const viajou = partes.map(p => JSON.parse(JSON.stringify(p)));            /* como vai pela rede */
  const ordem = viajou.slice().reverse().concat(viajou.slice(0, 3));
  const juntar = P.juntador();
  let inteiro = null;
  ordem.forEach(p => { const r = juntar('pX', p, 1000); if (r !== null) { certo(inteiro === null, 'juntou duas vezes'); inteiro = r; } });
  igual(inteiro, texto);
});
teste('Emoji cortado ao meio volta certo', () => {
  const texto = '🐉'.repeat(1000);
  const juntar = P.juntador();
  let r = null;
  P.partir(texto, 7).map(p => JSON.parse(JSON.stringify(p))).forEach(p => { r = juntar('pX', p, 0) || r; });
  igual(r, texto);
});
teste('Pedaços estranhos são ignorados e remetentes não se misturam', () => {
  const juntar = P.juntador();
  igual(juntar('a', { g: 'g1', i: 0, n: 9999, s: 'x' }, 0), null);
  igual(juntar('a', { g: 'g1', i: 3, n: 2, s: 'x' }, 0), null);
  igual(juntar('a', { g: 'g1', i: 0, n: 2, s: 5 }, 0), null);
  igual(juntar('a', { g: 'g2', i: 0, n: 2, s: 'aa' }, 0), null);
  igual(juntar('b', { g: 'g2', i: 1, n: 2, s: 'bb' }, 0), null, 'misturou remetentes');
  igual(juntar('a', { g: 'g2', i: 1, n: 2, s: 'cc' }, 0), 'aacc');
  igual(juntar('a', { g: 'g3', i: 0, n: 2, s: 'velho' }, 0), null);
  igual(juntar('a', { g: 'g3', i: 1, n: 2, s: 'x' }, 200000), null, 'pedaço de 3 minutos atrás não devia juntar');
});
teste('Memória de recados vistos esquece os mais antigos', () => {
  const m = P.memoria(3);
  ['a', 'b', 'c', 'd'].forEach(x => m.por(x));
  igual([m.tem('a'), m.tem('b'), m.tem('d')], [false, true, true]);
});

grupo('Sala, usuário e documentos sem rede');
teste('Sem WebRTC (como no Node), a sala recusa com "fora"', async () => {
  const w = aba();
  w.RTCPeerConnection = undefined;
  igual(w.APP.rede.motivo(), 'navegador');
  await falha(entrar(w, 'forja-mesa-abc234'), 'fora', 'sem WebRTC');
  const w2 = aba();
  w2.isSecureContext = false;
  igual(w2.APP.rede.motivo(), 'inseguro');
  await falha(entrar(w2, 'forja-mesa-abc234'), 'inseguro', 'página sem https');
});
teste('Nome de sala inválido é recusado', async () => {
  await falha(entrar(aba(), 'Sala Com Espaço'), 'invalid_argument', 'nome inválido');
});
teste('O usuário tem um id que fica guardado no navegador', async () => {
  const w = aba();
  const u = await w.APP.rede.use('user');
  const id = await u.id();
  certo(/^[a-z0-9]{16}$/.test(id), 'id: ' + id);
  igual(w.dados['forja.vivo.uid'], id);
  igual(await u.can('data.write'), true);
});
teste('Documento da imagem: só o dono grava; guarda, lê, avisa e apaga', async () => {
  const w = aba();
  const db = await w.APP.rede.use('db'), id = await (await w.APP.rede.use('user')).id();
  const d = db.doc('mesas-ao-vivo/' + id);
  const vistos = [];
  const parar = d.onSnapshot(s => vistos.push(s.exists));
  await d.set({ k: 'k1', url: 'data:image/jpeg;base64,AAAA', codigo: 'ABC234' });
  await esperar(30);                       /* os avisos saem logo depois (e mostram o estado do momento) */
  const s = await d.get();
  igual([s.exists, s.data().codigo], [true, 'ABC234']);
  certo(w.dados['forja.vivo.doc'], 'não guardou para quando a página recarregar');
  await d.delete();
  igual((await d.get()).exists, false);
  await esperar(30);
  parar();
  certo(vistos.includes(true) && vistos[vistos.length - 1] === false, 'avisos do documento: ' + JSON.stringify(vistos));
  await falha(db.doc('mesas-ao-vivo/outrapessoa12').set({ x: 1 }), 'permission_denied', 'gravar no documento de outra pessoa');
  let erro = null;
  try { db.doc('outra/coisa'); } catch (e) { erro = e; }
  igual(erro && erro.code, 'invalid_argument', 'caminho fora do padrão');
});

grupo('Sala entre abas, pelo servidor de mensagens local');
let srv = null;
const cfg = extra => Object.assign({ brokers: [{ url: srv.url }], semDireta: true, batida: 300, sumiu: 2500, esperaRede: 3000, esperaDireta: 300 }, extra || {});
teste('Liga o servidor de mensagens local', async () => { srv = await mqttLocal.iniciar({ porta: 0, silencioso: true }); });
teste('Duas abas na mesma mesa se acham e trocam presença; outra mesa não vê ninguém', async () => {
  const a = aba(cfg()), b = aba(cfg()), c = aba(cfg());
  const [sa, sb, sc] = await Promise.all([entrar(a, 'forja-mesa-abc234'), entrar(b, 'forja-mesa-abc234'), entrar(c, 'forja-mesa-zzz999')]);
  const va = observar(sa), vb = observar(sb), vc = observar(sc);
  await sa.presence({ papel: 'mestre', nome: 'Mestre' });
  await sb.presence({ papel: 'jogador', nome: 'Bia' });
  await sc.presence({ papel: 'jogador', nome: 'Intrusa' });
  await ate(() => va.nomes().join() === 'Bia' && vb.nomes().join() === 'Mestre', 5000, 'as abas não se acharam');
  certo(sa.connected() && sb.connected(), 'devia estar conectado');
  const bVisto = va.de('Bia');
  igual([bVisto.isMe, bVisto.sameTab, typeof bVisto.by], [false, false, 'string']);
  await esperar(700);
  igual(vc.nomes(), [], 'a outra mesa viu alguém');
  igual(va.nomes(), ['Bia'], 'a mesa viu a pessoa da outra mesa');
  await Promise.all([sa.leave(), sb.leave(), sc.leave()]);
});
teste('A presença mais nova vence; quem sai some da lista na hora', async () => {
  const a = aba(cfg()), b = aba(cfg());
  const [sa, sb] = await Promise.all([entrar(a, 'forja-mesa-def567'), entrar(b, 'forja-mesa-def567')]);
  const va = observar(sa);
  for (let i = 1; i <= 8; i++) await sb.presence({ papel: 'jogador', nome: 'Bia', n: i });
  await ate(() => va.de('Bia') && va.de('Bia').presence.n === 8, 5000, 'não chegou a última presença');
  await esperar(500);
  igual(va.de('Bia').presence.n, 8, 'uma presença velha passou por cima da nova');
  const t0 = Date.now();
  await sb.leave();
  await ate(() => !va.de('Bia'), 2000, 'quem saiu continuou na lista');
  certo(Date.now() - t0 < 2000, 'demorou para sumir');
  await sa.leave();
});
teste('Duas abas do mesmo navegador aparecem como "outra aba"', async () => {
  const a = aba(cfg());
  const s1 = await entrar(a, 'forja-mesa-ghj789'), s2 = await entrar(a, 'forja-mesa-ghj789');
  const v1 = observar(s1);
  await s2.presence({ papel: 'mestre', nome: 'Eu de novo' });
  await ate(() => v1.de('Eu de novo'), 4000, 'a outra aba não apareceu');
  igual([v1.de('Eu de novo').isMe, v1.de('Eu de novo').sameTab], [true, false]);
  await Promise.all([s1.leave(), s2.leave()]);
});
teste('A imagem do mestre (cerca de 300 KB) chega inteira ao jogador, e a troca e o apagar também', async () => {
  const a = aba(cfg()), b = aba(cfg());
  const [sa, sb] = await Promise.all([entrar(a, 'forja-mesa-klm234'), entrar(b, 'forja-mesa-klm234')]);
  const uidA = await (await a.APP.rede.use('user')).id();
  const url = 'data:image/jpeg;base64,' + Buffer.from(Array.from({ length: 225000 }, (_, i) => (i * 7) % 256)).toString('base64');
  await (await a.APP.rede.use('db')).doc('mesas-ao-vivo/' + uidA).set({ k: 'img1', url, codigo: 'KLM234', w: 800, h: 600 });
  let ultimo = null;
  (await b.APP.rede.use('db')).doc('mesas-ao-vivo/' + uidA).onSnapshot(s => { ultimo = s.exists ? s.data() : null; });
  await ate(() => ultimo && ultimo.k === 'img1', 8000, 'a imagem não chegou');
  igual(ultimo.url.length, url.length, 'tamanho da imagem');
  certo(ultimo.url === url, 'a imagem chegou diferente');
  await (await a.APP.rede.use('db')).doc('mesas-ao-vivo/' + uidA).set({ k: 'img2', url: 'data:image/png;base64,QUJD', codigo: 'KLM234' });
  await ate(() => ultimo && ultimo.k === 'img2', 5000, 'a troca de imagem não chegou');
  await (await a.APP.rede.use('db')).doc('mesas-ao-vivo/' + uidA).delete();
  await ate(() => ultimo === null, 5000, 'o apagar não chegou');
  await Promise.all([sa.leave(), sb.leave()]);
});
teste('Quem chega depois recebe a presença e a imagem de quem já estava', async () => {
  const a = aba(cfg()), b = aba(cfg());
  const sa = await entrar(a, 'forja-mesa-npq234');
  const uidA = await (await a.APP.rede.use('user')).id();
  await sa.presence({ papel: 'mestre', nome: 'Mestre', tela: { img: { k: 'x1' } } });
  await (await a.APP.rede.use('db')).doc('mesas-ao-vivo/' + uidA).set({ k: 'x1', url: 'data:image/png;base64,QUJD', codigo: 'NPQ234' });
  await esperar(400);
  const sb = await entrar(b, 'forja-mesa-npq234');
  const vb = observar(sb);
  let img = null;
  (await b.APP.rede.use('db')).doc('mesas-ao-vivo/' + uidA).onSnapshot(s => { img = s.exists ? s.data() : null; });
  await ate(() => vb.de('Mestre') && img && img.k === 'x1', 5000, 'quem chegou depois não recebeu tudo');
  await Promise.all([sa.leave(), sb.leave()]);
});
teste('Com 30% dos recados perdidos e fora de ordem, a presença acaba certa', async () => {
  srv.mudar({ perda: 0.3, atraso: 150 });
  try {
    const a = aba(cfg()), b = aba(cfg());
    const [sa, sb] = await Promise.all([entrar(a, 'forja-mesa-rst234'), entrar(b, 'forja-mesa-rst234')]);
    const va = observar(sa), vb = observar(sb);
    await sa.presence({ papel: 'mestre', nome: 'Mestre' });
    for (let i = 1; i <= 10; i++) { await sb.presence({ papel: 'jogador', nome: 'Bia', n: i }); await esperar(20); }
    await ate(() => va.de('Bia') && va.de('Bia').presence.n === 10 && vb.de('Mestre'), 12000, 'a presença não se acertou');
    await Promise.all([sa.leave(), sb.leave()]);
  } finally { srv.mudar({ perda: 0, atraso: 0 }); }
});
teste('O servidor de mensagens cai e volta: a sala se reconecta sozinha', async () => {
  const a = aba(cfg()), b = aba(cfg());
  const [sa, sb] = await Promise.all([entrar(a, 'forja-mesa-uvw234'), entrar(b, 'forja-mesa-uvw234')]);
  const va = observar(sa);
  const estados = [];
  sa.onConnection(ok => estados.push(ok));
  await sb.presence({ papel: 'jogador', nome: 'Bia', n: 1 });
  await ate(() => va.de('Bia'), 4000, 'não se acharam antes da queda');
  srv.derrubar();
  await ate(() => estados.includes(false), 3000, 'não percebeu a queda');
  await ate(() => sa.connected() && sb.connected(), 9000, 'não reconectou');
  await sb.presence({ papel: 'jogador', nome: 'Bia', n: 2 });
  await ate(() => va.de('Bia') && va.de('Bia').presence.n === 2, 6000, 'depois de voltar, a presença nova não chegou');
  await Promise.all([sa.leave(), sb.leave()]);
});
teste('Sem nenhum servidor de mensagens, entrar avisa "sem-rede"', async () => {
  const w = aba(cfg({ brokers: [{ url: 'ws://127.0.0.1:9' }], esperaRede: 800 }));
  await falha(entrar(w, 'forja-mesa-xyz234'), 'sem-rede', 'sem servidor');
});
teste('Desliga o servidor de mensagens local', async () => { await srv.fechar(); });

/* ---------------------------------------------------------------- */
(async () => {
  let ok = 0, falhas = 0;
  for (const t of fila) {
    if (t.grupo) { console.log('\n' + t.grupo); continue; }
    try { await t.fn(); ok++; console.log('  ok      ' + t.nome); }
    catch (e) { falhas++; console.log('  FALHOU  ' + t.nome + '\n          ' + (e && e.message || e)); }
  }
  console.log('\n' + ok + ' ok, ' + falhas + ' falha(s).');
  process.exitCode = falhas ? 1 : 0;
  setTimeout(() => process.exit(process.exitCode), 200);   /* conexões que ainda fecham não seguram o teste */
})();
