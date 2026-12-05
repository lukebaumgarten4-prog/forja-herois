/* Servidor de mensagens (MQTT por WebSocket) para testar a mesa ao vivo fora do Claude sem os servidores públicos.
   Faz o papel dos servidores públicos que js/rede.js usa: só repassa recados; quem se liga são os navegadores.
   Uso (dentro da pasta forja-herois):
     node testes/mqtt-local.js                 porta 8284
     node testes/mqtt-local.js 8284 --perda 0.2 --atraso 300
       --perda: fração dos recados jogada fora (testa recados perdidos)
       --atraso: atraso aleatório de até N ms por recado (testa recados fora de ordem)
   Depois, no console de cada aba da Forja (F12), antes de entrar na mesa:
     window.__forjaRede = { brokers: [{ url: 'ws://127.0.0.1:8284' }] }
   Os testes automáticos (testes/rede.test.js) usam este arquivo com require().
   Sem dependências: só o Node.js. */
'use strict';
const http = require('http'), crypto = require('crypto');

/* ---------- MQTT ---------- */
function tamanho(n) { const out = []; do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; out.push(d); } while (n > 0); return Buffer.from(out); }
const pacote = (primeiro, corpo) => Buffer.concat([Buffer.from([primeiro]), tamanho(corpo.length), corpo]);
function lerPacotes(buf) {
  const lista = [];
  let i = 0;
  for (;;) {
    if (i + 2 > buf.length) break;
    let tam = 0, mult = 1, j = i + 1, fim = false;
    while (j < buf.length && j - i <= 4) { const b = buf[j++]; tam += (b & 127) * mult; mult *= 128; if (!(b & 128)) { fim = true; break; } }
    if (!fim) { if (j - i > 4) throw new Error('tamanho inválido'); break; }
    if (j + tam > buf.length) break;
    lista.push({ tipo: buf[i] >> 4, flags: buf[i] & 15, corpo: buf.subarray(j, j + tam) });
    i = j + tam;
  }
  return { lista, resto: buf.subarray(i) };
}
const lerTexto = (b, i) => { const n = b.readUInt16BE(i); return { s: b.toString('utf8', i + 2, i + 2 + n), i: i + 2 + n }; };
/* filtro MQTT: + vale um nível, # vale o resto */
function casa(filtro, topico) {
  const f = filtro.split('/'), t = topico.split('/');
  for (let i = 0; i < f.length; i++) {
    if (f[i] === '#') return true;
    if (i >= t.length || (f[i] !== '+' && f[i] !== t[i])) return false;
  }
  return f.length === t.length;
}

/* ---------- WebSocket (só o necessário: quadros binários, ping e fechar) ---------- */
function quadro(op, dados) {
  const n = dados.length;
  let cab;
  if (n < 126) cab = Buffer.from([0x80 | op, n]);
  else if (n < 65536) cab = Buffer.from([0x80 | op, 126, n >> 8, n & 255]);
  else { cab = Buffer.alloc(10); cab[0] = 0x80 | op; cab[1] = 127; cab.writeBigUInt64BE(BigInt(n), 2); }
  return Buffer.concat([cab, dados]);
}

/* Liga o servidor. porta 0 = qualquer porta livre. Devolve { porta, url, estado(), fechar() }. */
function iniciar(op) {
  const o = Object.assign({ porta: 8284, perda: 0, atraso: 0, silencioso: false }, op || {});
  const clientes = new Set();
  const conta = { recados: 0, perdidos: 0, conexoes: 0 };
  function publicar(topico, dados) {
    const t = Buffer.from(topico);
    const pkt = pacote(0x30, Buffer.concat([Buffer.from([t.length >> 8, t.length & 255]), t, dados]));
    for (const c of clientes) {
      if (![...c.filtros].some(f => casa(f, topico))) continue;
      conta.recados++;
      if (o.perda && Math.random() < o.perda) { conta.perdidos++; continue; }
      if (o.atraso) setTimeout(() => c.enviar(pkt), Math.random() * o.atraso); else c.enviar(pkt);
    }
  }
  function tratarMqtt(c, p) {
    switch (p.tipo) {
      case 1: c.enviar(Buffer.from([0x20, 2, 0, 0])); break;                                       /* CONNECT -> CONNACK */
      case 3: {                                                                                      /* PUBLISH */
        const t = lerTexto(p.corpo, 0), qos = (p.flags >> 1) & 3;
        let i = t.i;
        if (qos > 0) { const pid = p.corpo.readUInt16BE(i); i += 2; if (qos === 1) c.enviar(Buffer.from([0x40, 2, pid >> 8, pid & 255])); }
        publicar(t.s, Buffer.from(p.corpo.subarray(i)));
        break;
      }
      case 8: {                                                                                      /* SUBSCRIBE */
        const pid = p.corpo.readUInt16BE(0), qs = [];
        let i = 2;
        while (i < p.corpo.length) { const t = lerTexto(p.corpo, i); c.filtros.add(t.s); i = t.i + 1; qs.push(0); }
        c.enviar(pacote(0x90, Buffer.from([pid >> 8, pid & 255].concat(qs))));
        break;
      }
      case 10: {                                                                                     /* UNSUBSCRIBE */
        const pid = p.corpo.readUInt16BE(0);
        let i = 2;
        while (i < p.corpo.length) { const t = lerTexto(p.corpo, i); c.filtros.delete(t.s); i = t.i; }
        c.enviar(Buffer.from([0xB0, 2, pid >> 8, pid & 255]));
        break;
      }
      case 12: c.enviar(Buffer.from([0xD0, 0])); break;                                             /* PINGREQ -> PINGRESP */
      case 14: c.fechar(); break;                                                                    /* DISCONNECT */
      default: break;
    }
  }
  const servidor = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Servidor MQTT local da Forja de Heróis (só para testes). Clientes: ' + clientes.size + '. Recados: ' + conta.recados + ', perdidos de propósito: ' + conta.perdidos + '.\n');
  });
  const soquetes = new Set();
  servidor.on('upgrade', (req, sock) => {
    const chave = req.headers['sec-websocket-key'];
    if (!chave || String(req.headers.upgrade).toLowerCase() !== 'websocket') { sock.destroy(); return; }
    const aceite = crypto.createHash('sha1').update(chave + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    const pedidos = String(req.headers['sec-websocket-protocol'] || '').split(',').map(s => s.trim());
    sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + aceite + '\r\n' +
      (pedidos.includes('mqtt') ? 'Sec-WebSocket-Protocol: mqtt\r\n' : '') + '\r\n');
    sock.setNoDelay(true);
    soquetes.add(sock);
    conta.conexoes++;
    const c = {
      filtros: new Set(), aberto: true,
      enviar(dados) { if (c.aberto) { try { sock.write(quadro(2, dados)); } catch (e) { c.fechar(); } } },
      fechar() { if (!c.aberto) return; c.aberto = false; clientes.delete(c); try { sock.end(quadro(8, Buffer.alloc(0))); } catch (e) { /* já fechou */ } }
    };
    clientes.add(c);
    let bruto = Buffer.alloc(0), mqtt = Buffer.alloc(0), partes = [];
    sock.on('data', d => {
      bruto = Buffer.concat([bruto, d]);
      for (;;) {
        if (bruto.length < 2) return;
        const fin = bruto[0] & 0x80, opc = bruto[0] & 15, mascara = bruto[1] & 0x80;
        let n = bruto[1] & 127, i = 2;
        if (n === 126) { if (bruto.length < 4) return; n = bruto.readUInt16BE(2); i = 4; }
        else if (n === 127) { if (bruto.length < 10) return; n = Number(bruto.readBigUInt64BE(2)); i = 10; }
        if (!mascara) { c.fechar(); return; }                                                   /* o cliente sempre mascara */
        if (bruto.length < i + 4 + n) return;
        const m = bruto.subarray(i, i + 4), dados = Buffer.from(bruto.subarray(i + 4, i + 4 + n));
        for (let k = 0; k < dados.length; k++) dados[k] ^= m[k % 4];
        bruto = bruto.subarray(i + 4 + n);
        if (opc === 8) { c.fechar(); return; }
        if (opc === 9) { try { sock.write(quadro(10, dados)); } catch (e) { /* já fechou */ } continue; }
        if (opc === 10) continue;
        partes.push(dados);
        if (!fin) continue;
        mqtt = Buffer.concat([mqtt].concat(partes));
        partes = [];
        let r;
        try { r = lerPacotes(mqtt); } catch (e) { c.fechar(); return; }
        mqtt = Buffer.from(r.resto);
        r.lista.forEach(p => tratarMqtt(c, p));
      }
    });
    const fim = () => { c.aberto = false; clientes.delete(c); soquetes.delete(sock); };
    sock.on('close', fim);
    sock.on('error', fim);
  });
  return new Promise((ok, falha) => {
    servidor.once('error', falha);
    servidor.listen(o.porta, '127.0.0.1', () => {
      const porta = servidor.address().port;
      if (!o.silencioso) {
        console.log('Servidor MQTT local em ws://127.0.0.1:' + porta + (o.perda ? ' · perde ' + Math.round(o.perda * 100) + '% dos recados' : '') + (o.atraso ? ' · atraso de até ' + o.atraso + ' ms' : ''));
        console.log("No console de cada aba da Forja, antes de entrar na mesa: window.__forjaRede = { brokers: [{ url: 'ws://127.0.0.1:" + porta + "' }] }");
      }
      ok({
        porta, url: 'ws://127.0.0.1:' + porta,
        estado: () => Object.assign({ clientes: clientes.size }, conta),
        mudar(nova) { Object.assign(o, nova); },
        /* derruba todo mundo (testa a reconexão) sem desligar o servidor */
        derrubar() { soquetes.forEach(s => s.destroy()); },
        fechar: () => new Promise(r => { soquetes.forEach(s => s.destroy()); servidor.close(() => r()); })
      });
    });
  });
}

module.exports = { iniciar };

if (require.main === module) {
  const args = process.argv.slice(2);
  const opcao = (nome, pad) => { const i = args.indexOf('--' + nome); return i >= 0 ? Number(args[i + 1]) : pad; };
  iniciar({
    porta: Number(args.find(a => /^\d+$/.test(a))) || 8284,
    perda: Math.max(0, Math.min(1, opcao('perda', 0))),
    atraso: Math.max(0, opcao('atraso', 0))
  }).catch(e => { console.error('Não consegui ligar o servidor: ' + e.message); process.exitCode = 1; });
}
