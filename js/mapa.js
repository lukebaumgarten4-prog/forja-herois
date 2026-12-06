/* Forja de Heróis — mapas de batalha: os dados e as contas, sem tela (a tela fica em js/mapaui.js;
   testes em testes/mapa.test.js).
   Um mapa é uma grade de quadrados com terreno pintado, objetos, textos, uma imagem de fundo opcional,
   névoa e as fichas (os marcadores) de personagens, NPCs e criaturas. Cada mapa pertence a uma campanha
   do Painel do Mestre e é guardado por A.mapas (js/armazem.js), como as fichas e as mesas.
   Regras de 2024 usadas aqui (SRD 5.2, "Playing on a Grid" e "Creature Size and Space"):
   - cada quadrado representa 1,5 m (5 pés);
   - entrar num quadrado vizinho, inclusive na diagonal, custa 1 quadrado de deslocamento, e o alcance
     se conta em quadrados pelo caminho mais curto (por isso a régua conta a diagonal como 1);
   - espaço por tamanho: Miúdo 0,75 m (4 por quadrado), Pequeno e Médio 1 quadrado, Grande 2 × 2,
     Enorme 3 × 3 e Imenso 4 × 4.

   Mapa: { id, v, mesaId, nome, criado, atualizado, cols, lins, grade: { on, tom },
           fundo: { cor, img, iw, ih, x, y, w }, terreno, objetos[], fichas[], nevoa: { on, rev }, livre }
   - terreno: uma letra por quadrado, linha por linha ('.' = sem terreno; veja TERRENOS);
   - objetos: { id, t, x, y, s (lado em quadrados), r (giro de 90°), gm (só o mestre vê), txt (texto) };
   - fichas: { id, nome, tipo ('pj' | 'npc' | 'criatura'), ref ('j:<jogador>' | 'n:<npc>' | 'c:<combatente>' | ''),
               cor, tam, x, y, oculto (os jogadores não veem) };
   - nevoa.rev: os quadrados que os jogadores já veem, em trechos alternados (veja rle). */
window.DND = window.DND || {};
(function (D) {
  'use strict';
  const LIM = { min: 5, cols: 80, lins: 80, objetos: 800, fichas: 80, nome: 60, ficha: 40, texto: 60, img: 210 * 1024 };
  const PADRAO = { cols: 30, lins: 20 };
  const METROS = 1.5;                      /* cada quadrado: 1,5 m (5 pés) */

  /* c: a letra no terreno; cor: para miniaturas e para a cor base do desenho */
  const TERRENOS = Object.freeze([
    { c: 'g', id: 'grama', n: 'Grama', cor: '#5f8d3e' },
    { c: 'h', id: 'mato', n: 'Mato', cor: '#46702e' },
    { c: 't', id: 'terra', n: 'Terra', cor: '#8a6a45' },
    { c: 'a', id: 'areia', n: 'Areia', cor: '#d6bf8c' },
    { c: 'n', id: 'neve', n: 'Neve', cor: '#e6edf2' },
    { c: 'c', id: 'caverna', n: 'Chão de caverna', cor: '#6e655c' },
    { c: 'p', id: 'pedra', n: 'Piso de pedra', cor: '#8d8b86' },
    { c: 'd', id: 'madeira', n: 'Assoalho', cor: '#9b6c40' },
    { c: 'k', id: 'tapete', n: 'Tapete', cor: '#8f3039' },
    { c: 'w', id: 'agua', n: 'Água rasa', cor: '#4f90bf' },
    { c: 'f', id: 'funda', n: 'Água funda', cor: '#2b5e8f' },
    { c: 'm', id: 'lama', n: 'Pântano', cor: '#5b5a38' },
    { c: 'v', id: 'lava', n: 'Lava', cor: '#d9541f' },
    { c: '#', id: 'parede', n: 'Parede', cor: '#3c3937', solido: true },
    { c: 'r', id: 'rocha', n: 'Rocha', cor: '#51473e', solido: true },
    { c: 'x', id: 'abismo', n: 'Abismo', cor: '#0e0d0c' }
  ].map(Object.freeze));
  const TER = Object.create(null);
  TERRENOS.forEach(t => { TER[t.c] = t; });
  const LETRAS = '.' + TERRENOS.map(t => t.c).join('');
  const FORA = new RegExp('[^' + LETRAS.replace(/[#\-\\\]^]/g, '\\$&') + ']', 'g');

  /* gira: dá para virar 90°; grande: começa ocupando 2 × 2 */
  const OBJETOS = Object.freeze([
    { id: 'arvore', n: 'Árvore', grande: true },
    { id: 'pinheiro', n: 'Pinheiro' },
    { id: 'arbusto', n: 'Arbusto' },
    { id: 'pedra', n: 'Pedra' },
    { id: 'porta', n: 'Porta', gira: true },
    { id: 'escada', n: 'Escada', gira: true },
    { id: 'bau', n: 'Baú' },
    { id: 'barril', n: 'Barril' },
    { id: 'caixote', n: 'Caixote' },
    { id: 'mesa', n: 'Mesa', gira: true },
    { id: 'cama', n: 'Cama', gira: true },
    { id: 'fogueira', n: 'Fogueira' },
    { id: 'coluna', n: 'Coluna' },
    { id: 'estatua', n: 'Estátua' },
    { id: 'armadilha', n: 'Armadilha', gm: true },
    { id: 'dificil', n: 'Terreno difícil' },
    { id: 'texto', n: 'Texto' }
  ].map(Object.freeze));
  const OBJ = Object.create(null);
  OBJETOS.forEach(o => { OBJ[o.id] = o; });

  /* lado: quantos quadrados de lado (Miúdo: meio quadrado, 4 cabem num quadrado) */
  const TAMANHOS = Object.freeze([
    { id: 'miudo', n: 'Miúdo', lado: 0.5, espaco: '0,75 m (4 por quadrado)' },
    { id: 'pequeno', n: 'Pequeno', lado: 1, espaco: '1,5 m (1 quadrado)' },
    { id: 'medio', n: 'Médio', lado: 1, espaco: '1,5 m (1 quadrado)' },
    { id: 'grande', n: 'Grande', lado: 2, espaco: '3 m (2 × 2 quadrados)' },
    { id: 'enorme', n: 'Enorme', lado: 3, espaco: '4,5 m (3 × 3 quadrados)' },
    { id: 'imenso', n: 'Imenso', lado: 4, espaco: '6 m (4 × 4 quadrados)' }
  ].map(Object.freeze));
  const TAM = Object.create(null);
  TAMANHOS.forEach(t => { TAM[t.id] = t; });
  const lado = tam => (TAM[tam] ? TAM[tam].lado : 1);

  const CORES = Object.freeze(['#2f6fb0', '#2e8b57', '#7a4fb3', '#c0782b', '#b8325a', '#2a8a8c', '#6d7a22', '#5b6770', '#c9a227', '#a8342b', '#3b4fb8', '#7c5a3a']);
  const COR_NPC = 8, COR_CRIATURA = 9;
  const TIPOS = Object.freeze(['pj', 'npc', 'criatura']);
  const TOM = ['escura', 'clara'];

  const CONTROLE = /[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/g;
  const ID = /^[A-Za-z0-9_-]{1,40}$/, REF = /^[jnc]:[A-Za-z0-9_-]{1,64}$/;
  const HEX = /^#[0-9a-fA-F]{6}$/;
  const IMG = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const itens = (v, max) => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object' && !Array.isArray(x)).slice(0, max) : []);
  const txt = (v, max) => (typeof v === 'string' ? v : typeof v === 'number' && isFinite(v) ? String(v) : '').replace(/[\r\n\t]+/g, ' ').replace(CONTROLE, '').slice(0, max);
  const int = (v, min, max, pad) => {
    if (v == null || v === '' || typeof v === 'boolean') return pad;
    const n = Math.round(Number(v));
    return isFinite(n) ? Math.max(min, Math.min(max, n)) : pad;
  };
  /* número com passo (0,5 para Miúdo; 0,05 para a imagem de fundo) */
  const num = (v, min, max, pad, passo) => {
    if (v == null || v === '' || typeof v === 'boolean') return pad;
    let n = Number(v);
    if (!isFinite(n)) return pad;
    if (passo) n = Math.round(n / passo) * passo;
    n = Math.max(min, Math.min(max, n));
    return Math.round(n * 100) / 100;
  };
  const idOk = v => typeof v === 'string' && ID.test(v) && !(v in Object.prototype);
  const novoId = p => (p || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* ---------- névoa: quadrados revelados em trechos ---------- */
  /* bits[i] = 1: os jogadores veem o quadrado i. Trechos alternados, começando pelos escondidos,
     em base 36 separados por ponto. O último trecho escondido fica implícito: '' = tudo escondido. */
  function rle(bits) {
    const runs = [];
    let atual = 0, n = 0;
    for (let i = 0; i < bits.length; i++) {
      const b = bits[i] ? 1 : 0;
      if (b === atual) n++;
      else { runs.push(n); atual = b; n = 1; }
    }
    runs.push(n);
    if (runs.length % 2 === 1) runs.pop();
    return runs.map(x => x.toString(36)).join('.');
  }
  function desRle(s, n) {
    const bits = new Uint8Array(n);
    if (typeof s !== 'string' || !s || s.length > 20000) return bits;
    let i = 0, v = 0;
    for (const p of s.split('.')) {
      if (!/^[0-9a-z]{1,4}$/.test(p)) return new Uint8Array(n);
      const k = parseInt(p, 36);
      if (v && k) bits.fill(1, Math.min(n, i), Math.min(n, i + k));
      i += k;
      v ^= 1;
      if (i >= n) break;
    }
    return bits;
  }

  /* ---------- normalizar ---------- */
  function limparFicha(f, cols, lins) {
    const tam = TAM[f.tam] ? f.tam : 'medio', l = lado(tam), passo = l < 1 ? 0.5 : 1;
    const tipo = TIPOS.includes(f.tipo) ? f.tipo : 'criatura';
    return {
      id: idOk(f.id) ? f.id : novoId('f'), nome: txt(f.nome, LIM.ficha), tipo,
      ref: typeof f.ref === 'string' && REF.test(f.ref) ? f.ref : '',
      cor: int(f.cor, 0, CORES.length - 1, tipo === 'npc' ? COR_NPC : tipo === 'criatura' ? COR_CRIATURA : 0), tam,
      x: num(f.x, 0, Math.max(0, cols - Math.max(l, passo)), 0, passo),
      y: num(f.y, 0, Math.max(0, lins - Math.max(l, passo)), 0, passo),
      oculto: f.oculto === true
    };
  }
  function limparObjeto(o, cols, lins) {
    const t = OBJ[o.t] ? o.t : 'pedra';
    const s = int(o.s, 1, t === 'texto' ? 3 : 4, 1);
    const ocupa = t === 'texto' ? 1 : s;
    const r = {
      id: idOk(o.id) ? o.id : novoId('o'), t,
      x: int(o.x, 0, Math.max(0, cols - ocupa), 0), y: int(o.y, 0, Math.max(0, lins - ocupa), 0),
      s, r: OBJ[t].gira ? int(o.r, 0, 3, 0) : 0, gm: o.gm === true || (o.gm == null && !!OBJ[t].gm)
    };
    if (t === 'texto') r.txt = txt(o.txt, LIM.texto).trim() || 'Texto';
    return r;
  }
  function normalizar(o) {
    const src = obj(o);
    const cols = int(src.cols, LIM.min, LIM.cols, PADRAO.cols), lins = int(src.lins, LIM.min, LIM.lins, PADRAO.lins), n = cols * lins;
    const g = obj(src.grade), fu = obj(src.fundo), ne = obj(src.nevoa);
    const img = typeof fu.img === 'string' && fu.img.length <= LIM.img * 1.4 && IMG.test(fu.img) ? fu.img : '';
    const usados = new Set();
    const unico = (x, p) => { let id = x.id; while (usados.has(id)) id = novoId(p); usados.add(id); x.id = id; return x; };
    const m = {
      id: idOk(src.id) ? src.id : novoId('mp'), v: 1,
      mesaId: idOk(src.mesaId) ? src.mesaId : '',
      nome: txt(src.nome, LIM.nome), criado: txt(src.criado, 40) || new Date().toISOString(), atualizado: txt(src.atualizado, 40),
      cols, lins,
      grade: { on: g.on !== false, tom: TOM.includes(g.tom) ? g.tom : 'escura' },
      fundo: {
        cor: typeof fu.cor === 'string' && HEX.test(fu.cor) ? fu.cor.toLowerCase() : '#26221d', img,
        iw: img ? int(fu.iw, 1, 10000, 1) : 0, ih: img ? int(fu.ih, 1, 10000, 1) : 0,
        x: num(fu.x, -LIM.cols, LIM.cols, 0, 0.05), y: num(fu.y, -LIM.lins, LIM.lins, 0, 0.05), w: num(fu.w, 1, 400, cols, 0.05)
      },
      terreno: (typeof src.terreno === 'string' ? src.terreno.slice(0, n) : '').replace(FORA, '.').padEnd(n, '.'),
      objetos: itens(src.objetos, LIM.objetos).map(x => unico(limparObjeto(x, cols, lins), 'o')),
      fichas: itens(src.fichas, LIM.fichas).map(x => unico(limparFicha(x, cols, lins), 'f')),
      nevoa: { on: ne.on === true, rev: rle(desRle(ne.rev, n)) },
      livre: src.livre !== false
    };
    return m;
  }
  /* chao: letra do terreno que cobre o mapa todo no começo ('.' = nenhum) */
  function novo(nome, mesaId, cols, lins, chao) {
    const m = normalizar({ nome: String(nome || '').trim() || 'Novo mapa', mesaId, cols, lins });
    const c = typeof chao === 'string' && chao.length === 1 && LETRAS.includes(chao) ? chao : '.';
    m.terreno = c.repeat(m.cols * m.lins);
    return m;
  }

  /* ---------- terreno ---------- */
  const dentro = (m, x, y) => x >= 0 && y >= 0 && x < m.cols && y < m.lins;
  const indice = (m, x, y) => y * m.cols + x;
  const terrenoEm = (m, x, y) => (dentro(m, x, y) ? m.terreno[indice(m, x, y)] : '.');
  /* troca as letras de uma lista de índices; devolve quantas mudaram */
  function trocarLetras(m, lista, c) {
    if (!LETRAS.includes(c) || c.length !== 1) return 0;
    const a = m.terreno.split('');
    let n = 0;
    lista.forEach(i => { if (a[i] !== c) { a[i] = c; n++; } });
    if (n) m.terreno = a.join('');
    return n;
  }
  /* quadrados de um pincel de lado t com o ponteiro em (x, y) */
  function pincel(m, x, y, t) {
    const k = Math.max(1, Math.min(9, Math.round(t) || 1));
    const x0 = x - Math.floor((k - 1) / 2), y0 = y - Math.floor((k - 1) / 2), r = [];
    for (let j = y0; j < y0 + k; j++) for (let i = x0; i < x0 + k; i++) if (dentro(m, i, j)) r.push(indice(m, i, j));
    return r;
  }
  function retangulo(m, x0, y0, x1, y1) {
    const r = [];
    const ax = Math.max(0, Math.min(x0, x1)), bx = Math.min(m.cols - 1, Math.max(x0, x1));
    const ay = Math.max(0, Math.min(y0, y1)), by = Math.min(m.lins - 1, Math.max(y0, y1));
    for (let j = ay; j <= by; j++) for (let i = ax; i <= bx; i++) r.push(indice(m, i, j));
    return r;
  }
  /* o contorno de um retângulo (para fazer as paredes de uma sala de uma vez) */
  function contorno(m, x0, y0, x1, y1) {
    return retangulo(m, x0, y0, x1, y1).filter(i => {
      const x = i % m.cols, y = Math.floor(i / m.cols);
      return x === Math.min(x0, x1) || x === Math.max(x0, x1) || y === Math.min(y0, y1) || y === Math.max(y0, y1);
    });
  }
  /* balde: a área contínua (sem diagonal) com a mesma letra de (x, y) */
  function area(m, x, y) {
    if (!dentro(m, x, y)) return [];
    const alvo = m.terreno[indice(m, x, y)], visto = new Uint8Array(m.cols * m.lins), r = [], pilha = [indice(m, x, y)];
    visto[pilha[0]] = 1;
    while (pilha.length) {
      const i = pilha.pop();
      r.push(i);
      const cx = i % m.cols, cy = (i - cx) / m.cols;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        const nx = cx + dx, ny = cy + dy;
        if (!dentro(m, nx, ny)) return;
        const j = indice(m, nx, ny);
        if (!visto[j] && m.terreno[j] === alvo) { visto[j] = 1; pilha.push(j); }
      });
    }
    return r;
  }
  /* muda o tamanho do mapa sem bagunçar o que já está desenhado (o que sair da borda some) */
  function redimensionar(m, cols, lins) {
    const nc = int(cols, LIM.min, LIM.cols, m.cols), nl = int(lins, LIM.min, LIM.lins, m.lins);
    if (nc === m.cols && nl === m.lins) return false;
    const velhaN = desRle(m.nevoa.rev, m.cols * m.lins), novaN = new Uint8Array(nc * nl);
    let t = '';
    for (let y = 0; y < nl; y++) for (let x = 0; x < nc; x++) {
      t += x < m.cols && y < m.lins ? m.terreno[y * m.cols + x] : '.';
      if (x < m.cols && y < m.lins) novaN[y * nc + x] = velhaN[y * m.cols + x];
    }
    const cabe = (x, y, l) => x + l <= nc && y + l <= nl;
    m.objetos = m.objetos.filter(o => cabe(o.x, o.y, o.t === 'texto' ? 1 : o.s));
    m.fichas.forEach(f => {
      const l = Math.max(lado(f.tam), 0.5);
      f.x = Math.min(f.x, Math.max(0, nc - l));
      f.y = Math.min(f.y, Math.max(0, nl - l));
    });
    if (m.fundo.w === m.cols) m.fundo.w = nc;
    m.cols = nc; m.lins = nl; m.terreno = t;
    m.nevoa.rev = rle(novaN);
    return true;
  }

  /* ---------- objetos ---------- */
  /* o objeto que cobre (x, y), o de cima primeiro; comGm = false ignora os que só o mestre vê */
  function objetoEm(m, x, y, comGm) {
    for (let i = m.objetos.length - 1; i >= 0; i--) {
      const o = m.objetos[i];
      if (!comGm && o.gm) continue;
      const l = o.t === 'texto' ? 1 : o.s;
      if (x >= o.x && y >= o.y && x < o.x + l && y < o.y + l) return o;
    }
    return null;
  }
  function novoObjeto(m, t, x, y, op) {
    if (m.objetos.length >= LIM.objetos) return null;
    const o = limparObjeto(Object.assign({ t, x, y, s: OBJ[t] && OBJ[t].grande ? 2 : 1 }, op || {}), m.cols, m.lins);
    m.objetos.push(o);
    return o;
  }

  /* ---------- fichas (marcadores) ---------- */
  const fichaEm = (m, x, y, comOcultas) => {
    for (let i = m.fichas.length - 1; i >= 0; i--) {
      const f = m.fichas[i];
      if (!comOcultas && f.oculto) continue;
      const l = Math.max(lado(f.tam), 0.5);
      if (x >= f.x && y >= f.y && x < f.x + l && y < f.y + l) return f;
    }
    return null;
  };
  /* Algum quadrado de (x, y) com lado l está fora do mapa, numa parede ou embaixo de outra ficha? */
  function ocupado(m, x, y, l, menos) {
    const ll = Math.max(l, 0.5);
    if (x < 0 || y < 0 || x + ll > m.cols || y + ll > m.lins) return true;
    for (let j = Math.floor(y); j < Math.ceil(y + ll); j++) for (let i = Math.floor(x); i < Math.ceil(x + ll); i++) {
      const t = TER[terrenoEm(m, i, j)];
      if (t && t.solido) return true;
    }
    return m.fichas.some(f => f.id !== menos && f.x < x + ll && x < f.x + Math.max(lado(f.tam), 0.5) && f.y < y + ll && y < f.y + Math.max(lado(f.tam), 0.5));
  }
  /* O lugar livre mais perto de (x, y) para uma ficha de lado l (em volta, anel por anel). */
  function lugarLivre(m, x, y, l, menos) {
    const passo = l < 1 ? 0.5 : 1;
    const bx = Math.max(0, Math.min(m.cols - Math.max(l, passo), Math.round(x / passo) * passo));
    const by = Math.max(0, Math.min(m.lins - Math.max(l, passo), Math.round(y / passo) * passo));
    const maxR = Math.max(m.cols, m.lins) / passo;
    for (let r = 0; r <= maxR; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const px = bx + dx * passo, py = by + dy * passo;
        if (!ocupado(m, px, py, l, menos)) return { x: px, y: py };
      }
    }
    return { x: bx, y: by };   /* mapa cheio: fica em cima */
  }
  /* Põe no mapa (op: { nome, tipo, ref, cor, tam, oculto }) perto de (x, y). null se o mapa estiver cheio de fichas. */
  function porFicha(m, op, x, y) {
    if (m.fichas.length >= LIM.fichas) return null;
    const tipo = TIPOS.includes(op.tipo) ? op.tipo : 'criatura';
    const cor = op.cor != null ? op.cor : tipo === 'npc' ? COR_NPC : tipo === 'criatura' ? COR_CRIATURA : m.fichas.filter(f => f.tipo === 'pj').length % 8;
    const base = limparFicha(Object.assign({}, op, { tipo, cor, x: 0, y: 0 }), m.cols, m.lins);
    const p = lugarLivre(m, x == null ? m.cols / 2 : x, y == null ? m.lins / 2 : y, lado(base.tam));
    base.x = p.x; base.y = p.y;
    m.fichas.push(base);
    return base;
  }
  /* Move para (x, y), ajustando à grade e às bordas. Devolve a ficha ou null. */
  function moverFicha(m, id, x, y) {
    const f = m.fichas.find(z => z.id === id);
    if (!f || !isFinite(x) || !isFinite(y)) return null;
    const l = lado(f.tam), passo = l < 1 ? 0.5 : 1;
    f.x = num(x, 0, Math.max(0, m.cols - Math.max(l, passo)), f.x, passo);
    f.y = num(y, 0, Math.max(0, m.lins - Math.max(l, passo)), f.y, passo);
    return f;
  }
  const refDe = f => (f && f.ref ? { tipo: f.ref[0], id: f.ref.slice(2) } : null);

  /* ---------- régua ---------- */
  /* Distância em quadrados entre dois quadrados: pelo caminho mais curto, diagonal contando 1 (regra de 2024). */
  const distancia = (x0, y0, x1, y1) => Math.max(Math.abs(Math.round(x1) - Math.round(x0)), Math.abs(Math.round(y1) - Math.round(y0)));
  const metros = q => {
    const v = Math.round(q * METROS * 10) / 10;
    return (Number.isInteger(v) ? String(v) : String(v).replace('.', ',')) + ' m';
  };

  /* ---------- a mesa ao vivo ---------- */
  /* Código curto para saber se algo mudou (FNV-1a de 32 bits + tamanho). */
  function resumo(s) {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h.toString(36) + s.length.toString(36);
  }
  /* A parte fixa do mapa que vai para os jogadores (sem o que só o mestre vê). */
  function paraJogadores(m) {
    return {
      id: m.id, nome: m.nome, cols: m.cols, lins: m.lins, grade: Object.assign({}, m.grade), fundo: Object.assign({}, m.fundo),
      terreno: m.terreno, objetos: m.objetos.filter(o => !o.gm).map(o => Object.assign({}, o))
    };
  }
  /* Nome, se caiu e de quem é cada ficha, a partir da campanha (mesa do Painel do Mestre). */
  function infoFicha(f, mesa) {
    const r = refDe(f), c = obj(mesa).combate || {};
    let nome = f.nome, pv = null, pvMax = null, dono = '';
    if (r && mesa) {
      if (r.tipo === 'j') {
        const j = (mesa.jogadores || []).find(x => x.id === r.id);
        if (j) { nome = j.nome || nome; pv = j.pv; pvMax = j.pvMax; dono = j.vivo || ''; }
      } else if (r.tipo === 'n') {
        const n = (mesa.npcs || []).find(x => x.id === r.id);
        if (n) nome = n.nome || nome;
      } else if (r.tipo === 'c') {
        const e = (c.lista || []).find(x => x.id === r.id);
        if (e) { nome = e.nome || nome; pv = e.pv; pvMax = e.pvMax; }
      }
    }
    const lista = c.lista || [], vez = lista[c.turno];
    const naVez = !!(vez && lista.length && r && ((r.tipo === 'c' && vez.id === r.id) || (r.tipo === 'j' && vez.jogadorId === r.id)));
    return { nome: txt(nome, LIM.ficha).trim() || 'Sem nome', pv, pvMax, caido: pv != null && pv <= 0, naVez, dono };
  }
  /* Algum quadrado embaixo da ficha está revelado? (bits = a névoa aberta, um byte por quadrado) */
  function fichaRevelada(m, bits, f) {
    const l = Math.max(lado(f.tam), 0.5);
    for (let j = Math.floor(f.y); j < Math.ceil(f.y + l); j++) for (let i = Math.floor(f.x); i < Math.ceil(f.x + l); i++) if (bits[j * m.cols + i]) return true;
    return false;
  }
  /* O que muda durante o jogo: fichas que os jogadores veem e a névoa. As fichas escondidas pelo mestre
     e as que estão inteiras embaixo da névoa nem vão (menos as dos personagens dos jogadores). */
  function estadoVivo(m, mesa) {
    const bits = m.nevoa.on ? desRle(m.nevoa.rev, m.cols * m.lins) : null;
    const f = m.fichas.filter(x => !x.oculto && (!bits || x.tipo === 'pj' || fichaRevelada(m, bits, x))).map(x => {
      const i = infoFicha(x, mesa);
      return [x.id, i.nome, x.tipo[0], x.cor, x.tam, x.x, x.y, (i.caido ? 1 : 0) | (i.naVez ? 2 : 0), i.dono];
    });
    return { f, n: m.nevoa.on ? { on: true, rev: m.nevoa.rev } : { on: false, rev: '' }, livre: m.livre };
  }

  /* O que chega de outra pessoa passa por aqui antes de virar tela. */
  function limparBase(o) {
    const b = obj(o);
    if (!idOk(b.id)) return null;
    const m = normalizar(b);
    return { id: m.id, nome: m.nome, cols: m.cols, lins: m.lins, grade: m.grade, fundo: m.fundo, terreno: m.terreno, objetos: m.objetos.filter(x => !x.gm) };
  }
  const DONO = /^u:[A-Za-z0-9_.@:-]{1,118}$/;
  function limparEstado(o, cols, lins) {
    const e = obj(o), tipos = { p: 'pj', n: 'npc', c: 'criatura' };
    const fichas = [];
    const vistos = new Set();
    (Array.isArray(e.f) ? e.f : []).slice(0, LIM.fichas).forEach(a => {
      if (!Array.isArray(a) || !idOk(a[0]) || vistos.has(a[0])) return;
      vistos.add(a[0]);
      const f = limparFicha({ id: a[0], nome: a[1], tipo: tipos[a[2]], cor: a[3], tam: a[4], x: a[5], y: a[6] }, cols, lins);
      const fl = int(a[7], 0, 3, 0);
      f.caido = !!(fl & 1);
      f.naVez = !!(fl & 2);
      f.dono = typeof a[8] === 'string' && DONO.test(a[8]) ? a[8] : '';
      fichas.push(f);
    });
    const n = obj(e.n);
    return { fichas, nevoa: { on: n.on === true, rev: n.on === true ? rle(desRle(n.rev, cols * lins)) : '' }, livre: e.livre !== false };
  }
  /* O mapa que o jogador vê: a parte fixa + o estado. */
  function montarVista(base, estado) {
    if (!base) return null;
    const e = estado || { fichas: [], nevoa: { on: false, rev: '' }, livre: true };
    return Object.assign({}, base, { fichas: e.fichas, nevoa: e.nevoa, livre: e.livre });
  }
  /* O jogador vê este quadrado? (sem névoa, vê tudo) */
  function revelado(m, bits, x, y) {
    if (!m.nevoa || !m.nevoa.on) return true;
    const i = Math.floor(y) * m.cols + Math.floor(x);
    return !!(bits && bits[i]);
  }

  /* ---------- pedidos dos jogadores ---------- */
  /* Um jogador pediu para mover a ficha dele. Só vale se o mapa deixa (livre) e a ficha é mesmo dele. */
  function pedidoValido(m, mesa, dono, pedido) {
    const p = obj(pedido);
    if (!m.livre || !idOk(p.id) || !isFinite(p.x) || !isFinite(p.y)) return null;
    const f = m.fichas.find(x => x.id === p.id);
    if (!f || f.oculto) return null;
    const i = infoFicha(f, mesa);
    return i.dono && i.dono === dono ? f : null;
  }
  function limparPedido(o) {
    const p = obj(o);
    if (!idOk(p.id)) return null;
    const x = Number(p.x), y = Number(p.y), n = Number(p.n);
    if (!isFinite(x) || !isFinite(y) || !Number.isInteger(n) || n < 0 || n > 1e9) return null;
    return { id: p.id, x: num(x, 0, LIM.cols, 0, 0.5), y: num(y, 0, LIM.lins, 0, 0.5), n };
  }
  function limparPing(o) {
    const p = obj(o);
    const x = Number(p.x), y = Number(p.y), t = Number(p.t);
    if (!isFinite(x) || !isFinite(y) || !isFinite(t) || x < 0 || y < 0 || x > LIM.cols || y > LIM.lins || t <= 0 || t > 1e13) return null;
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, t: Math.round(t) };
  }

  /* ---------- exportar / importar ---------- */
  const FORMATO = 'forja-de-herois-mapa';
  const exportar = m => JSON.stringify({ formato: FORMATO, versao: 1, exportado: new Date().toISOString(), mapa: m }, null, 2);
  function importar(texto, mesaId) {
    let o;
    try { o = JSON.parse(String(texto == null ? '' : texto).trim()); }
    catch (e) { const x = new Error('Esse texto não é um JSON válido. Copie o conteúdo inteiro do arquivo.'); x.mapa = true; throw x; }
    const b = obj(o), m = b.formato === FORMATO ? obj(b.mapa) : b;
    if (typeof m.terreno !== 'string' || !m.cols || !m.lins) { const x = new Error('Não encontrei um mapa nesse texto.'); x.mapa = true; throw x; }
    const r = normalizar(Object.assign({}, m, { id: novoId('mp'), mesaId: mesaId || m.mesaId }));
    r.fichas = r.fichas.map(f => Object.assign(f, { ref: '' }));   /* as ligações eram com outra campanha */
    return r;
  }

  D.mapa = {
    LIM, PADRAO, METROS, TERRENOS, TER, LETRAS, OBJETOS, OBJ, TAMANHOS, TAM, CORES, TIPOS, lado,
    rle, desRle, normalizar, novo, novoId,
    dentro, indice, terrenoEm, trocarLetras, pincel, retangulo, contorno, area, redimensionar,
    objetoEm, novoObjeto, fichaEm, ocupado, lugarLivre, porFicha, moverFicha, refDe,
    distancia, metros, resumo, paraJogadores, infoFicha, estadoVivo, limparBase, limparEstado, montarVista, revelado,
    pedidoValido, limparPedido, limparPing, exportar, importar
  };
})(window.DND);
