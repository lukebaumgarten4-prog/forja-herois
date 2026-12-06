/* Testes das contas com e-mail e senha (js/nuvem.js) junto com o armazém (js/armazem.js), contra um
   Firebase de mentira (testes/firebase-falso.js) que roda aqui mesmo, sem internet.
   Cada "aparelho" é um navegador com localStorage próprio; abrir uma página nova nele é como recarregar.
   Rodar dentro da pasta forja-herois:   node testes/nuvem.test.js */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const firebase = require('./firebase-falso.js');
const RAIZ = path.join(__dirname, '..');
const ler = f => fs.readFileSync(path.join(RAIZ, 'js', f), 'utf8');
const MOTOR = ['regras.js', 'origens.js', 'classes.js', 'magias.js', 'motor.js', 'mesa.js', 'mapa.js'];
const SENHA = 'senha-boa-123';
const GUARDA = 'forja.conta.v1';

const esperar = ms => new Promise(r => setTimeout(r, ms));
async function ate(cond, ms, msg) {
  const fim = Date.now() + ms;
  while (Date.now() < fim) { if (cond()) return; await esperar(25); }
  throw new Error(msg + ' (esperei ' + ms + ' ms)');
}
function igual(atual, esperado, msg) {
  const a = JSON.stringify(atual), b = JSON.stringify(esperado);
  if (a !== b) throw new Error((msg ? msg + ': ' : '') + 'esperava ' + b + ', veio ' + a);
}
function certo(v, msg) { if (!v) throw new Error(msg); }
async function falhaDe(p) { try { await p; } catch (e) { return e; } throw new Error('devia ter falhado'); }

let fb = null;
const bruta = JSON.parse(fs.readFileSync(path.join(__dirname, 'fichas', 'algor.json'), 'utf8')).fichas[0];
let nFicha = 0;

/* um aparelho: o localStorage dele */
const aparelho = () => ({ guardado: new Map() });
/* abre o site (motor + conta + armazém) num aparelho */
function pagina(ap, op) {
  op = op || {};
  const avisos = [];
  const semPrender = fn => (f, ms) => { const t = fn(f, ms); if (t && t.unref) t.unref(); return t; };
  const ctx = {
    console, TextEncoder, TextDecoder, URL, URLSearchParams, fetch,
    setTimeout: semPrender(setTimeout), clearTimeout, setInterval: semPrender(setInterval), clearInterval,
    document: { hidden: false, addEventListener() {}, removeEventListener() {} },
    navigator: { onLine: true }
  };
  ctx.window = { addEventListener() {}, removeEventListener() {}, localStorage: { getItem: () => null } };
  ctx.window.window = ctx.window;
  vm.createContext(ctx);
  MOTOR.forEach(f => vm.runInContext(ler(f), ctx, { filename: 'js/' + f }));
  const w = ctx.window;
  w.FORJA_NUVEM = op.config || fb.config;
  w.__forjaNuvemTeste = { sonda: 60000 };
  w.APP = {
    ls: { get: k => (ap.guardado.has(k) ? ap.guardado.get(k) : null), set: (k, v) => { ap.guardado.set(k, String(v)); return true; }, del: k => { ap.guardado.delete(k); } },
    aviso: (m, tipo) => avisos.push((tipo ? tipo + ': ' : '') + m)
  };
  vm.runInContext(ler('nuvem.js'), ctx, { filename: 'js/nuvem.js' });
  vm.runInContext(ler('armazem.js'), ctx, { filename: 'js/armazem.js' });
  if (op.iniciar !== false) w.APP.armazem.iniciar();
  return { A: w.APP, D: w.DND, avisos, fechar: () => w.APP.armazem.parar() };
}
const conectada = p => ['armazem', 'mesas', 'mapas'].every(n => p.A[n].estado() === 'nuvem');
async function abrirConectado(ap) {
  const p = pagina(ap);
  await ate(() => conectada(p), 4000, 'a página não conectou na conta');
  return p;
}
async function novaConta(email) {
  const ap = aparelho(), p = pagina(ap);
  await p.A.nuvem.criarConta(email, SENHA);
  p.fechar();
  return ap;
}
async function entrarEm(ap, email, senha) {
  const p = pagina(ap);
  await p.A.nuvem.entrar(email, senha || SENHA);
  p.fechar();
  return abrirConectado(ap);
}
const uidDe = ap => JSON.parse(ap.guardado.get(GUARDA)).uid;
function ficha(p, nome) {
  const o = JSON.parse(JSON.stringify(bruta));
  o.id = 'f' + (++nFicha) + 'x' + Date.now().toString(36);
  o.nome = nome;
  return p.D.normalizar(o);
}
/* o que o banco tem de um item (já lido do texto j) */
function remoto(uid, col, id) {
  const c = fb.banco.contas && fb.banco.contas[uid];
  const v = c && c.dados && c.dados[col] && c.dados[col][id];
  return v ? JSON.parse(v.j) : null;
}

const fila = [];
const grupo = nome => fila.push({ grupo: nome });
const teste = (nome, fn) => fila.push({ nome, fn });

grupo('Configuração');
teste('Sem a configuração do Firebase, as contas ficam desligadas e tudo fica no navegador', async () => {
  const ruins = [{}, { apiKey: '', databaseURL: '' }, { apiKey: 'AIzaSyTeste1234', databaseURL: 'https://exemplo.com' },
    { apiKey: 'x', databaseURL: 'https://forja-1-default-rtdb.firebaseio.com' }, { apiKey: 'AIzaSyTeste1234', databaseURL: 'http://forja-1-default-rtdb.firebaseio.com' }];
  ruins.forEach((c, i) => { const p = pagina(aparelho(), { config: c }); certo(!p.A.nuvem.configurada(), 'config ' + i + ' passou'); igual(p.A.armazem.modo(), 'local'); });
  ['https://forja-1-default-rtdb.firebaseio.com', 'https://forja-1-default-rtdb.europe-west1.firebasedatabase.app/'].forEach(u => {
    const p = pagina(aparelho(), { config: { apiKey: 'AIzaSyTeste1234', databaseURL: u } });
    certo(p.A.nuvem.configurada(), u + ' não passou');
    igual([p.A.armazem.modo(), p.A.nuvem.sessao()], ['local', null], 'ligada, mas ninguém entrou');
  });
});
teste('Ligada, mas sem entrar: continua tudo neste navegador, sem falar com o Firebase', async () => {
  const ap = aparelho(), p = pagina(ap), antes = fb.log.length;
  const f = ficha(p, 'Visitante');
  p.A.armazem.salvar(f);
  await esperar(80);
  certo(JSON.parse(ap.guardado.get('forja.fichas.v1'))[f.id], 'não ficou no navegador');
  igual([p.A.armazem.estado(), fb.log.length], ['local', antes]);
});

grupo('Criar conta e entrar');
teste('Criar conta, entrar e os erros em português', async () => {
  const ap = aparelho(), p = pagina(ap);
  let e = await falhaDe(p.A.nuvem.criarConta('lia@exemplo.com', '123'));
  igual(e.code, 'WEAK_PASSWORD');
  certo(/8 caracteres/.test(p.A.nuvem.msg(e)), p.A.nuvem.msg(e));
  const r = await p.A.nuvem.criarConta(' Lia@Exemplo.com ', SENHA);
  certo(r.uid && r.uid === p.A.nuvem.sessao().uid, 'sem id');
  igual(p.A.nuvem.sessao().email, 'lia@exemplo.com');
  certo(JSON.parse(ap.guardado.get(GUARDA)).refreshToken, 'a sessão não ficou guardada');
  const outro = pagina(aparelho());
  e = await falhaDe(outro.A.nuvem.criarConta('lia@exemplo.com', 'outra-senha-1'));
  igual(e.code, 'EMAIL_EXISTS');
  e = await falhaDe(outro.A.nuvem.entrar('lia@exemplo.com', 'errada-123'));
  const e2 = await falhaDe(outro.A.nuvem.entrar('ninguem@exemplo.com', 'errada-123'));
  igual([e.code, e2.code], ['INVALID_LOGIN_CREDENTIALS', 'INVALID_LOGIN_CREDENTIALS']);
  certo(/E-mail ou senha errados/.test(outro.A.nuvem.msg(e)) && outro.A.nuvem.msg(e) === outro.A.nuvem.msg(e2), 'a mensagem entrega se o e-mail existe');
  await outro.A.nuvem.esqueciSenha('lia@exemplo.com');
  igual(fb.emails.slice(-1), ['lia@exemplo.com']);
  igual(fb.idiomas.slice(-1), ['pt-BR']);
  p.fechar();
});
teste('Cada pessoa só lê e grava a própria pasta', async () => {
  const a = await novaConta('ana@exemplo.com'), b = await novaConta('beto@exemplo.com');
  const pa = await abrirConectado(a);
  pa.A.armazem.salvar(ficha(pa, 'Da Ana'));
  await ate(() => pa.A.armazem.pendentes() === 0, 3000, 'não subiu');
  const tokB = JSON.parse(b.guardado.get(GUARDA)).idToken;
  const r1 = await fetch(fb.url + '/contas/' + uidDe(a) + '/indice.json?auth=' + tokB);
  const r2 = await fetch(fb.url + '/contas.json?auth=' + tokB);
  const r3 = await fetch(fb.url + '/contas/' + uidDe(a) + '/dados.json', { method: 'PATCH', body: '{"x":1}' });
  igual([r1.status, r2.status, r3.status], [401, 401, 401]);
  pa.fechar();
});

grupo('Sincronizar entre aparelhos');
teste('Ficha, mesa e mapa feitos num aparelho aparecem no outro, iguaizinhos', async () => {
  const ap1 = await novaConta('caio@exemplo.com'), p1 = await abrirConectado(ap1);
  const f = ficha(p1, 'Caio do celular');
  f.notas = 'Linha 1\n"aspas" e acentos: ação, 🙂 / . $ # [ ]';
  p1.A.armazem.salvar(f);
  const m = p1.D.mesa.nova('Campanha da Cripta');
  p1.A.mesas.salvar(m);
  const mp = p1.D.mapa.novo('Cripta', m.id, 10, 8, 'p');
  p1.A.mapas.salvar(mp);
  await ate(() => p1.A.armazem.pendentes() === 0, 3000, 'não subiu');
  const uid = uidDe(ap1);
  igual([remoto(uid, 'fichas', f.id).nome, remoto(uid, 'mesas', m.id).nome, remoto(uid, 'mapas', mp.id).nome], ['Caio do celular', 'Campanha da Cripta', 'Cripta']);
  igual(Object.keys(fb.banco.contas[uid].indice).sort(), ['fichas', 'mapas', 'mesas']);
  const p2 = await entrarEm(aparelho(), 'caio@exemplo.com');
  igual(JSON.stringify(p2.A.armazem.obter(f.id)), JSON.stringify(p1.A.armazem.obter(f.id)), 'a ficha chegou diferente');
  igual(JSON.stringify(p2.A.mesas.obter(m.id)), JSON.stringify(p1.A.mesas.obter(m.id)), 'a mesa chegou diferente');
  igual(JSON.stringify(p2.A.mapas.obter(mp.id)), JSON.stringify(p1.A.mapas.obter(mp.id)), 'o mapa chegou diferente');
  p1.fechar(); p2.fechar();
});
teste('Mudança e exclusão feitas num aparelho chegam no outro', async () => {
  const ap1 = await novaConta('duda@exemplo.com'), p1 = await abrirConectado(ap1);
  const f = ficha(p1, 'Duda');
  p1.A.armazem.salvar(f);
  await ate(() => p1.A.armazem.pendentes() === 0, 3000, 'não subiu');
  const ap2 = aparelho(), p2 = await entrarEm(ap2, 'duda@exemplo.com');
  certo(p2.A.armazem.obter(f.id), 'não chegou');
  const f1 = p1.A.armazem.obter(f.id);
  f1.nome = 'Duda, a Brava';
  p1.A.armazem.salvar(f1, true);                       /* como quem digita: a escrita espera um pouco */
  igual(p1.A.armazem.pendentes(), 1);
  await ate(() => p1.A.armazem.pendentes() === 0, 3000, 'a mudança não subiu');
  await p2.A.nuvem.sincronizar();
  igual(p2.A.armazem.obter(f.id).nome, 'Duda, a Brava');
  p1.A.armazem.excluir(f.id);
  await ate(() => !remoto(uidDe(ap1), 'fichas', f.id), 3000, 'não apagou na conta');
  await p2.A.nuvem.sincronizar();
  igual(p2.A.armazem.obter(f.id), null, 'continuou no outro aparelho');
  certo(!JSON.parse(ap2.guardado.get('forja.fichas.v1.' + uidDe(ap2)))[f.id], 'continuou na cópia do outro aparelho');
  p1.fechar(); p2.fechar();
});
teste('A cópia de cada conta fica separada da de quem usa o navegador sem conta', async () => {
  const ap = await novaConta('eli@exemplo.com');
  ap.guardado.set('forja.fichas.v1', JSON.stringify({ visit1: Object.assign({}, bruta, { id: 'visit1', nome: 'Sem conta' }) }));
  const p = await abrirConectado(ap);
  igual(p.A.armazem.obter('visit1'), null, 'a ficha sem conta entrou na conta sozinha');
  const f = ficha(p, 'Eli');
  p.A.armazem.salvar(f);
  await ate(() => p.A.armazem.pendentes() === 0, 3000, 'não subiu');
  certo(JSON.parse(ap.guardado.get('forja.fichas.v1.' + uidDe(ap)))[f.id], 'a cópia da conta não tem a ficha');
  certo(!JSON.parse(ap.guardado.get('forja.fichas.v1'))[f.id], 'a ficha da conta caiu na pasta sem conta');
  igual(p.A.chaveLocal('forja.rascunho'), 'forja.rascunho.' + uidDe(ap));
  p.fechar();
});

grupo('Sem internet, token vencido e sessão que termina');
teste('Sem internet: fica no aparelho (sem enxurrada de avisos) e sobe quando a conexão volta', async () => {
  const ap = await novaConta('fil@exemplo.com'), p = await abrirConectado(ap);
  fb.cair();
  const f = ficha(p, 'Fil');
  p.A.armazem.salvar(f);
  try {
    await ate(() => p.A.armazem.estado() === 'offline', 3000, 'não percebeu que caiu');
    const f1 = p.A.armazem.obter(f.id);
    f1.nome = 'Fil sem rede';
    p.A.armazem.salvar(f1);
    await esperar(100);
    igual(p.avisos, [], 'avisos');
    certo(p.A.armazem.pendentes() >= 1, 'não conta como pendente');
    igual(JSON.parse(ap.guardado.get('forja.fichas.v1.' + uidDe(ap)))[f.id].nome, 'Fil sem rede');
  } finally { fb.voltar(); }
  await p.A.nuvem.sincronizar();
  await ate(() => remoto(uidDe(ap), 'fichas', f.id) && remoto(uidDe(ap), 'fichas', f.id).nome === 'Fil sem rede' && p.A.armazem.pendentes() === 0, 4000, 'não subiu quando voltou');
  await ate(() => conectada(p), 2000, 'o estado não voltou para a conta');
  p.fechar();
});
teste('Ficha criada enquanto a conta é conferida não some', async () => {
  const ap = await novaConta('gil@exemplo.com'), p = await abrirConectado(ap);
  fb.atrasarIndice(400);
  let f;
  try {
    const conferindo = p.A.nuvem.sincronizar();
    await esperar(60);
    f = ficha(p, 'Gil');
    p.A.armazem.salvar(f);
    await ate(() => remoto(uidDe(ap), 'fichas', f.id), 2000, 'não subiu');
    await conferindo;
  } finally { fb.atrasarIndice(0); }
  certo(p.A.armazem.obter(f.id), 'a ficha sumiu depois da conferida');
  await p.A.nuvem.sincronizar();
  certo(p.A.armazem.obter(f.id), 'a ficha sumiu na conferida seguinte');
  p.fechar();
});
teste('Token vencido: renova sozinho e continua salvando', async () => {
  const ap = await novaConta('hel@exemplo.com'), p = await abrirConectado(ap);
  const antes = JSON.parse(ap.guardado.get(GUARDA)).idToken;
  fb.vencerTokens();
  const f = ficha(p, 'Hel');
  p.A.armazem.salvar(f);
  await ate(() => remoto(uidDe(ap), 'fichas', f.id), 3000, 'não subiu com o token novo');
  certo(JSON.parse(ap.guardado.get(GUARDA)).idToken !== antes, 'não guardou o token novo');
  igual([p.A.armazem.estado(), p.avisos], ['nuvem', []]);
  p.fechar();
});
teste('Senha trocada em outro aparelho: a sessão termina, nada se perde, e volta ao entrar com a senha nova', async () => {
  const ap1 = await novaConta('ivo@exemplo.com'), p1 = await abrirConectado(ap1);
  const f = ficha(p1, 'Ivo');
  p1.A.armazem.salvar(f);
  await ate(() => p1.A.armazem.pendentes() === 0, 3000, 'não subiu');
  const p2 = await entrarEm(aparelho(), 'ivo@exemplo.com');
  await p2.A.nuvem.trocarSenha(SENHA, 'senha-nova-456');
  fb.vencerTokens();                                   /* o token de 1 hora do primeiro aparelho venceu */
  const f1 = p1.A.armazem.obter(f.id);
  f1.nome = 'Ivo, mudado depois';
  p1.A.armazem.salvar(f1);
  await ate(() => p1.A.armazem.estado() === 'sessao', 3000, 'a sessão não terminou');
  certo(p1.A.nuvem.sessao().expirada && JSON.parse(ap1.guardado.get(GUARDA)).expirada, 'não marcou a sessão vencida');
  igual(p1.A.armazem.obter(f.id).nome, 'Ivo, mudado depois');
  p1.fechar();
  const q = pagina(ap1);                               /* recarregou: mostra a cópia daqui e pede para entrar */
  await esperar(50);
  igual([q.A.armazem.estado(), q.A.armazem.obter(f.id).nome], ['sessao', 'Ivo, mudado depois']);
  igual((await falhaDe(q.A.nuvem.entrar('ivo@exemplo.com', SENHA))).code, 'INVALID_LOGIN_CREDENTIALS');
  q.fechar();
  const r = await entrarEm(ap1, 'ivo@exemplo.com', 'senha-nova-456');
  await ate(() => (remoto(uidDe(ap1), 'fichas', f.id) || {}).nome === 'Ivo, mudado depois', 3000, 'o que mudou sem sessão não subiu');
  await p2.A.nuvem.sincronizar();
  igual(p2.A.armazem.obter(f.id).nome, 'Ivo, mudado depois');
  r.fechar(); p2.fechar();
});

grupo('Cuidados');
teste('Item estragado no banco é ignorado sem travar o resto (e sem buscar de novo à toa)', async () => {
  const ap = await novaConta('juno@exemplo.com'), p = await abrirConectado(ap);
  const f = ficha(p, 'Juno');
  p.A.armazem.salvar(f);
  await ate(() => p.A.armazem.pendentes() === 0, 3000, 'não subiu');
  const pasta = fb.banco.contas[uidDe(ap)];
  pasta.indice.fichas.ruim = '2026-01-01T00:00:00.000Z';
  pasta.dados.fichas.ruim = { t: '2026-01-01T00:00:00.000Z', j: '{quebrado' };
  await p.A.nuvem.sincronizar();
  igual([p.A.armazem.obter('ruim'), !!p.A.armazem.obter(f.id)], [null, true]);
  const buscas = () => fb.log.filter(l => l.endsWith('/ruim.json')).length;
  const n = buscas();
  await p.A.nuvem.sincronizar();
  igual(buscas(), n, 'buscou o item estragado de novo');
  p.fechar();
});
teste('Apagar a conta pede a senha e tira tudo do banco', async () => {
  const ap = await novaConta('lua@exemplo.com'), p = await abrirConectado(ap);
  p.A.armazem.salvar(ficha(p, 'Lua'));
  await ate(() => p.A.armazem.pendentes() === 0, 3000, 'não subiu');
  const uid = uidDe(ap);
  igual((await falhaDe(p.A.nuvem.apagarConta('errada-123'))).code, 'INVALID_LOGIN_CREDENTIALS');
  certo(fb.banco.contas[uid], 'apagou com a senha errada');
  await p.A.nuvem.apagarConta(SENHA);
  igual([fb.banco.contas[uid], fb.usuario('lua@exemplo.com'), p.A.nuvem.sessao(), ap.guardado.get(GUARDA)], [undefined, null, null, undefined]);
});
teste('Sair: a sessão sai deste navegador', async () => {
  const ap = await novaConta('mel@exemplo.com'), p = await abrirConectado(ap);
  const uid = p.A.nuvem.sair();
  igual([uid.length > 5, p.A.nuvem.sessao(), ap.guardado.has(GUARDA)], [true, null, false]);
  const q = pagina(ap);
  igual([q.A.armazem.modo(), q.A.armazem.estado()], ['local', 'local']);
});

(async () => {
  fb = await firebase.iniciar();
  let ok = 0, falhas = 0;
  try {
    for (const t of fila) {
      if (t.grupo) { console.log('\n' + t.grupo); continue; }
      try { await t.fn(); ok++; console.log('  ok      ' + t.nome); }
      catch (e) { falhas++; console.log('  FALHOU  ' + t.nome + '\n          ' + (e && e.stack || e)); }
    }
  } finally { await fb.fechar(); }
  console.log('\n' + ok + ' ok, ' + falhas + ' falha(s).');
  process.exitCode = falhas ? 1 : 0;
})();
