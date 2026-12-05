/* Cliente da sala falsa (testes/sala-relay.js): imita claude.use('room' | 'user' | 'db') para testar a
   mesa ao vivo fora do Claude. Só para testes locais; não vai no app publicado.
   Cada aba ganha um "usuário" próprio (guardado na sessionStorage da aba, então sobrevive ao recarregar).
   window.__salaFalsa.cair('upstream_error') simula a sala caindo. */
(function () {
  'use strict';
  if (window.claude) return;
  const BASE = document.currentScript ? new URL(document.currentScript.src).origin : 'http://localhost:8281';
  const NOME_OK = /^[a-z0-9][a-z0-9_.-]{0,47}$/;
  const conn = 'c' + Math.random().toString(36).slice(2, 10);
  let uid = sessionStorage.getItem('salaFalsa.uid');
  if (!uid) { uid = 'u' + Math.random().toString(36).slice(2, 10); sessionStorage.setItem('salaFalsa.uid', uid); }
  const depois = fn => setTimeout(fn, 0);
  const congelar = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.values(o).forEach(congelar); Object.freeze(o); } return o; };
  const post = (rota, m) => fetch(BASE + rota, { method: 'POST', body: JSON.stringify(Object.assign({ c: conn }, m)) })
    .then(r => r.json().then(o => { if (!r.ok) throw o; return o; }), e => { throw { code: 'upstream_error', message: String(e) }; });

  const salas = new Map();   /* nome -> Set(sala interna) */
  const docs = new Map();    /* caminho -> Set(função que relê) */
  const es = new EventSource(BASE + '/eventos?c=' + conn);
  const aberto = new Promise(ok => es.addEventListener('open', ok, { once: true }));
  es.onmessage = ev => {
    let m;
    try { m = JSON.parse(ev.data); } catch (e) { return; }
    if (m.t === 'room' && salas.has(m.sala)) salas.get(m.sala).forEach(s => s.receber(m.peers));
    if (m.t === 'db' && docs.has(m.p)) docs.get(m.p).forEach(f => f());
  };
  es.addEventListener('error', () => salas.forEach(c => c.forEach(s => s.conexao(false))));
  es.addEventListener('open', () => salas.forEach(c => c.forEach(s => s.conexao(true))));

  function novaSala(nome) {
    const peer = 'p' + Math.random().toString(36).slice(2, 10);
    let pares = [], saiu = false, ligado = true;
    const ouvintes = new Map(), ouvConexao = new Set();
    const fazer = p => congelar({ peer: p.peer, by: p.by, isMe: p.by === uid, sameTab: p.peer === peer, kind: 'viewer', guest: false,
      presence: JSON.parse(JSON.stringify(p.presence || {})), updatedAt: p.updatedAt });
    const sala = {
      peer,
      receber(lista) {
        if (saiu) return;
        const antes = new Map(pares.map(p => [p.peer, p]));
        const novos = lista.map(fazer), agora = new Map(novos.map(p => [p.peer, p]));
        const joined = novos.filter(p => !antes.has(p.peer));
        const left = pares.filter(p => !agora.has(p.peer));
        const updated = novos.filter(p => antes.has(p.peer) && antes.get(p.peer).updatedAt !== p.updatedAt);
        pares = novos;
        if (!joined.length && !left.length && !updated.length) return;
        const ch = congelar({ peers: pares.slice(), joined, left, updated });
        ouvintes.forEach((_, f) => depois(() => { if (ouvintes.has(f)) f(ch); }));
      },
      conexao(ok) { if (saiu || ok === ligado) return; ligado = ok; ouvConexao.forEach(f => depois(() => f(ok))); },
      cair(code) { if (saiu) return; const erros = [...ouvintes.values()]; sala.api.leave(); erros.forEach(e => e && depois(() => e({ code, message: 'sala falsa caiu' }))); },
      api: Object.freeze({
        emit() { return Promise.reject({ code: 'not_permitted', message: 'tópico não declarado' }); },
        on() { return () => {}; },
        presence(patch) { return saiu ? Promise.reject({ code: 'not_joined', message: 'fora da sala' }) : post('/sala', { op: 'presenca', sala: nome, peer, patch }).then(() => undefined); },
        peers() { return pares.slice(); },
        onPeers(fn, erro) {
          ouvintes.set(fn, erro);
          depois(() => { if (ouvintes.has(fn)) fn(congelar({ peers: pares.slice(), joined: pares.slice(), left: [], updated: [] })); });
          return () => ouvintes.delete(fn);
        },
        connected() { return ligado && !saiu; },
        onConnection(fn) { ouvConexao.add(fn); depois(() => { if (ouvConexao.has(fn)) fn(ligado && !saiu); }); return () => ouvConexao.delete(fn); },
        leave() {
          if (saiu) return Promise.resolve();
          saiu = true;
          const c = salas.get(nome);
          if (c) { c.delete(sala); if (!c.size) salas.delete(nome); }
          return post('/sala', { op: 'sair', sala: nome, peer }).then(() => undefined, () => undefined);
        }
      })
    };
    return sala;
  }

  const room = Object.freeze({
    async join(nome) {
      if (typeof nome !== 'string' || !NOME_OK.test(nome)) throw { code: 'invalid_argument', message: 'nome de sala inválido' };
      await aberto;
      const s = novaSala(nome);
      if (!salas.has(nome)) salas.set(nome, new Set());
      salas.get(nome).add(s);
      try { await post('/sala', { op: 'entrar', sala: nome, peer: s.peer, by: uid }); }
      catch (e) { s.api.leave(); throw e; }
      return s.api;
    }
  });
  const user = Object.freeze({
    id: async () => uid,
    me: async () => ({ id: uid, name: '', guest: false }),
    isOwner: async () => false,
    canEdit: async () => false,
    can: async nome => (nome === 'data.write' ? true : null),
    profiles: async ids => Object.fromEntries((ids || []).map(i => [i, { id: i, name: '' }]))
  });
  const ler = p => fetch(BASE + '/doc?p=' + encodeURIComponent(p)).then(r => r.json());
  const foto = (p, r) => Object.freeze({ id: p.split('/').pop(), exists: !!r.exists, data: () => (r.exists ? JSON.parse(JSON.stringify(r.data)) : undefined) });
  function doc(p) {
    if (typeof p !== 'string' || !p || p.split('/').length % 2) throw { code: 'invalid_argument', message: 'caminho de documento inválido' };
    return Object.freeze({
      id: p.split('/').pop(), path: p,
      get: () => ler(p).then(r => foto(p, r)),
      set: data => post('/doc', { op: 'set', p, data }).then(() => undefined),
      update: data => post('/doc', { op: 'update', p, data }).then(() => undefined),
      delete: () => post('/doc', { op: 'delete', p }).then(() => undefined),
      onSnapshot(next, erro) {
        let vivo = true;
        const reler = () => ler(p).then(r => { if (vivo) next(foto(p, r)); }, e => { if (vivo && erro) erro({ code: 'upstream_error', message: String(e) }); });
        if (!docs.has(p)) docs.set(p, new Set());
        docs.get(p).add(reler);
        reler();
        return () => { vivo = false; const c = docs.get(p); if (c) c.delete(reler); };
      }
    });
  }
  const db = Object.freeze({ doc, collection() { throw new Error('collection não existe na sala falsa'); } });

  window.claude = Object.freeze({
    use: nome => new Promise(ok => setTimeout(() => ok(nome === 'room' ? room : nome === 'user' ? user : nome === 'db' ? db : null), 20))
  });
  window.__salaFalsa = {
    uid, conn,
    cair: code => salas.forEach(c => [...c].forEach(s => s.cair(code || 'upstream_error'))),
    salas: () => [...salas.keys()]
  };
  console.log('[sala falsa] ligada como ' + uid);
})();
