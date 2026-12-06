/* Um Firebase de mentira para testar as contas (js/nuvem.js) sem internet e sem projeto de verdade.
   Faz só o pedaço que o app usa, do mesmo jeito que a API REST do Firebase:
     - Authentication: /v1/accounts:signUp, :signInWithPassword, :sendOobCode, :update, :delete e /v1/token
     - Realtime Database: GET, PATCH (vários caminhos de uma vez), PUT e DELETE em /<caminho>.json?auth=<token>
   com a mesma regra do CONTAS.md: cada pessoa só lê e grava em contas/<o próprio id>. Tudo na memória.

   Nos testes:   const fb = await require('./firebase-falso.js').iniciar();   ... fb.url ...   await fb.fechar();
   No navegador: node testes/firebase-falso.js 8302    (e um js/nuvem-config.js apontando para http://127.0.0.1:8302)
   Truques para os testes: fb.cair() / fb.voltar() (internet caída), fb.vencerTokens() (todo idToken vence),
   fb.atrasarIndice(ms) (a leitura do índice demora), fb.emails (os "e-mails" de senha nova) e fb.idiomas
   (o idioma pedido para cada um, no cabeçalho X-Firebase-Locale). */
'use strict';
const http = require('http'), crypto = require('crypto');

const CHAVE_PADRAO = 'chave-de-teste-123';
const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const aleatorio = n => crypto.randomBytes(n).toString('base64').replace(/[^A-Za-z0-9]/g, '').slice(0, n);

function iniciar(op) {
  op = op || {};
  const CHAVE = op.chave || CHAVE_PADRAO;
  const vida = op.vidaToken || 3600;
  const porEmail = new Map(), porUid = new Map();
  const idTokens = new Map();      /* idToken -> { uid, expira } */
  const refreshTokens = new Map(); /* refreshToken -> { uid, geracao } */
  const banco = {};
  const log = [], emails = [], idiomas = [];
  let fora = false, atrasoIndice = 0;

  /* ---------- Authentication ---------- */
  const falha = (res, msg, status) => responder(res, status || 400, { error: { code: status || 400, message: msg, errors: [{ message: msg, domain: 'global', reason: 'invalid' }] } });
  function emitir(u) {
    const idToken = 'id.' + aleatorio(24), refreshToken = 'rt.' + aleatorio(24);
    idTokens.set(idToken, { uid: u.uid, expira: Date.now() + vida * 1000 });
    refreshTokens.set(refreshToken, { uid: u.uid, geracao: u.geracao });
    return { idToken, refreshToken, expiresIn: String(vida) };
  }
  function quem(idToken) {
    const t = idTokens.get(idToken || '');
    if (!t || t.expira < Date.now()) return null;
    return porUid.get(t.uid) || null;
  }
  function auth(acao, corpo, res, idioma) {
    if (acao === 'signUp') {
      const email = String(corpo.email || '').trim().toLowerCase(), senha = corpo.password;
      if (!email) return falha(res, 'MISSING_EMAIL');
      if (!EMAIL_OK.test(email)) return falha(res, 'INVALID_EMAIL');
      if (!senha) return falha(res, 'MISSING_PASSWORD');
      if (String(senha).length < 6) return falha(res, 'WEAK_PASSWORD : Password should be at least 6 characters');
      if (porEmail.has(email)) return falha(res, 'EMAIL_EXISTS');
      const u = { uid: aleatorio(28), email, senha: String(senha), geracao: 1, desativado: false };
      porEmail.set(email, u); porUid.set(u.uid, u);
      return responder(res, 200, Object.assign({ kind: 'identitytoolkit#SignupNewUserResponse', email, localId: u.uid }, emitir(u)));
    }
    if (acao === 'signInWithPassword') {
      const email = String(corpo.email || '').trim().toLowerCase();
      if (!email) return falha(res, 'INVALID_EMAIL');
      if (!corpo.password) return falha(res, 'MISSING_PASSWORD');
      const u = porEmail.get(email);
      /* como no Firebase com a proteção contra descobrir e-mails: não diz se o erro foi o e-mail ou a senha */
      if (!u || u.senha !== String(corpo.password)) return falha(res, 'INVALID_LOGIN_CREDENTIALS');
      if (u.desativado) return falha(res, 'USER_DISABLED');
      return responder(res, 200, Object.assign({ kind: 'identitytoolkit#VerifyPasswordResponse', email, localId: u.uid, registered: true, displayName: '' }, emitir(u)));
    }
    if (acao === 'sendOobCode') {
      if (corpo.requestType !== 'PASSWORD_RESET') return falha(res, 'INVALID_REQ_TYPE');
      const email = String(corpo.email || '').trim().toLowerCase();
      if (!EMAIL_OK.test(email)) return falha(res, 'INVALID_EMAIL');
      if (porEmail.has(email)) { emails.push(email); idiomas.push(String(idioma || '')); }
      return responder(res, 200, { kind: 'identitytoolkit#GetOobConfirmationCodeResponse', email });
    }
    if (acao === 'update') {
      const u = quem(corpo.idToken);
      if (!u) return falha(res, 'INVALID_ID_TOKEN');
      if (corpo.password != null) {
        if (String(corpo.password).length < 6) return falha(res, 'WEAK_PASSWORD : Password should be at least 6 characters');
        u.senha = String(corpo.password);
        u.geracao++;                       /* senha nova: os outros aparelhos não renovam mais o token */
      }
      return responder(res, 200, Object.assign({ kind: 'identitytoolkit#SetAccountInfoResponse', localId: u.uid, email: u.email }, corpo.returnSecureToken ? emitir(u) : {}));
    }
    if (acao === 'delete') {
      const u = quem(corpo.idToken);
      if (!u) return falha(res, 'INVALID_ID_TOKEN');
      porEmail.delete(u.email); porUid.delete(u.uid);
      return responder(res, 200, { kind: 'identitytoolkit#DeleteAccountResponse' });
    }
    return falha(res, 'NOT_FOUND', 404);
  }
  function renovar(form, res) {
    if (form.get('grant_type') !== 'refresh_token') return falha(res, 'INVALID_GRANT_TYPE');
    const rt = form.get('refresh_token');
    if (!rt) return falha(res, 'MISSING_REFRESH_TOKEN');
    const t = refreshTokens.get(rt);
    if (!t) return falha(res, 'INVALID_REFRESH_TOKEN');
    const u = porUid.get(t.uid);
    if (!u) return falha(res, 'USER_NOT_FOUND');
    if (u.desativado) return falha(res, 'USER_DISABLED');
    if (t.geracao !== u.geracao) return falha(res, 'TOKEN_EXPIRED');
    const idToken = 'id.' + aleatorio(24);
    idTokens.set(idToken, { uid: u.uid, expira: Date.now() + vida * 1000 });
    return responder(res, 200, { access_token: idToken, expires_in: String(vida), token_type: 'Bearer', refresh_token: rt, id_token: idToken, user_id: u.uid, project_id: 'teste' });
  }

  /* ---------- Realtime Database ---------- */
  const CHAVE_RUIM = /[.$#[\]\/\x00-\x1f\x7f]/;
  function no(partes, criar) {
    let o = banco;
    for (const p of partes) {
      if (o[p] == null || typeof o[p] !== 'object') { if (!criar) return undefined; o[p] = {}; }
      o = o[p];
    }
    return o;
  }
  function ler(partes) {
    let o = banco;
    for (const p of partes) { if (o == null || typeof o !== 'object' || !(p in o)) return null; o = o[p]; }
    return o === undefined ? null : o;
  }
  /* o banco não guarda objetos vazios nem null */
  function limpo(v) {
    if (v === null || typeof v !== 'object') return v;
    const r = {};
    for (const k of Object.keys(v)) { const x = limpo(v[k]); if (x !== null && !(typeof x === 'object' && !Object.keys(x).length)) r[k] = x; }
    return r;
  }
  function podar(partes) {
    for (let i = partes.length; i > 0; i--) {
      const pai = ler(partes.slice(0, i - 1)), k = partes[i - 1];
      if (pai && typeof pai === 'object' && pai[k] && typeof pai[k] === 'object' && !Object.keys(pai[k]).length) delete pai[k];
    }
  }
  function gravar(partes, v) {
    v = limpo(v);
    if (!partes.length) throw new Error('raiz');
    const pai = no(partes.slice(0, -1), true), k = partes[partes.length - 1];
    if (v === null || (typeof v === 'object' && !Object.keys(v).length)) delete pai[k]; else pai[k] = v;
    podar(partes);
  }
  function chavesOk(v) {
    if (v === null || typeof v !== 'object') return true;
    return Object.keys(v).every(k => k && !CHAVE_RUIM.test(k) && chavesOk(v[k]));
  }
  async function db(metodo, caminho, q, corpo, res) {
    if (!caminho.endsWith('.json')) return responder(res, 404, { error: '404 Not Found' });
    const partes = caminho.slice(0, -5).split('/').filter(Boolean).map(decodeURIComponent);
    const t = idTokens.get(q.get('auth') || '');
    if (!t) return responder(res, 401, { error: 'Permission denied' });
    if (t.expira < Date.now()) return responder(res, 401, { error: 'Auth token is expired' });
    /* regra do CONTAS.md: contas/$uid só para auth.uid === $uid */
    if (partes[0] !== 'contas' || partes[1] !== t.uid) return responder(res, 401, { error: 'Permission denied' });
    if (metodo === 'GET') {
      const v = JSON.parse(JSON.stringify(ler(partes)));
      /* a leitura atrasada responde com o que havia quando o pedido chegou (como uma resposta que demora na rede) */
      if (atrasoIndice && partes[partes.length - 1] === 'indice') await new Promise(r => setTimeout(r, atrasoIndice));
      return responder(res, 200, v);
    }
    if (metodo === 'DELETE') { gravar(partes, null); return responder(res, 200, null); }
    let v;
    try { v = JSON.parse(corpo || 'null'); } catch (e) { return responder(res, 400, { error: 'Invalid data; couldn\'t parse JSON object, array, or value.' }); }
    if (metodo === 'PUT') {
      if (!chavesOk(v)) return responder(res, 400, { error: 'Invalid data; couldn\'t parse key beginning at 1:2.' });
      gravar(partes, v);
      return responder(res, 200, v);
    }
    if (metodo === 'PATCH') {
      if (!v || typeof v !== 'object' || Array.isArray(v)) return responder(res, 400, { error: 'Invalid data; couldn\'t parse JSON object.' });
      const alvos = Object.keys(v).map(k => [k.split('/').filter(Boolean), v[k]]);
      if (alvos.some(([p, x]) => !p.length || p.some(s => CHAVE_RUIM.test(s)) || !chavesOk(x))) return responder(res, 400, { error: 'Invalid data; couldn\'t parse key.' });
      alvos.forEach(([p, x]) => gravar(partes.concat(p), x));
      return responder(res, 200, v);
    }
    return responder(res, 405, { error: 'Method not allowed' });
  }

  /* ---------- o servidor ---------- */
  function responder(res, status, corpo) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-cache' });
    res.end(JSON.stringify(corpo));
  }
  const servidor = http.createServer((req, res) => {
    if (fora) { req.socket.destroy(); return; }
    const u = new URL(req.url, 'http://x');
    if (req.method === 'OPTIONS') {
      res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, PUT, PATCH, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-Firebase-Locale', 'Access-Control-Max-Age': '600' });
      res.end();
      return;
    }
    let corpo = '';
    req.setEncoding('utf8');
    req.on('data', c => { corpo += c; if (corpo.length > 12e6) req.socket.destroy(); });
    req.on('end', () => {
      log.push(req.method + ' ' + u.pathname);
      try {
        if (u.pathname.startsWith('/v1/accounts:') || u.pathname === '/v1/token') {
          if (req.method !== 'POST') return falha(res, 'NOT_FOUND', 404);
          if (u.searchParams.get('key') !== CHAVE) return falha(res, 'API key not valid. Please pass a valid API key.');
          if (u.pathname === '/v1/token') return renovar(new URLSearchParams(corpo), res);
          let j;
          try { j = JSON.parse(corpo || '{}'); } catch (e) { return falha(res, 'INVALID_JSON'); }
          return auth(u.pathname.slice('/v1/accounts:'.length), j || {}, res, req.headers['x-firebase-locale']);
        }
        Promise.resolve(db(req.method, u.pathname, u.searchParams, corpo, res)).catch(e => { console.error(e); responder(res, 500, { error: String(e) }); });
      } catch (e) { console.error(e); responder(res, 500, { error: String(e) }); }
    });
  });
  const conexoes = new Set();
  servidor.on('connection', s => { conexoes.add(s); s.on('close', () => conexoes.delete(s)); });

  return new Promise(ok => servidor.listen(op.porta || 0, '127.0.0.1', () => {
    const url = 'http://127.0.0.1:' + servidor.address().port;
    ok({
      url, chave: CHAVE, banco, log, emails, idiomas,
      /* o que o app põe em window.FORJA_NUVEM para usar este servidor */
      config: { apiKey: CHAVE, databaseURL: url, authURL: url + '/v1/accounts:', tokenURL: url + '/v1/token' },
      usuario: email => porEmail.get(String(email).toLowerCase()) || null,
      desativar(email) { const x = porEmail.get(String(email).toLowerCase()); if (x) x.desativado = true; },
      cair() { fora = true; conexoes.forEach(s => s.destroy()); },
      voltar() { fora = false; },
      vencerTokens() { idTokens.forEach(t => { t.expira = 0; }); },
      atrasarIndice(ms) { atrasoIndice = ms || 0; },
      fechar: () => new Promise(r => { conexoes.forEach(s => s.destroy()); servidor.close(() => r()); })
    });
  }));
}

module.exports = { iniciar, CHAVE_PADRAO };

if (require.main === module) {
  iniciar({ porta: Number(process.argv[2]) || 8302 }).then(fb => {
    console.log('Firebase de mentira em ' + fb.url);
    console.log('Para usar, ponha em js/nuvem-config.js: ' + JSON.stringify(fb.config));
  });
}
