/* Forja de Heróis — a conta com e-mail e senha (fora do Claude). Fala direto com o Firebase pela API REST,
   sem bibliotecas: Firebase Authentication (criar conta, entrar, senha nova) e Realtime Database (os dados).
   A configuração fica em js/nuvem-config.js; sem ela, A.nuvem.configurada() é false e nada aqui é usado.

   No banco, cada pessoa tem só a própria pasta (as regras de CONTAS.md garantem que ninguém mais lê):
     contas/<id da pessoa>/indice/<coleção>/<id> = "atualizado"       (pequeno: dá para conferir sempre)
     contas/<id da pessoa>/dados/<coleção>/<id>  = { t: "atualizado", j: "<o item em JSON>" }
   coleção = fichas | mesas | mapas. O item vai como texto (j) porque o banco não guarda listas vazias e
   não aceita alguns caracteres nas chaves; assim cada ficha volta exatamente como foi.

   A.nuvem.db() imita o pedaço do banco do Claude que js/armazem.js usa (collection(nome).doc(id).set/delete
   e onSnapshot), então as três coleções sincronizam com o mesmo código dos dois jeitos. As mudanças de
   outros aparelhos chegam conferindo o índice a cada 30 s (e quando a aba volta a aparecer ou a internet volta). */
window.APP = window.APP || {};
(function (A) {
  'use strict';
  const GUARDA = 'forja.conta.v1';
  const COLECOES = ['fichas', 'mesas', 'mapas'];
  const ID_OK = /^[A-Za-z0-9_-]{1,64}$/;
  const UID_OK = /^[A-Za-z0-9_-]{6,128}$/;
  const SONDA_MS = 30000;
  const local = host => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host);
  /* testes: window.__forjaNuvemTeste = { sonda: ms } */
  const T = window.__forjaNuvemTeste || {};

  /* ---------- configuração ---------- */
  function lerConfig() {
    const c = window.FORJA_NUVEM || {};
    const url = s => {
      try { const u = new URL(String(s || '').trim()); return u.protocol === 'https:' || (u.protocol === 'http:' && local(u.hostname)) ? u : null; }
      catch (e) { return null; }
    };
    const db = url(c.databaseURL);
    const apiKey = typeof c.apiKey === 'string' && /^[A-Za-z0-9_-]{10,80}$/.test(c.apiKey.trim()) ? c.apiKey.trim() : '';
    if (!db || !apiKey) return null;
    /* o banco do Firebase mora sempre num destes endereços (fora deles, só um servidor de testes no computador) */
    if (db.protocol === 'https:' && !/(^|\.)(firebaseio\.com|firebasedatabase\.app)$/.test(db.hostname)) return null;
    /* authURL e tokenURL só existem para testes (um Firebase de mentira ou o emulador, no próprio computador) */
    const outro = (s, pad) => { const u = url(s); return u && local(u.hostname) ? String(s).trim() : pad; };
    return {
      apiKey, db: db.origin + db.pathname.replace(/\/+$/, ''),
      auth: outro(c.authURL, 'https://identitytoolkit.googleapis.com/v1/accounts:'),
      token: outro(c.tokenURL, 'https://securetoken.googleapis.com/v1/token')
    };
  }
  const CFG = lerConfig();

  /* ---------- erros ---------- */
  const erro = (code, extra) => Object.assign({ code, nuvem: true }, extra || {});
  const SAIU = ['TOKEN_EXPIRED', 'USER_DISABLED', 'USER_NOT_FOUND', 'INVALID_REFRESH_TOKEN', 'INVALID_GRANT_TYPE', 'MISSING_REFRESH_TOKEN', 'PROJECT_NUMBER_MISMATCH', 'INVALID_ID_TOKEN'];
  const ERRADOS = 'E-mail ou senha errados. Confira e tente de novo (ou use "Esqueci a senha").';
  const TERMINOU = 'Sua sessão terminou. Entre de novo.';
  const DESLIGADO = 'O login com e-mail e senha não está ligado neste site. Quem cuida do site precisa ativar no Firebase (veja CONTAS.md).';
  const MSG = {
    EMAIL_EXISTS: 'Já existe uma conta com esse e-mail. Use "Entrar" (ou "Esqueci a senha").',
    INVALID_EMAIL: 'Esse e-mail não parece certo. Confira se não faltou nada.',
    MISSING_EMAIL: 'Escreva o seu e-mail.',
    MISSING_PASSWORD: 'Escreva a senha.',
    WEAK_PASSWORD: 'Senha fraca demais: use pelo menos 8 caracteres.',
    EMAIL_NOT_FOUND: ERRADOS, INVALID_PASSWORD: ERRADOS, INVALID_LOGIN_CREDENTIALS: ERRADOS,
    USER_DISABLED: 'Esta conta foi desativada por quem cuida do site.',
    USER_NOT_FOUND: 'Esta conta não existe mais.',
    TOO_MANY_ATTEMPTS_TRY_LATER: 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.',
    OPERATION_NOT_ALLOWED: DESLIGADO, PASSWORD_LOGIN_DISABLED: DESLIGADO, CONFIGURATION_NOT_FOUND: DESLIGADO,
    CREDENTIAL_TOO_OLD_LOGIN_AGAIN: 'Por segurança, saia e entre de novo antes de fazer isso.',
    TOKEN_EXPIRED: TERMINOU, INVALID_ID_TOKEN: TERMINOU, INVALID_REFRESH_TOKEN: TERMINOU, sessao: TERMINOU,
    API: 'A configuração das contas deste site está errada (a apiKey). Quem cuida do site deve conferir o js/nuvem-config.js.',
    offline: 'Sem conexão com a internet. Confira a rede e tente de novo.',
    config: 'As contas ainda não foram ligadas neste site.',
    invalid_argument: 'O banco das contas recusou. Quem cuida do site deve conferir as regras do Realtime Database (CONTAS.md).',
    upstream_error: 'O servidor das contas não respondeu direito. Tente de novo em instantes.',
    unavailable: 'O servidor das contas não respondeu direito. Tente de novo em instantes.'
  };
  const msg = e => MSG[(e && e.code) || e] || MSG.upstream_error;

  /* ---------- sessão (fica neste navegador) ---------- */
  function lerSessao() {
    try {
      const o = JSON.parse(A.ls.get(GUARDA) || 'null');
      if (o && typeof o === 'object' && UID_OK.test(o.uid || '') && typeof o.email === 'string') return o;
    } catch (e) { /* guardado estragado */ }
    return null;
  }
  let sessao = CFG ? lerSessao() : null;
  function guardar(s) {
    sessao = s;
    if (s) A.ls.set(GUARDA, JSON.stringify(s)); else A.ls.del(GUARDA);
  }
  const logada = () => !!(CFG && sessao && !sessao.expirada && sessao.refreshToken);

  /* As coleções: o que já veio do banco (cache) e quem ouve; uma conferida do índice serve às três.
     relogio marca as escritas daqui: um índice pedido antes de uma escrita terminar não diz nada
     sobre aquele item (senão uma ficha recém-criada "sumiria" por um instante). */
  const COL = {};
  COLECOES.forEach(n => { COL[n] = { cache: new Map(), ouvintes: new Set(), primeira: true, forcar: false, mexendo: new Map(), mexidoEm: new Map(), ruins: new Map() }; });
  let tSonda = 0, sondando = null, ligado = false, relogio = 0;

  /* estado da ligação: 'ok' | 'offline' | 'sessao' (a sessão terminou: precisa entrar de novo) */
  let rede = 'ok';
  const ouvintesEstado = new Set();
  function mudarRede(st) {
    if (st === rede) return;
    const antes = rede;
    rede = st;
    if (st === 'offline') COLECOES.forEach(n => { COL[n].forcar = true; });   /* quando voltar, avisa o armazém mesmo sem mudança */
    ouvintesEstado.forEach(f => { try { f(st); } catch (e) { console.error(e); } });
    if (antes === 'offline' && st === 'ok') setTimeout(sondar, 0);           /* voltou: confere a conta (e o que ficou para subir) */
  }
  function terminou() {
    if (sessao && !sessao.expirada) guardar({ uid: sessao.uid, email: sessao.email, expirada: true });
    mudarRede('sessao');
  }
  const semRede = () => typeof navigator !== 'undefined' && navigator.onLine === false;

  /* ---------- Firebase Authentication ---------- */
  async function chamar(url, corpo, form, extras) {
    if (semRede()) throw erro('offline');
    let r, j = null;
    try {
      r = await fetch(url, { method: 'POST', cache: 'no-store',
        headers: Object.assign({ 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json' }, extras),
        body: form ? new URLSearchParams(corpo).toString() : JSON.stringify(corpo) });
    } catch (e) { throw erro('offline'); }
    try { j = await r.json(); } catch (e) { j = null; }
    if (!r.ok) {
      const m = j && j.error ? (typeof j.error === 'string' ? j.error : j.error.message) : '';
      throw erro(String(m || '').split(/[\s:]/)[0] || 'upstream_error', { status: r.status });
    }
    return j || {};
  }
  const exigir = () => { if (!CFG) throw erro('config'); };
  const urlAuth = acao => CFG.auth + acao + '?key=' + encodeURIComponent(CFG.apiKey);
  function abrirSessao(j, email) {
    if (!j || !UID_OK.test(j.localId || '') || !j.idToken || !j.refreshToken) throw erro('upstream_error');
    guardar({ uid: j.localId, email: String(j.email || email || ''), idToken: j.idToken, refreshToken: j.refreshToken,
      expira: Date.now() + (Number(j.expiresIn) || 3600) * 1000 });
    mudarRede('ok');
    return { uid: sessao.uid, email: sessao.email };
  }
  const limparEmail = e => String(e || '').trim().slice(0, 200);
  async function criarConta(email, senha) {
    exigir();
    return abrirSessao(await chamar(urlAuth('signUp'), { email: limparEmail(email), password: String(senha || ''), returnSecureToken: true }), email);
  }
  async function entrar(email, senha) {
    exigir();
    return abrirSessao(await chamar(urlAuth('signInWithPassword'), { email: limparEmail(email), password: String(senha || ''), returnSecureToken: true }), email);
  }
  async function esqueciSenha(email) {
    exigir();
    /* X-Firebase-Locale: o Firebase manda o e-mail de senha nova em português */
    await chamar(urlAuth('sendOobCode'), { requestType: 'PASSWORD_RESET', email: limparEmail(email) }, false, { 'X-Firebase-Locale': 'pt-BR' });
  }
  /* Trocar a senha e apagar a conta pedem a senha de novo (o Firebase quer um login recente). */
  async function reentrar(senha) {
    exigir();
    if (!sessao) throw erro('sessao');
    const uid = sessao.uid, j = await chamar(urlAuth('signInWithPassword'), { email: sessao.email, password: String(senha || ''), returnSecureToken: true });
    if (j.localId !== uid) throw erro('INVALID_LOGIN_CREDENTIALS');
    return abrirSessao(j, sessao.email);
  }
  async function trocarSenha(atual, nova) {
    await reentrar(atual);
    return abrirSessao(await chamar(urlAuth('update'), { idToken: sessao.idToken, password: String(nova || ''), returnSecureToken: true }), sessao.email);
  }
  async function apagarConta(senha) {
    await reentrar(senha);
    const uid = sessao.uid;
    await pedirDb('DELETE', '/contas/' + uid);               /* primeiro os dados; depois a conta */
    await chamar(urlAuth('delete'), { idToken: sessao.idToken });
    parar();
    guardar(null);
    return uid;
  }
  function sair() {
    parar();
    const uid = sessao ? sessao.uid : '';
    guardar(null);
    return uid;
  }

  /* O token de acesso vale 1 hora; renova pelo refreshToken um pouco antes de vencer. */
  let renovando = null;
  function token(forcar) {
    if (!logada()) return Promise.reject(erro('sessao'));
    if (!forcar && sessao.idToken && Date.now() < (sessao.expira || 0) - 120000) return Promise.resolve(sessao.idToken);
    if (!renovando) {
      const s = sessao;
      renovando = chamar(CFG.token + '?key=' + encodeURIComponent(CFG.apiKey), { grant_type: 'refresh_token', refresh_token: s.refreshToken }, true)
        .then(j => {
          if (sessao !== s) throw erro('sessao');
          if (!j.id_token) throw erro('upstream_error');
          guardar(Object.assign({}, s, { idToken: j.id_token, refreshToken: j.refresh_token || s.refreshToken, expira: Date.now() + (Number(j.expires_in) || 3600) * 1000 }));
          return sessao.idToken;
        }, e => {
          if (SAIU.includes(e.code)) { terminou(); throw erro('sessao'); }
          if (e.code === 'offline') mudarRede('offline');
          throw e;
        })
        .finally(() => { renovando = null; });
    }
    return renovando;
  }

  /* ---------- Realtime Database ---------- */
  async function pedirDb(metodo, caminho, corpo) {
    for (let vez = 0; vez < 2; vez++) {
      if (semRede()) { mudarRede('offline'); throw erro('offline'); }
      const tok = await token(vez > 0);
      let r;
      try {
        r = await fetch(CFG.db + caminho + '.json?auth=' + encodeURIComponent(tok), {
          method: metodo, cache: 'no-store',
          headers: corpo !== undefined ? { 'Content-Type': 'application/json' } : {},
          body: corpo !== undefined ? JSON.stringify(corpo) : undefined
        });
      } catch (e) { mudarRede('offline'); throw erro('offline'); }
      if (r.status === 401 && vez === 0) continue;       /* token vencido no caminho: renova e tenta de novo */
      mudarRede('ok');
      if (!r.ok) throw erro(r.status === 401 || r.status === 403 || r.status === 400 ? 'invalid_argument' : r.status >= 500 ? 'unavailable' : 'upstream_error', { status: r.status });
      const txt = await r.text();
      return txt ? JSON.parse(txt) : null;
    }
    throw erro('invalid_argument');
  }

  const pasta = () => '/contas/' + sessao.uid;
  const copia = o => JSON.parse(JSON.stringify(o));
  function emitir(c, sairam) {
    const docs = [...c.cache].map(([id, v]) => Object.freeze({ id, exists: true, data: () => copia(v.obj) }));
    const snap = Object.freeze({ metadata: { fromCache: false }, docs, docChanges: () => sairam.map(id => ({ type: 'removed', doc: { id } })) });
    c.ouvintes.forEach(o => { try { o.next(snap); } catch (e) { console.error(e); } });
  }
  function guardarNoCache(c, id, v, t) {
    let obj = null;
    try { if (v && typeof v === 'object' && typeof v.j === 'string') obj = JSON.parse(v.j); } catch (e) { obj = null; }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) { c.ruins.set(id, t); return; }   /* estragado: não busca de novo à toa */
    c.ruins.delete(id);
    c.cache.set(id, { t: String(v.t || t), obj });
  }
  function avisarErro(e) {
    COLECOES.forEach(n => { const c = COL[n]; c.ouvintes.forEach(o => { if (o.erro) try { o.erro(e); } catch (x) { console.error(x); } }); c.ouvintes.clear(); });
  }
  function sondar() {
    if (!logada() || !ligado || !COLECOES.some(n => COL[n].ouvintes.size)) return Promise.resolve();
    if (sondando) return sondando;
    sondando = (async () => {
      const marca = relogio;
      const ind = await pedirDb('GET', pasta() + '/indice');
      for (const nome of COLECOES) {
        const c = COL[nome];
        if (!c.ouvintes.size) continue;
        const confiavel = id => !(c.mexendo.get(id) > 0) && !((c.mexidoEm.get(id) || 0) > marca);
        const remoto = ind && ind[nome] && typeof ind[nome] === 'object' ? ind[nome] : {};
        const mudaram = Object.keys(remoto).filter(id => ID_OK.test(id) && confiavel(id) && c.ruins.get(id) !== String(remoto[id]) &&
          (!c.cache.has(id) || c.cache.get(id).t !== String(remoto[id])));
        if (mudaram.length > 6) {
          const tudo = (await pedirDb('GET', pasta() + '/dados/' + nome)) || {};
          mudaram.forEach(id => { if (confiavel(id)) guardarNoCache(c, id, tudo[id], String(remoto[id])); });
        } else {
          for (const id of mudaram) {
            const v = await pedirDb('GET', pasta() + '/dados/' + nome + '/' + id);
            if (confiavel(id)) guardarNoCache(c, id, v, String(remoto[id]));
          }
        }
        const sairam = [...c.cache.keys()].filter(id => !Object.prototype.hasOwnProperty.call(remoto, id) && confiavel(id));
        sairam.forEach(id => c.cache.delete(id));
        const novos = mudaram.filter(id => c.cache.has(id)).length;
        if (c.primeira || c.forcar || novos || sairam.length) { c.primeira = false; c.forcar = false; emitir(c, sairam); }
      }
    })().catch(e => {
      const code = e && e.code;
      if (code === 'sessao' || code === 'invalid_argument') avisarErro(erro(code));
      else if (code !== 'offline') console.warn('[conta] não deu para conferir a conta agora', e);
    }).finally(() => { sondando = null; });
    return sondando;
  }
  function aoVoltar() { if (!document.hidden) sondar(); }
  function ligar() {
    if (ligado) return;
    ligado = true;
    tSonda = setInterval(() => { if (!document.hidden) sondar(); }, T.sonda || SONDA_MS);
    document.addEventListener('visibilitychange', aoVoltar);
    window.addEventListener('online', aoVoltar);
  }
  function parar() {
    ligado = false;
    clearInterval(tSonda);
    document.removeEventListener('visibilitychange', aoVoltar);
    window.removeEventListener('online', aoVoltar);
    COLECOES.forEach(n => { const c = COL[n]; c.ouvintes.clear(); c.cache.clear(); c.ruins.clear(); c.primeira = true; c.forcar = false; });
  }
  /* Marca uma escrita daqui enquanto ela acontece (veja relogio). */
  async function mexer(c, id, fn) {
    c.mexendo.set(id, (c.mexendo.get(id) || 0) + 1);
    try { return await fn(); }
    finally { c.mexendo.set(id, c.mexendo.get(id) - 1); c.mexidoEm.set(id, ++relogio); }
  }
  function colecao(nome) {
    if (!COLECOES.includes(nome)) throw erro('invalid_argument');
    const c = COL[nome];
    return Object.freeze({
      doc(id) {
        if (!ID_OK.test(id)) throw erro('invalid_argument');
        return Object.freeze({
          set: obj => mexer(c, id, async () => {
            const t = String(obj && obj.atualizado ? obj.atualizado : new Date().toISOString()).slice(0, 40);
            const j = JSON.stringify(obj);
            await pedirDb('PATCH', pasta(), { ['dados/' + nome + '/' + id]: { t, j }, ['indice/' + nome + '/' + id]: t });
            c.cache.set(id, { t, obj: JSON.parse(j) });
          }),
          delete: () => mexer(c, id, async () => {
            await pedirDb('PATCH', pasta(), { ['dados/' + nome + '/' + id]: null, ['indice/' + nome + '/' + id]: null });
            c.cache.delete(id);
          })
        });
      },
      onSnapshot(next, erroFn) {
        const o = { next, erro: erroFn };
        c.ouvintes.add(o);
        c.primeira = true;
        ligar();
        setTimeout(sondar, 0);
        return () => { c.ouvintes.delete(o); };
      }
    });
  }

  A.nuvem = {
    configurada: () => !!CFG,
    /* { uid, email, expirada } ou null; expirada = a conta é desta pessoa, mas precisa entrar de novo */
    sessao: () => (CFG && sessao ? { uid: sessao.uid, email: sessao.email, expirada: !!sessao.expirada } : null),
    ativa: logada,
    criarConta, entrar, sair, esqueciSenha, trocarSenha, apagarConta,
    /* a página vai recarregar: para de conferir a conta */
    parar,
    db: () => Object.freeze({ collection: colecao }),
    sincronizar: () => { COLECOES.forEach(n => { COL[n].forcar = true; }); return sondar(); },
    estado: () => rede,
    aoEstado(f) { ouvintesEstado.add(f); return () => ouvintesEstado.delete(f); },
    msg, GUARDA
  };
})(window.APP);
