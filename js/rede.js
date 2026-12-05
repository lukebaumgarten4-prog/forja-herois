/* Forja de Heróis — a mesa ao vivo fora do Claude: os navegadores se ligam direto, um com o outro (WebRTC).
   Para se acharem, eles trocam recados por servidores públicos e gratuitos de mensagens (MQTT por WebSocket),
   vários ao mesmo tempo: se um cair, os outros levam o recado. Os recados vão criptografados (AES-GCM) com
   uma chave tirada do código da mesa, e o nome do canal também sai do código: quem não sabe o código não lê
   nada. Depois que dois navegadores se ligam, tudo passa direto entre eles (dados, voz e tela, com a
   criptografia do próprio WebRTC). Se a rede de alguém não deixar a ligação direta, os dados da mesa seguem
   pelos servidores de mensagens; só a voz e a tela precisam da ligação direta.
   Para a tela da mesa (js/aovivo.js) funcionar igual dentro e fora do Claude, este arquivo imita as partes da
   API do Claude que ela usa (room, user e db) e acrescenta a voz e a tela (sala.midia).
   Testes: testes/rede.test.js (partes puras) e testes/mqtt-local.js (servidor de mensagens para testar sem os
   servidores públicos: veja o README). */
window.APP = window.APP || {};
(function (A) {
  'use strict';

  /* ---------- configuração ---------- */
  /* Servidores públicos de mensagens (os mesmos que a biblioteca Trystero usa por padrão). */
  const BROKERS = Object.freeze([
    Object.freeze({ url: 'wss://broker.emqx.io:8084/mqtt' }),
    Object.freeze({ url: 'wss://broker.hivemq.com:8884/mqtt' }),
    Object.freeze({ url: 'wss://test.mosquitto.org:8081/mqtt' }),
    Object.freeze({ url: 'wss://public.cloud.shiftr.io', usuario: 'public', senha: 'public' })
  ]);
  /* STUN: só ajuda cada navegador a descobrir o próprio endereço na internet; nenhuma conversa passa por ele. */
  const ICE = Object.freeze([Object.freeze({ urls: 'stun:stun.l.google.com:19302' }), Object.freeze({ urls: 'stun:stun.cloudflare.com:3478' })]);
  const RAIZ = 'forja-herois/v1/';
  const SAL = 'forja-herois/mesa-ao-vivo/v1';
  const ITERACOES = 100000;
  const VIVA = 30;                 /* keepalive do MQTT, em segundos */
  const BATIDA = 8000;             /* "oi" de tempos em tempos no canal da mesa */
  const SUMIU = 27000;             /* sem notícias por esse tempo (e sem ligação direta): a pessoa saiu */
  const ESPERA_REDE = 12000;       /* tempo para o primeiro servidor de mensagens responder ao entrar */
  const ESPERA_DIRETA = 12000;     /* sem ligação direta depois disso: os dados vão pelos servidores */
  const SEM_REDE = 60000;          /* sem servidor e sem ninguém ligado direto por esse tempo: a sala cai */
  const PEDACO_SINAL = 12000;      /* recados maiores que isto vão em pedaços */
  const PEDACO_DIRETO = 15000;
  const MAX_PARES = 12;
  const PEER = /^p[a-z0-9]{6,24}$/, UID = /^[a-z0-9]{8,32}$/, DOC = /^mesas-ao-vivo\/([a-z0-9]{8,32})$/;
  const NOME_OK = /^[a-z0-9][a-z0-9_.-]{0,47}$/;
  const GUARDA_UID = 'forja.vivo.uid', GUARDA_DOC = 'forja.vivo.doc';

  /* ---------- utilidades ---------- */
  const utf8 = s => new TextEncoder().encode(s);
  const deUtf8 = b => new TextDecoder().decode(b);
  const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  const clonar = o => JSON.parse(JSON.stringify(o));
  const LETRAS = 'abcdefghijklmnopqrstuvwxyz0123456789';
  function rnd(n) {
    const b = new Uint8Array(n);
    crypto.getRandomValues(b);
    let s = '';
    for (let i = 0; i < n; i++) s += LETRAS[b[i] % 36];
    return s;
  }
  function juntar(partes) {
    let n = 0;
    for (const p of partes) n += p.length;
    const out = new Uint8Array(n);
    let i = 0;
    for (const p of partes) { out.set(p, i); i += p.length; }
    return out;
  }
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* sem armazenamento */ } }
  };

  /* ---------- MQTT 3.1.1 (só o que a mesa usa: QoS 0, sem mensagens guardadas) ---------- */
  function tamanhoRestante(n) {
    const out = [];
    do {
      let d = n % 128;
      n = Math.floor(n / 128);
      if (n > 0) d |= 128;
      out.push(d);
    } while (n > 0);
    return out;
  }
  function texto16(s) {
    const b = utf8(s);
    if (b.length > 65535) throw new Error('texto longo demais para o MQTT');
    return juntar([[b.length >> 8, b.length & 255], b]);
  }
  const pacote = (primeiro, corpo) => juntar([[primeiro], tamanhoRestante(corpo.length), corpo]);
  function mqttConectar(id, usuario, senha, viva) {
    let flags = 0x02;                                    /* sessão limpa */
    const fim = [texto16(id)];
    if (usuario != null) { flags |= 0x80; fim.push(texto16(usuario)); }
    if (senha != null) { flags |= 0x40; fim.push(texto16(senha)); }
    return pacote(0x10, juntar([[0, 4, 77, 81, 84, 84, 4, flags, viva >> 8, viva & 255]].concat(fim)));
  }
  const mqttAssinar = (pid, topicos) => pacote(0x82, juntar([[pid >> 8, pid & 255]].concat(topicos.map(t => juntar([texto16(t), [0]])))));
  const mqttPublicar = (topico, dados) => pacote(0x30, juntar([texto16(topico), dados]));
  const mqttPing = () => new Uint8Array([0xC0, 0]);
  const mqttSair = () => new Uint8Array([0xE0, 0]);
  const mqttRecebido = pid => new Uint8Array([0x40, 2, pid >> 8, pid & 255]);
  /* Separa os pacotes inteiros que estão no buffer; um pacote pela metade volta em "resto". */
  function mqttLer(buf) {
    const pacotes = [];
    let i = 0;
    for (;;) {
      if (i + 2 > buf.length) break;
      let tam = 0, mult = 1, j = i + 1, fim = false;
      while (j < buf.length && j - i <= 4) {
        const b = buf[j++];
        tam += (b & 127) * mult;
        mult *= 128;
        if (!(b & 128)) { fim = true; break; }
      }
      if (!fim) {
        if (j - i > 4) throw new Error('pacote MQTT com tamanho inválido');
        break;
      }
      if (j + tam > buf.length) break;
      pacotes.push({ tipo: buf[i] >> 4, flags: buf[i] & 15, corpo: buf.slice(j, j + tam) });
      i = j + tam;
    }
    return { pacotes, resto: buf.slice(i) };
  }
  function mqttLerPublicacao(p) {
    const c = p.corpo;
    if (c.length < 2) return null;
    const n = (c[0] << 8) | c[1];
    if (2 + n > c.length) return null;
    const qos = (p.flags >> 1) & 3;
    let i = 2 + n, pid = 0;
    if (qos > 0) {
      if (i + 2 > c.length) return null;
      pid = (c[i] << 8) | c[i + 1];
      i += 2;
    }
    return { topico: deUtf8(c.subarray(2, 2 + n)), qos, pid, dados: c.slice(i) };
  }

  /* ---------- chave e canal a partir do código da mesa ---------- */
  async function derivar(nome) {
    const s = crypto.subtle;
    const base = await s.importKey('raw', utf8(nome), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await s.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: utf8(SAL), iterations: ITERACOES }, base, 384));
    const chave = await s.importKey('raw', bits.slice(0, 32), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
    return { chave, topico: RAIZ + hex(bits.slice(32, 48)) };
  }
  async function cifrar(chave, obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, utf8(JSON.stringify(obj)));
    return juntar([iv, new Uint8Array(c)]);
  }
  async function decifrar(chave, dados) {
    if (!dados || dados.length < 12 + 16 + 2) throw new Error('recado curto demais');
    const p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: dados.slice(0, 12) }, chave, dados.slice(12));
    return JSON.parse(deUtf8(new Uint8Array(p)));
  }

  /* ---------- recados grandes em pedaços ---------- */
  function partir(texto, max) {
    if (texto.length <= max) return null;
    const g = rnd(10), n = Math.ceil(texto.length / max), out = [];
    for (let i = 0; i < n; i++) out.push({ tipo: 'parte', g, i, n, s: texto.slice(i * max, (i + 1) * max) });
    return out;
  }
  /* Junta os pedaços de cada remetente; devolve o texto inteiro quando chega o último (e null antes disso). */
  function juntador() {
    const grupos = new Map();
    return function (de, m, agora) {
      if (!m || typeof m.g !== 'string' || m.g.length > 24 || typeof m.s !== 'string' || !Number.isInteger(m.n) || !Number.isInteger(m.i) ||
        m.n < 1 || m.n > 400 || m.i < 0 || m.i >= m.n) return null;
      for (const [k, x] of grupos) if (agora - x.t > 120000) grupos.delete(k);
      const k = de + ':' + m.g;
      let gr = grupos.get(k);
      if (!gr) {
        if (grupos.size >= 40) return null;
        gr = { n: m.n, partes: new Array(m.n), faltam: m.n, t: agora };
        grupos.set(k, gr);
      }
      if (gr.n !== m.n) return null;
      if (gr.partes[m.i] === undefined) { gr.partes[m.i] = m.s; gr.faltam--; }
      if (gr.faltam) return null;
      grupos.delete(k);
      return gr.partes.join('');
    };
  }
  /* lembra os últimos "max" ids (o mesmo recado chega por vários servidores) */
  function memoria(max) {
    const s = new Set();
    return { tem: k => s.has(k), por(k) { s.add(k); if (s.size > max) s.delete(s.values().next().value); } };
  }

  /* ---------- um servidor de mensagens ---------- */
  function ligarBroker(b, aoRecado, aoEstado) {
    let ws = null, buf = new Uint8Array(0), ligado = false, fechado = false, falhas = 0, pid = 0;
    let tPing = 0, tVolta = 0, tEspera = 0, ultimo = 0;
    const topicos = new Set();
    const proximo = () => (pid = (pid % 65535) + 1);
    function cru(bytes) {
      if (!ws || ws.readyState !== 1) return false;
      try { ws.send(bytes); return true; } catch (e) { return false; }
    }
    function abrir() {
      if (fechado) return;
      let meu;
      try { meu = new WebSocket(b.url, ['mqtt']); } catch (e) { cair(); return; }
      ws = meu;
      meu.binaryType = 'arraybuffer';
      tEspera = setTimeout(() => { if (ws === meu && !ligado) { try { meu.close(); } catch (e) { /* já fechou */ } cair(); } }, 10000);
      meu.onopen = () => { if (ws === meu) cru(mqttConectar('forja' + rnd(16), b.usuario, b.senha, VIVA)); };
      meu.onmessage = ev => {
        if (ws !== meu || Object.prototype.toString.call(ev.data) !== '[object ArrayBuffer]') return;
        ultimo = Date.now();
        buf = buf.length ? juntar([buf, new Uint8Array(ev.data)]) : new Uint8Array(ev.data);
        let r;
        try { r = mqttLer(buf); } catch (e) { try { meu.close(); } catch (x) { /* já fechou */ } cair(); return; }
        buf = r.resto;
        r.pacotes.forEach(tratar);
      };
      meu.onclose = () => { if (ws === meu) cair(); };
      meu.onerror = () => { /* o onclose vem logo depois */ };
    }
    function tratar(p) {
      if (p.tipo === 2) {                                  /* CONNACK */
        if (p.corpo.length < 2 || p.corpo[1] !== 0) { try { ws.close(); } catch (e) { /* já fechou */ } return; }
        clearTimeout(tEspera);
        ligado = true;
        falhas = 0;
        if (topicos.size) cru(mqttAssinar(proximo(), [...topicos]));
        clearInterval(tPing);
        tPing = setInterval(() => {
          if (Date.now() - ultimo > VIVA * 1500) { try { ws.close(); } catch (e) { /* já fechou */ } cair(); return; }
          cru(mqttPing());
        }, VIVA * 600);
        aoEstado();
      } else if (p.tipo === 3) {                           /* PUBLISH */
        const m = mqttLerPublicacao(p);
        if (!m) return;
        if (m.qos === 1) cru(mqttRecebido(m.pid));
        aoRecado(m.topico, m.dados);
      }
    }
    function cair() {
      clearTimeout(tEspera);
      clearInterval(tPing);
      const era = ligado;
      ligado = false;
      ws = null;
      buf = new Uint8Array(0);
      if (era) aoEstado();
      if (fechado) return;
      falhas++;
      const espera = Math.min(30000, 1000 * Math.pow(2, Math.min(falhas, 5))) * (0.75 + Math.random() * 0.5);
      clearTimeout(tVolta);
      tVolta = setTimeout(abrir, espera);
    }
    abrir();
    return {
      url: b.url,
      ligado: () => ligado,
      assinar(t) { if (topicos.has(t)) return; topicos.add(t); if (ligado) cru(mqttAssinar(proximo(), [t])); },
      publicar: (t, dados) => ligado && cru(mqttPublicar(t, dados)),
      fechar() {
        fechado = true;
        clearTimeout(tVolta); clearTimeout(tEspera); clearInterval(tPing);
        const w = ws;
        if (ligado) cru(mqttSair());
        ligado = false;
        ws = null;
        if (w) setTimeout(() => { try { w.close(); } catch (e) { /* já fechou */ } }, 50);
      }
    };
  }
  /* todos os servidores ao mesmo tempo: assina e publica em todos */
  function sinalizacao(brokers, aoRecado, aoEstado) {
    const conns = brokers.map(b => ligarBroker(b, aoRecado, aoEstado));
    return {
      ligados: () => conns.filter(c => c.ligado()).length,
      assinar: t => conns.forEach(c => c.assinar(t)),
      publicar: (t, d) => conns.reduce((n, c) => n + (c.publicar(t, d) ? 1 : 0), 0),
      fechar: () => conns.forEach(c => c.fechar()),
      estado: () => conns.map(c => ({ url: c.url, ligado: c.ligado() }))
    };
  }

  /* ---------- quem sou eu (fica guardado neste navegador) ---------- */
  let UIDC = '';
  function meuUid() {
    if (UIDC) return UIDC;
    let u = ls.get(GUARDA_UID);
    if (!u || !/^[a-z0-9]{16}$/.test(u)) { u = rnd(16); ls.set(GUARDA_UID, u); }
    UIDC = u;
    return u;
  }

  /* ---------- documentos (só a imagem que o mestre mostra: mesas-ao-vivo/<id>) ---------- */
  const SALAS = new Set();
  const DOCS = { meu: null, lido: false, outros: new Map(), ouvintes: new Map() };
  function meuDoc() {
    if (!DOCS.lido) {
      DOCS.lido = true;
      try {
        const o = JSON.parse(ls.get(GUARDA_DOC) || 'null');
        if (o && typeof o.k === 'string' && o.d && typeof o.d === 'object' && !Array.isArray(o.d)) DOCS.meu = o;
      } catch (e) { DOCS.meu = null; }
    }
    return DOCS.meu;
  }
  const docDe = uid => (uid === meuUid() ? meuDoc() : DOCS.outros.get(uid) || null);
  function avisarDoc(uid) {
    const s = DOCS.ouvintes.get(uid);
    if (s) s.forEach(f => setTimeout(f, 0));
  }
  const fotoDoc = (uid, o) => Object.freeze({ id: uid, exists: !!o, data: () => (o ? clonar(o.d) : undefined) });
  function guardarMeuDoc(o) {
    DOCS.meu = o;
    DOCS.lido = true;
    if (o) ls.set(GUARDA_DOC, JSON.stringify(o)); else ls.del(GUARDA_DOC);
    SALAS.forEach(s => s.docMudou());
    avisarDoc(meuUid());
  }
  function doc(caminho) {
    const m = typeof caminho === 'string' ? DOC.exec(caminho) : null;
    if (!m) throw { code: 'invalid_argument', message: 'caminho de documento inválido' };
    const uid = m[1];
    const meu = () => uid === meuUid();
    const set = data => {
      if (!meu()) return Promise.reject({ code: 'permission_denied', message: 'só o dono muda este documento' });
      if (!data || typeof data !== 'object' || Array.isArray(data)) return Promise.reject({ code: 'invalid_argument', message: 'documento inválido' });
      guardarMeuDoc({ k: rnd(10), d: clonar(data) });
      return Promise.resolve();
    };
    return Object.freeze({
      id: uid, path: caminho,
      get: () => Promise.resolve(fotoDoc(uid, docDe(uid))),
      set,
      update: data => { const a = docDe(uid); return set(Object.assign({}, a ? a.d : {}, data)); },
      delete() {
        if (!meu()) return Promise.reject({ code: 'permission_denied', message: 'só o dono apaga este documento' });
        guardarMeuDoc(null);
        return Promise.resolve();
      },
      onSnapshot(next) {
        let vivo = true;
        const f = () => { if (vivo) next(fotoDoc(uid, docDe(uid))); };
        if (!DOCS.ouvintes.has(uid)) DOCS.ouvintes.set(uid, new Set());
        DOCS.ouvintes.get(uid).add(f);
        setTimeout(f, 0);
        return () => { vivo = false; const s = DOCS.ouvintes.get(uid); if (s) s.delete(f); };
      }
    });
  }
  const DB = Object.freeze({ doc, collection() { throw { code: 'invalid_argument', message: 'coleções não existem fora do Claude' }; } });

  /* ---------- a sala ---------- */
  function motivo() {
    if (typeof window.RTCPeerConnection !== 'function' || typeof window.WebSocket !== 'function' || typeof window.TextEncoder !== 'function') return 'navegador';
    if (!window.crypto || !window.crypto.subtle || window.isSecureContext === false) return 'inseguro';
    return '';
  }
  async function entrar(nome) {
    if (typeof nome !== 'string' || !NOME_OK.test(nome)) throw { code: 'invalid_argument', message: 'nome de sala inválido' };
    const mot = motivo();
    if (mot) throw { code: mot === 'inseguro' ? 'inseguro' : 'fora' };
    /* window.__forjaRede troca os servidores e os tempos (só para testes: veja testes/mqtt-local.js) */
    const c = Object.assign({ brokers: BROKERS, ice: ICE, semDireta: false, batida: BATIDA, sumiu: SUMIU, esperaRede: ESPERA_REDE, esperaDireta: ESPERA_DIRETA },
      window.__forjaRede || {});
    let k;
    try { k = await derivar(nome); } catch (e) { throw { code: 'inseguro' }; }
    const s = novaSala(k, c);
    try { await s.pronta; } catch (e) { s.api.leave(); throw e; }
    return s.api;
  }

  function novaSala(k, c) {
    const eu = { peer: 'p' + rnd(12), uid: meuUid() };
    const TODOS = k.topico + '/todos', MEU = k.topico + '/p/' + eu.peer;
    const pares = new Map();
    const vistas = memoria(4000), montar = juntador();
    const ouvPares = new Map(), ouvConexao = new Set(), ouvMidia = new Set();
    const voz = { on: false, mudo: false, ouvinte: false }, local = { audio: null, video: null };
    let pres = { v: 0, p: {}, upd: Date.now() };
    let saiu = false, tBatida = 0, tPronta = 0, ultimoAnuncio = 0, semRedeDesde = 0;
    let filaEnvio = Promise.resolve(), filaRecebe = Promise.resolve();
    let ligadoAntes = null, emitindo = false, midiaAgendada = false, ultimo = new Map();
    let prontaOk = null, prontaFalha = null, sinal = null;
    const pronta = new Promise((ok, falha) => { prontaOk = ok; prontaFalha = falha; });

    /* ----- servidores de mensagens ----- */
    sinal = sinalizacao(c.brokers, aoSinal, () => {
      if (saiu) return;
      if (sinal && sinal.ligados() > 0) {
        if (prontaOk) { const ok = prontaOk; prontaOk = null; clearTimeout(tPronta); ok(); comecar(); }
        else anunciar();                                  /* mais um servidor ligou: avisa por ele também */
      }
      emitirConexao();
    });
    sinal.assinar(TODOS);
    sinal.assinar(MEU);
    tPronta = setTimeout(() => { if (prontaOk) { prontaOk = null; prontaFalha({ code: 'sem-rede' }); } }, c.esperaRede);
    pronta.catch(() => {});
    function comecar() {
      anunciar(true);
      tBatida = setInterval(batida, c.batida);
    }
    function anunciar(ja) {
      const agora = Date.now();
      if (!ja && agora - ultimoAnuncio < 1000) return;
      ultimoAnuncio = agora;
      enviarSinal(null, { tipo: 'oi', v: pres.v, dk: chaveDoc() });
    }
    function batida() {
      if (saiu) return;
      anunciar(true);
      const agora = Date.now();
      pares.forEach(par => {
        if (!direto(par) && agora - par.visto > c.sumiu) { remover(par); return; }
        atualizarEstado(par);
        if (!c.semDireta && eu.peer < par.peer && !direto(par) && (!par.pc || agora - par.desde > c.esperaDireta * 2)) agendarDireta(par);
      });
      emitirConexao();
      if (ligadoAgora()) semRedeDesde = 0;
      else if (!semRedeDesde) semRedeDesde = agora;
      else if (agora - semRedeDesde > SEM_REDE) cairDeVez();
    }
    function cairDeVez() {
      const erros = [...ouvPares.values()].filter(Boolean);
      api.leave();
      erros.forEach(e => setTimeout(() => e({ code: 'upstream_error', message: 'sem conexão' }), 0));
    }

    /* ----- mandar recados ----- */
    function enviarSinal(para, msg) {
      const env = () => Object.assign({ id: rnd(12), de: eu.peer, u: eu.uid }, para ? { para } : {});
      const corpo = Object.assign(env(), msg);
      const partes = partir(JSON.stringify(corpo), PEDACO_SINAL);
      const lista = partes ? partes.map(p => Object.assign(env(), p)) : [corpo];
      const topico = para ? k.topico + '/p/' + para : TODOS;
      filaEnvio = filaEnvio.then(async () => {
        for (const m of lista) {
          if (saiu && msg.tipo !== 'tchau') return;
          const dados = await cifrar(k.chave, m);
          sinal.publicar(topico, dados);
        }
      }).catch(() => {});
    }
    function enviarDireto(par, msg) {
      try {
        const txt = JSON.stringify(msg);
        const partes = partir(txt, PEDACO_DIRETO);
        if (partes) partes.forEach(p => par.dc.send(JSON.stringify(p))); else par.dc.send(txt);
        return true;
      } catch (e) { return false; }
    }
    function enviar(par, msg) {
      if (saiu && msg.tipo !== 'tchau') return;
      if (direto(par) && enviarDireto(par, msg)) return;
      enviarSinal(par.peer, msg);
    }

    /* ----- receber recados ----- */
    function aoSinal(topico, dados) {
      if (saiu || (topico !== TODOS && topico !== MEU)) return;
      filaRecebe = filaRecebe.then(async () => {
        let m;
        try { m = await decifrar(k.chave, dados); } catch (e) { return; }  /* não é desta mesa */
        if (saiu || !m || typeof m !== 'object' || typeof m.id !== 'string' || m.de === eu.peer || vistas.tem(m.id)) return;
        vistas.por(m.id);
        if (m.para !== undefined && m.para !== eu.peer) return;
        receber(m, null);
      }).catch(e => console.warn('[rede] recado com problema', e));
    }
    function receber(m, parDc) {
      if (!m || typeof m !== 'object' || Array.isArray(m)) return;
      if (m.tipo === 'parte') {
        const txt = montar(parDc ? parDc.peer : m.de, m, Date.now());
        if (txt === null) return;
        let inteiro;
        try { inteiro = JSON.parse(txt); } catch (e) { return; }
        if (!inteiro || typeof inteiro !== 'object' || inteiro.tipo === 'parte') return;
        if (!parDc) { inteiro.de = m.de; inteiro.u = m.u; }
        receber(inteiro, parDc);
        return;
      }
      if (!parDc && m.tipo === 'tchau') { const p = pares.get(m.de); if (p) remover(p); return; }
      const par = parDc || conhecer(m.de, m.u);
      if (!par) return;
      par.visto = Date.now();
      switch (m.tipo) {
        case 'oi': aoOi(par, m); break;
        case 'tchau': remover(par); break;
        case 'sdp': par.fila = par.fila.then(() => aoSdp(par, m)).catch(() => {}); break;
        case 'ice': par.fila = par.fila.then(() => aoIce(par, m)).catch(() => {}); break;
        case 'refazer': if (eu.peer < par.peer && m.g === par.g && !direto(par)) agendarDireta(par); break;
        case 'pres': aoPres(par, m); break;
        case 'quero': if (m.o === 'pres') enviar(par, presMsg()); else if (m.o === 'docs') enviarDoc(par); break;
        case 'doc': aoDoc(par, m); break;
        case 'voz': par.voz = { on: !!m.on, mudo: !!m.mudo, ouvinte: !!m.o }; aplicarMidia(par); avisarMidia(); break;
        case 'tela': par.tela = !!m.on; avisarMidia(); break;
        default: break;
      }
    }
    /* alguém novo na mesa: diz oi direto, manda a presença e (se for o caso) começa a ligação direta */
    function conhecer(peer, uid) {
      if (typeof peer !== 'string' || !PEER.test(peer) || peer === eu.peer) return null;
      let par = pares.get(peer);
      if (par) {
        if (!par.uid && typeof uid === 'string' && UID.test(uid)) par.uid = uid;
        return par;
      }
      if (pares.size >= MAX_PARES) return null;
      par = {
        peer, uid: typeof uid === 'string' && UID.test(uid) ? uid : '', presence: {}, v: 0, upd: 0, visto: Date.now(), desde: Date.now(),
        pc: null, dc: null, g: 0, fila: Promise.resolve(), iceEspera: [], candSaida: [], tCand: 0, tRetry: 0, falhas: 0,
        estado: c.semDireta ? 'indireta' : 'conectando', pedidos: {}, docPendente: false, voz: { on: false, mudo: false, ouvinte: false }, tela: false, audio: null, video: null
      };
      pares.set(peer, par);
      enviar(par, { tipo: 'oi', v: pres.v, dk: chaveDoc() });
      enviar(par, presMsg());
      if (voz.on) enviar(par, vozMsg());
      if (local.video) enviar(par, { tipo: 'tela', on: 1 });
      if (!c.semDireta && eu.peer < peer) iniciarDireta(par);
      emitir();
      avisarMidia();
      return par;
    }
    /* o "oi" diz a versão da presença e da imagem: se a minha cópia está velha, peço de novo
       (no máximo um pedido a cada 2 batidas, e nunca mais que um a cada 4 s ou 20 s) */
    function aoOi(par, m) {
      if (direto(par)) return;
      const agora = Date.now();
      if (Number.isInteger(m.v) && m.v > par.v && agora - (par.pedidos.pres || 0) > Math.min(4000, c.batida * 2)) { par.pedidos.pres = agora; enviar(par, { tipo: 'quero', o: 'pres' }); }
      const dk = typeof m.dk === 'string' ? m.dk : '';
      const tenho = par.uid && DOCS.outros.has(par.uid) ? DOCS.outros.get(par.uid).k : '';
      if (dk !== tenho && par.uid && agora - (par.pedidos.docs || 0) > Math.min(20000, c.batida * 5)) { par.pedidos.docs = agora; enviar(par, { tipo: 'quero', o: 'docs' }); }
    }
    function remover(par) {
      if (pares.get(par.peer) !== par) return;
      pares.delete(par.peer);
      clearTimeout(par.tRetry);
      fecharDireta(par);
      emitir();
      avisarMidia();
      emitirConexao();
    }

    /* ----- presença ----- */
    const presMsg = () => ({ tipo: 'pres', v: pres.v, p: pres.p, upd: pres.upd });
    function aoPres(par, m) {
      if (!Number.isInteger(m.v) || m.v <= par.v || !m.p || typeof m.p !== 'object' || Array.isArray(m.p)) return;
      if (JSON.stringify(m.p).length > 16000) return;
      par.v = m.v;
      par.presence = m.p;
      par.upd = typeof m.upd === 'number' && Number.isFinite(m.upd) ? m.upd : Date.now();
      emitir();
    }
    function listaPares() {
      const lista = [Object.freeze({ peer: eu.peer, by: eu.uid, isMe: true, sameTab: true, kind: 'viewer', guest: false, presence: clonar(pres.p), updatedAt: pres.upd })];
      pares.forEach(par => lista.push(Object.freeze({ peer: par.peer, by: par.uid || null, isMe: !!par.uid && par.uid === eu.uid, sameTab: false, kind: 'viewer',
        guest: false, presence: clonar(par.presence), updatedAt: par.upd })));
      return lista;
    }
    function emitir() {
      if (emitindo || saiu) return;
      emitindo = true;
      setTimeout(() => {
        emitindo = false;
        if (saiu) return;
        const lista = listaPares();
        const versao = p => (p.peer === eu.peer ? pres.v : (pares.get(p.peer) || {}).v);
        const agora = new Map(lista.map(p => [p.peer, versao(p)]));
        const joined = lista.filter(p => !ultimo.has(p.peer));
        const updated = lista.filter(p => ultimo.has(p.peer) && ultimo.get(p.peer) !== agora.get(p.peer));
        const left = [...ultimo.keys()].filter(p => !agora.has(p)).map(peer => Object.freeze({ peer, presence: {} }));
        ultimo = agora;
        if (!joined.length && !left.length && !updated.length) return;
        const ch = Object.freeze({ peers: lista, joined, left, updated });
        ouvPares.forEach((_, f) => { try { f(ch); } catch (e) { console.error(e); } });
      }, 0);
    }

    /* ----- documentos (a imagem do mestre) ----- */
    const chaveDoc = () => { const d = meuDoc(); return d ? d.k : ''; };
    function enviarDoc(par) {
      const d = meuDoc();
      const msg = { tipo: 'doc', k: d ? d.k : '', d: d ? d.d : null };
      par.docPendente = false;
      if (direto(par)) { if (!enviarDireto(par, msg)) enviarSinal(par.peer, msg); }
      else if (par.estado === 'indireta') enviarSinal(par.peer, msg);
      else par.docPendente = true;                         /* espera a ligação direta (ou desistir dela) */
    }
    function aoDoc(par, m) {
      if (!par.uid || typeof m.k !== 'string' || m.k.length > 40) return;
      const atual = DOCS.outros.get(par.uid);
      if (!m.k || m.d == null) {
        if (atual) { DOCS.outros.delete(par.uid); avisarDoc(par.uid); }
        return;
      }
      if (typeof m.d !== 'object' || Array.isArray(m.d) || (atual && atual.k === m.k)) return;
      DOCS.outros.set(par.uid, { k: m.k, d: m.d });
      avisarDoc(par.uid);
    }

    /* ----- ligação direta (WebRTC) ----- */
    const direto = par => !!(par.dc && par.dc.readyState === 'open' && par.pc && (par.pc.iceConnectionState === 'connected' || par.pc.iceConnectionState === 'completed'));
    function criarPc(par) {
      const pc = new RTCPeerConnection({ iceServers: c.ice, bundlePolicy: 'max-bundle' });
      par.pc = pc;
      par.desde = Date.now();
      par.estado = 'conectando';
      const dc = pc.createDataChannel('forja', { negotiated: true, id: 0 });
      par.dc = dc;
      dc.onopen = () => { if (par.pc === pc) aoAbrir(par); };
      dc.onclose = () => { if (par.pc === pc) atualizarEstado(par); };
      dc.onmessage = ev => {
        if (par.pc !== pc || typeof ev.data !== 'string' || ev.data.length > 80000) return;
        let m;
        try { m = JSON.parse(ev.data); } catch (e) { return; }
        par.visto = Date.now();
        receber(m, par);
      };
      pc.onicecandidate = ev => { if (par.pc === pc && ev.candidate && ev.candidate.candidate) filaCandidato(par, ev.candidate.toJSON()); };
      pc.ontrack = ev => {
        if (par.pc !== pc) return;
        const t = ev.track, s = new MediaStream([t]);
        if (t.kind === 'audio') par.audio = s; else if (t.kind === 'video') par.video = s;
        ['mute', 'unmute', 'ended'].forEach(e => t.addEventListener(e, avisarMidia));
        avisarMidia();
      };
      const mudou = () => { if (par.pc === pc) atualizarEstado(par); };
      pc.onconnectionstatechange = mudou;
      pc.oniceconnectionstatechange = mudou;
      return pc;
    }
    /* quem tem o id menor começa a ligação; o outro só responde */
    function iniciarDireta(par) {
      if (c.semDireta || saiu || pares.get(par.peer) !== par) return;
      fecharDireta(par);
      par.g++;
      let pc;
      try { pc = criarPc(par); } catch (e) { console.warn('[rede] ligação direta indisponível', e); par.estado = 'indireta'; return; }
      try { pc.addTransceiver('audio', { direction: 'sendrecv' }); pc.addTransceiver('video', { direction: 'sendrecv' }); } catch (e) { /* sem áudio ou vídeo neste navegador */ }
      aplicarMidia(par);
      par.fila = par.fila.then(async () => {
        if (par.pc !== pc) return;
        const of = await pc.createOffer();
        if (par.pc !== pc) return;
        await pc.setLocalDescription(of);
        if (par.pc !== pc) return;
        enviar(par, { tipo: 'sdp', g: par.g, d: { type: 'offer', sdp: pc.localDescription.sdp } });
      }).catch(e => console.warn('[rede] não consegui criar a oferta', e));
    }
    async function aoSdp(par, m) {
      if (c.semDireta || typeof window.RTCPeerConnection !== 'function') return;
      const d = m.d;
      if (!d || typeof d.sdp !== 'string' || d.sdp.length > 40000 || !Number.isInteger(m.g) || m.g < 1) return;
      if (d.type === 'offer') {
        if (eu.peer < par.peer || m.g < par.g) return;    /* eu é que começo; ou é uma oferta velha */
        if (m.g > par.g || !par.pc) { fecharDireta(par); par.g = m.g; criarPc(par); }
        const pc = par.pc;
        await pc.setRemoteDescription({ type: 'offer', sdp: d.sdp });
        if (par.pc !== pc) return;
        pc.getTransceivers().forEach(t => {
          const kd = t.receiver && t.receiver.track && t.receiver.track.kind;
          if ((kd === 'audio' || kd === 'video') && t.direction !== 'stopped') t.direction = 'sendrecv';
        });
        aplicarMidia(par);
        await drenarIce(par);
        const r = await pc.createAnswer();
        if (par.pc !== pc) return;
        await pc.setLocalDescription(r);
        if (par.pc !== pc) return;
        enviar(par, { tipo: 'sdp', g: par.g, d: { type: 'answer', sdp: pc.localDescription.sdp } });
      } else if (d.type === 'answer') {
        const pc = par.pc;
        if (!pc || m.g !== par.g || pc.signalingState !== 'have-local-offer') return;
        await pc.setRemoteDescription({ type: 'answer', sdp: d.sdp });
        await drenarIce(par);
      }
    }
    function aoIce(par, m) {
      if (!Array.isArray(m.c) || !Number.isInteger(m.g)) return undefined;
      m.c.slice(0, 30).forEach(x => {
        if (!x || typeof x.candidate !== 'string' || x.candidate.length > 600) return;
        par.iceEspera.push({ g: m.g, c: { candidate: x.candidate, sdpMid: typeof x.sdpMid === 'string' ? x.sdpMid : null,
          sdpMLineIndex: Number.isInteger(x.sdpMLineIndex) ? x.sdpMLineIndex : null } });
      });
      if (par.iceEspera.length > 120) par.iceEspera.splice(0, par.iceEspera.length - 120);
      return drenarIce(par);
    }
    async function drenarIce(par) {
      const pc = par.pc;
      if (!pc || !pc.remoteDescription) return;
      const g = par.g;
      const agora = par.iceEspera.filter(x => x.g === g);
      par.iceEspera = par.iceEspera.filter(x => x.g > g);
      for (const x of agora) {
        if (par.pc !== pc) return;
        try { await pc.addIceCandidate(x.c); } catch (e) { /* candidato que não serve */ }
      }
    }
    function filaCandidato(par, cand) {
      par.candSaida.push(cand);
      if (par.tCand) return;
      par.tCand = setTimeout(() => {
        par.tCand = 0;
        const l = par.candSaida.splice(0);
        if (l.length && par.pc) enviar(par, { tipo: 'ice', g: par.g, c: l });
      }, 150);
    }
    function fecharDireta(par) {
      clearTimeout(par.tCand);
      par.tCand = 0;
      par.candSaida = [];
      const pc = par.pc, dc = par.dc;
      par.pc = null;
      par.dc = null;
      par.audio = null;
      par.video = null;
      if (dc) { try { dc.close(); } catch (e) { /* já fechou */ } }
      if (pc) { try { pc.close(); } catch (e) { /* já fechou */ } }
    }
    function agendarDireta(par) {
      if (par.tRetry || saiu || c.semDireta) return;
      const espera = Math.min(60000, 5000 * Math.max(1, par.falhas));
      par.tRetry = setTimeout(() => {
        par.tRetry = 0;
        if (saiu || pares.get(par.peer) !== par || direto(par)) return;
        par.falhas++;
        iniciarDireta(par);
      }, espera);
    }
    function aoAbrir(par) {
      atualizarEstado(par);
      enviarDireto(par, presMsg());
      enviarDoc(par);
      enviarDireto(par, vozMsg());
      enviarDireto(par, { tipo: 'tela', on: local.video ? 1 : 0 });
      aplicarMidia(par);
    }
    function atualizarEstado(par) {
      if (pares.get(par.peer) !== par) return;
      const antes = par.estado, pc = par.pc, agora = Date.now();
      let s;
      if (direto(par)) s = 'direta';
      else if (c.semDireta) s = 'indireta';
      else if (!pc) s = agora - par.desde > c.esperaDireta ? 'indireta' : 'conectando';
      else {
        const st = pc.connectionState || pc.iceConnectionState;
        if (st === 'failed' || st === 'closed') {
          s = 'indireta';
          if (eu.peer < par.peer) agendarDireta(par);
          else if (agora - (par.pedidos.refazer || 0) > 10000) { par.pedidos.refazer = agora; enviar(par, { tipo: 'refazer', g: par.g }); }
        } else s = agora - par.desde > c.esperaDireta ? 'indireta' : 'conectando';
      }
      par.estado = s;
      if (s === 'direta') par.falhas = 0;
      if (s !== antes) {
        if (s === 'indireta' && par.docPendente) enviarDoc(par);
        emitirConexao();
        avisarMidia();
      }
    }

    /* ----- voz e tela ----- */
    const vozMsg = () => ({ tipo: 'voz', on: voz.on ? 1 : 0, mudo: voz.mudo ? 1 : 0, o: voz.ouvinte ? 1 : 0 });   /* o: só ouvindo (sem microfone) */
    /* manda o microfone só para quem também está na voz; a tela vai para todos */
    function aplicarMidia(par) {
      const pc = par.pc;
      if (!pc) return;
      let ta = null, tv = null;
      try {
        pc.getTransceivers().forEach(t => {
          if (t.direction === 'stopped' || t.currentDirection === 'stopped') return;
          const kd = t.receiver && t.receiver.track && t.receiver.track.kind;
          if (kd === 'audio' && !ta) ta = t; else if (kd === 'video' && !tv) tv = t;
        });
      } catch (e) { return; }
      const a = voz.on && par.voz.on && local.audio && local.audio.readyState === 'live' ? local.audio : null;
      const v = local.video && local.video.readyState === 'live' ? local.video : null;
      if (ta && ta.sender.track !== a) ta.sender.replaceTrack(a).catch(() => {});
      if (tv && tv.sender.track !== v) tv.sender.replaceTrack(v).then(() => { if (v) limitarVideo(tv.sender); }).catch(() => {});
    }
    function limitarVideo(sender) {
      try {
        const p = sender.getParameters();
        if (!p.encodings || !p.encodings.length) return;
        p.encodings[0].maxBitrate = 1500000;
        p.encodings[0].maxFramerate = 15;
        sender.setParameters(p).catch(() => {});
      } catch (e) { /* o navegador não deixa mudar: fica o padrão */ }
    }
    function nivelDe(par) {
      if (!par || !par.pc) return 0;
      try {
        const r = par.pc.getReceivers().find(x => x.track && x.track.kind === 'audio');
        if (!r || typeof r.getSynchronizationSources !== 'function') return 0;
        const f = r.getSynchronizationSources()[0];
        if (!f) return 0;
        const idade = Math.min(Math.abs(performance.now() - f.timestamp), Math.abs(Date.now() - f.timestamp));
        return idade < 1500 ? (f.audioLevel || 0) : 0;
      } catch (e) { return 0; }
    }
    const retrato = par => ({ peer: par.peer, uid: par.uid, voz: { on: par.voz.on, mudo: par.voz.mudo, ouvinte: par.voz.ouvinte }, tela: par.tela, audio: par.audio, video: par.video, ligacao: par.estado });
    function avisarMidia() {
      if (midiaAgendada || saiu) return;
      midiaAgendada = true;
      setTimeout(() => {
        midiaAgendada = false;
        if (!saiu) ouvMidia.forEach(f => { try { f(); } catch (e) { console.error(e); } });
      }, 0);
    }
    const midia = Object.freeze({
      eu: () => eu.peer,
      definirAudio(track) { local.audio = track || null; pares.forEach(aplicarMidia); },
      definirVoz(v) {
        voz.on = !!(v && v.on);
        voz.mudo = !!(v && v.mudo);
        voz.ouvinte = !!(v && v.ouvinte);
        pares.forEach(par => { enviar(par, vozMsg()); aplicarMidia(par); });
        avisarMidia();
      },
      definirTela(track) {
        local.video = track || null;
        pares.forEach(par => { enviar(par, { tipo: 'tela', on: local.video ? 1 : 0 }); aplicarMidia(par); });
        avisarMidia();
      },
      remotos: () => [...pares.values()].map(retrato),
      remoto: peer => { const par = pares.get(peer); return par ? retrato(par) : null; },
      nivel: peer => nivelDe(pares.get(peer)),
      aoMudar(fn) { ouvMidia.add(fn); return () => ouvMidia.delete(fn); }
    });

    /* ----- conexão ----- */
    const ligadoAgora = () => !saiu && ((sinal && sinal.ligados() > 0) || [...pares.values()].some(direto));
    function emitirConexao() {
      const ok = ligadoAgora();
      if (ok === ligadoAntes) return;
      ligadoAntes = ok;
      ouvConexao.forEach(f => setTimeout(() => { if (!saiu && ouvConexao.has(f)) f(ok); }, 0));
    }
    /* a aba vai fechar: avisa quem está ligado direto (o recado pelos servidores não daria tempo) */
    const aoFechar = () => pares.forEach(par => { if (direto(par)) enviarDireto(par, { tipo: 'tchau' }); });
    window.addEventListener('pagehide', aoFechar);

    const interno = { docMudou: () => pares.forEach(enviarDoc) };
    SALAS.add(interno);

    const api = Object.freeze({
      emit: () => Promise.reject({ code: 'not_permitted', message: 'fora do Claude a mesa não usa tópicos' }),
      on: () => () => {},
      presence(patch) {
        if (saiu) return Promise.reject({ code: 'not_joined', message: 'fora da sala' });
        if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return Promise.reject({ code: 'invalid_argument', message: 'presença inválida' });
        const txt = JSON.stringify(patch);
        if (utf8(txt).length > 4096) return Promise.reject({ code: 'invalid_argument', message: 'presença grande demais' });
        pres = { v: pres.v + 1, p: JSON.parse(txt), upd: Date.now() };
        pares.forEach(par => enviar(par, presMsg()));
        emitir();
        return Promise.resolve();
      },
      peers: () => listaPares(),
      onPeers(fn, erro) {
        ouvPares.set(fn, erro || null);
        setTimeout(() => { if (ouvPares.has(fn) && !saiu) { const l = listaPares(); fn(Object.freeze({ peers: l, joined: l, left: [], updated: [] })); } }, 0);
        return () => ouvPares.delete(fn);
      },
      connected: () => ligadoAgora(),
      onConnection(fn) {
        ouvConexao.add(fn);
        setTimeout(() => { if (ouvConexao.has(fn) && !saiu) fn(ligadoAgora()); }, 0);
        return () => ouvConexao.delete(fn);
      },
      leave() {
        if (saiu) return Promise.resolve();
        pares.forEach(par => { if (direto(par)) enviarDireto(par, { tipo: 'tchau' }); });
        if (!prontaOk) enviarSinal(null, { tipo: 'tchau' });
        saiu = true;
        clearInterval(tBatida);
        clearTimeout(tPronta);
        window.removeEventListener('pagehide', aoFechar);
        SALAS.delete(interno);
        const lista = [...pares.values()];
        pares.clear();
        lista.forEach(par => clearTimeout(par.tRetry));
        setTimeout(() => lista.forEach(fecharDireta), 400);
        setTimeout(() => sinal.fechar(), 1500);
        if (prontaOk) { prontaOk = null; prontaFalha({ code: 'not_joined', message: 'saiu antes de entrar' }); }
        return Promise.resolve();
      },
      midia
    });
    return { api, pronta };
  }

  const ROOM = Object.freeze({ join: entrar });
  const USUARIO = Object.freeze({
    id: async () => meuUid(),
    me: async () => ({ id: meuUid(), name: '', guest: false }),
    isOwner: async () => false,
    canEdit: async () => true,
    can: async nome => (nome === 'data.write' ? true : null),
    profiles: async ids => Object.fromEntries((ids || []).map(i => [i, { id: i, name: '' }]))
  });

  A.rede = Object.freeze({
    motivo,
    disponivel: () => !motivo(),
    use: nome => Promise.resolve(nome === 'room' ? ROOM : nome === 'user' ? USUARIO : nome === 'db' ? DB : null),
    /* para os testes (testes/rede.test.js) */
    _puro: Object.freeze({ mqttConectar, mqttAssinar, mqttPublicar, mqttLer, mqttLerPublicacao, tamanhoRestante, derivar, cifrar, decifrar,
      partir, juntador, memoria, BROKERS, ICE })
  });
})(window.APP);
