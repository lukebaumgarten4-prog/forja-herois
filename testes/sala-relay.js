/* Sala falsa para testar a mesa ao vivo fora do Claude (só para testes locais; não vai no app publicado).
   Imita a sala (room) e o banco (db) do Claude num servidor local, para duas abas de origens diferentes
   (por exemplo http://localhost:8280 e http://127.0.0.1:8280, cada uma com as suas fichas) conversarem.
   Uso: node testes/sala-relay.js [porta]   (padrão 8281)
   Depois, na página da Forja, carregue o cliente:
     const s = document.createElement('script'); s.src = 'http://localhost:8281/sala-falsa.js'; document.head.appendChild(s); */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const PORTA = Number(process.argv[2]) || 8281;
const LIMITE = 4096;

const conexoes = new Map();   /* id da conexão -> resposta SSE */
const salas = new Map();      /* nome -> Map(peer -> { peer, by, conn, presence, updatedAt }) */
const docs = new Map();       /* caminho -> dados */

const cabecalhos = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Cache-Control': 'no-store' };
function enviarTodos(msg) {
  const linha = 'data: ' + JSON.stringify(msg) + '\n\n';
  conexoes.forEach(res => res.write(linha));
}
function estado(nome) {
  const s = salas.get(nome);
  return { t: 'room', sala: nome, peers: s ? [...s.values()].map(p => ({ peer: p.peer, by: p.by, presence: p.presence, updatedAt: p.updatedAt })) : [] };
}
function corpo(req) {
  return new Promise((ok, falha) => {
    let s = '';
    req.on('data', c => { s += c; if (s.length > 1e6) { falha(new Error('grande demais')); req.destroy(); } });
    req.on('end', () => { try { ok(JSON.parse(s || '{}')); } catch (e) { falha(e); } });
  });
}
function json(res, codigo, obj) { res.writeHead(codigo, Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, cabecalhos)); res.end(JSON.stringify(obj)); }
function sairDeTudo(conn) {
  salas.forEach((s, nome) => {
    let mudou = false;
    s.forEach((p, id) => { if (p.conn === conn) { s.delete(id); mudou = true; } });
    if (mudou) enviarTodos(estado(nome));
    if (!s.size) salas.delete(nome);
  });
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') { res.writeHead(204, cabecalhos); res.end(); return; }
  try {
    if (req.method === 'GET' && url.pathname === '/sala-falsa.js') {
      res.writeHead(200, Object.assign({ 'Content-Type': 'text/javascript; charset=utf-8' }, cabecalhos));
      res.end(fs.readFileSync(path.join(__dirname, 'sala-falsa.js')));
      return;
    }
    if (req.method === 'GET' && url.pathname === '/eventos') {
      const conn = url.searchParams.get('c') || ('c' + Math.random().toString(36).slice(2));
      res.writeHead(200, Object.assign({ 'Content-Type': 'text/event-stream; charset=utf-8', Connection: 'keep-alive' }, cabecalhos));
      res.write(': ok\n\n');
      conexoes.set(conn, res);
      const pulso = setInterval(() => res.write(': pulso\n\n'), 15000);
      req.on('close', () => { clearInterval(pulso); if (conexoes.get(conn) === res) { conexoes.delete(conn); sairDeTudo(conn); } });
      return;
    }
    if (req.method === 'POST' && url.pathname === '/sala') {
      const m = await corpo(req);
      if (!/^[a-z0-9][a-z0-9_.-]{0,47}$/.test(m.sala || '')) { json(res, 400, { code: 'invalid_argument', message: 'nome de sala inválido' }); return; }
      if (!salas.has(m.sala)) salas.set(m.sala, new Map());
      const s = salas.get(m.sala);
      if (m.op === 'entrar') s.set(m.peer, { peer: m.peer, by: m.by, conn: m.c, presence: {}, updatedAt: Date.now() });
      else if (m.op === 'sair') s.delete(m.peer);
      else if (m.op === 'presenca') {
        const p = s.get(m.peer);
        if (!p) { json(res, 409, { code: 'not_joined', message: 'fora da sala' }); return; }
        const nova = Object.assign({}, p.presence);
        Object.keys(m.patch || {}).forEach(k => { if (m.patch[k] === null) delete nova[k]; else nova[k] = m.patch[k]; });
        const tam = Buffer.byteLength(JSON.stringify(nova), 'utf8');
        if (tam > LIMITE) { json(res, 400, { code: 'invalid_argument', message: 'presença com ' + tam + ' bytes (máximo ' + LIMITE + ')' }); return; }
        p.presence = nova;
        p.updatedAt = Date.now();
      }
      if (!s.size) salas.delete(m.sala);
      enviarTodos(estado(m.sala));
      json(res, 200, { ok: true });
      return;
    }
    if (url.pathname === '/doc') {
      if (req.method === 'GET') { const p = url.searchParams.get('p'); json(res, 200, docs.has(p) ? { exists: true, data: docs.get(p) } : { exists: false }); return; }
      const m = await corpo(req);
      if (typeof m.p !== 'string' || m.p.split('/').length % 2) { json(res, 400, { code: 'invalid_argument', message: 'caminho de documento inválido' }); return; }
      if (m.op === 'set') docs.set(m.p, m.data);
      else if (m.op === 'update') docs.set(m.p, Object.assign({}, docs.get(m.p) || {}, m.data));
      else if (m.op === 'delete') docs.delete(m.p);
      enviarTodos({ t: 'db', p: m.p });
      json(res, 200, { ok: true });
      return;
    }
    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(200, Object.assign({ 'Content-Type': 'text/plain; charset=utf-8' }, cabecalhos));
      res.end('Sala falsa da Forja: ' + conexoes.size + ' conexão(ões), ' + salas.size + ' sala(s), ' + docs.size + ' documento(s).\n' +
        [...salas.keys()].map(n => n + ': ' + salas.get(n).size + ' pessoa(s)').join('\n'));
      return;
    }
    json(res, 404, { code: 'not_found' });
  } catch (e) {
    json(res, 500, { code: 'upstream_error', message: String(e && e.message || e) });
  }
}).listen(PORTA, () => console.log('Sala falsa em http://localhost:' + PORTA));
