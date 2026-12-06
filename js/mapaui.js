/* Forja de Heróis — mapas de batalha: a tela.
   - A.mapaVista(op): o mapa desenhado num <canvas> (zoom, arrastar e as ferramentas). Serve ao editor e à
     mesa ao vivo: op.modo 'editor' (tudo), 'mestre' (na mesa ao vivo: mover fichas, névoa, régua e sinal)
     ou 'jogador' (mover a própria ficha, se o mestre deixar; régua e sinal);
   - A.telaMapa(raiz, id): o editor (#mapa-<id>): terreno, paredes, objetos, textos, imagem de fundo, névoa
     e as fichas da campanha (personagens, NPCs e o combate), com desfazer e refazer;
   - A.abaMapas(mesa, redesenhar): a aba "Mapas" do Painel do Mestre; A.mapaMiniatura(m): a miniatura;
   - A.mapaImagem(arquivo): reduz uma imagem para virar o fundo de um mapa.
   Os dados e as contas ficam em js/mapa.js (D.mapa); os mapas são guardados por A.mapas (js/armazem.js).
   Desenho: terreno, névoa e grade em pixels do aparelho (sem frestas entre os quadrados); objetos em
   coordenadas do mapa (1 = um quadrado). Nenhum texto de dados entra como HTML. */
window.APP = window.APP || {};
(function (A, D) {
  'use strict';
  const h = A.h, MP = D.mapa;
  const ZMIN = 4, ZMAX = 160;                       /* pixels por quadrado */
  const IMG_MAX = 170 * 1024, IMG_LADO = 2048;      /* o mapa inteiro precisa caber num documento da conta (240 KB) */
  const IMG_OK = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  const BORDA_TIPO = { pj: '#f4efe6', npc: '#e2b356', criatura: '#2a0d0d' };
  const NOME_TIPO = { pj: 'Personagem', npc: 'NPC', criatura: 'Criatura' };
  const ICONE_TIPO = { pj: 'grupo', npc: 'mascara', criatura: 'caveira' };
  const FONTE = '"Alegreya Sans", "Segoe UI", system-ui, sans-serif';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lado = f => Math.max(MP.lado(f.tam), 0.5);
  const quadrados = n => n + (n === 1 ? ' quadrado' : ' quadrados');
  const medida = n => quadrados(n) + ' · ' + MP.metros(n);
  const naoDigitando = () => {
    const a = document.activeElement;
    return !(a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) && !document.querySelector('dialog[open]');
  };

  /* ---------- texturas do terreno (desenhadas uma vez, guardadas por tamanho) ---------- */
  function semente(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
  function sorteador(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const variante = (i, j) => (Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(i ^ (j << 5), 1274126177)) >>> 30;
  const TAMANHOS_TEX = [12, 16, 24, 32, 48, 64, 96, 128];
  const balde = px => TAMANHOS_TEX.find(t => t >= px) || 128;
  const TEX = new Map();
  const base = (g, cor) => { g.fillStyle = cor; g.fillRect(0, 0, 1, 1); };
  function pontos(g, r, n, cores, rmin, rmax) {
    for (let i = 0; i < n; i++) {
      g.fillStyle = cores[Math.floor(r() * cores.length)];
      g.beginPath(); g.arc(r(), r(), rmin + r() * (rmax - rmin), 0, TAU); g.fill();
    }
  }
  function tufos(g, r, n, cores, comp, larg) {
    g.lineWidth = larg; g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = r(), y = r(), a = -Math.PI / 2 + (r() - 0.5) * 1.3, l = comp * (0.6 + r() * 0.6);
      g.strokeStyle = cores[Math.floor(r() * cores.length)];
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  }
  function ondas(g, r, cor, n) {
    g.strokeStyle = cor; g.lineWidth = 0.03; g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = r() * 0.7, y = 0.1 + r() * 0.8, l = 0.2 + r() * 0.25;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 0.07, x + l, y); g.stroke();
    }
  }
  function rachas(g, r, cor, n, larg) {
    g.strokeStyle = cor; g.lineWidth = larg || 0.02; g.lineCap = 'round'; g.lineJoin = 'round';
    for (let i = 0; i < n; i++) {
      let x = r(), y = r();
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 3; k++) { x += (r() - 0.5) * 0.34; y += (r() - 0.5) * 0.34; g.lineTo(x, y); }
      g.stroke();
    }
  }
  const PINTA = {
    g(g, r) { base(g, '#5f8d3e'); pontos(g, r, 9, ['#679a44', '#557f37'], 0.04, 0.09); tufos(g, r, 16, ['#77ab4f', '#4b7531', '#6b9e47'], 0.09, 0.025); },
    h(g, r) { base(g, '#46702e'); pontos(g, r, 7, ['#3b6327', '#52803a'], 0.08, 0.16); tufos(g, r, 24, ['#5d9140', '#365c23', '#6aa048'], 0.14, 0.03); },
    t(g, r) { base(g, '#8a6a45'); pontos(g, r, 26, ['#7b5d3b', '#977651', '#80623f'], 0.012, 0.035); pontos(g, r, 3, ['#6f5536', '#a3845e'], 0.03, 0.05); },
    a(g, r) { base(g, '#d6bf8c'); pontos(g, r, 30, ['#ccb37d', '#e0cc9f', '#c4aa72'], 0.008, 0.02); ondas(g, r, '#c6ad7b', 2); },
    n(g, r) { base(g, '#e6edf2'); pontos(g, r, 14, ['#d6e0e8', '#f6f9fb', '#dce5ec'], 0.02, 0.07); },
    c(g, r) { base(g, '#6e655c'); pontos(g, r, 8, ['#645b52', '#7a7066', '#5c544b'], 0.06, 0.14); rachas(g, r, '#534c45', 2); },
    p(g, r) {
      base(g, '#6c6a66');
      const cores = ['#8d8b86', '#96948e', '#85837e', '#9a9791'];
      [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]].forEach(([x, y]) => { g.fillStyle = cores[Math.floor(r() * cores.length)]; g.fillRect(x + 0.03, y + 0.03, 0.44, 0.44); });
      pontos(g, r, 8, ['#7f7d78', '#a19e98'], 0.01, 0.03);
    },
    d(g, r) {
      base(g, '#9b6c40');
      for (let i = 0; i < 3; i++) {
        const y = i / 3;
        g.fillStyle = ['#9b6c40', '#a57447', '#916339'][Math.floor(r() * 3)];
        g.fillRect(0, y, 1, 1 / 3);
        g.fillStyle = '#6f4a28'; g.fillRect(0, y, 1, 0.025); g.fillRect(0.1 + r() * 0.8, y, 0.022, 1 / 3);
        g.strokeStyle = 'rgba(80,50,25,.35)'; g.lineWidth = 0.012;
        g.beginPath(); g.moveTo(0, y + 0.14 + r() * 0.1); g.bezierCurveTo(0.3, y + 0.1, 0.6, y + 0.22, 1, y + 0.15); g.stroke();
      }
    },
    k(g, r) {
      base(g, '#8f3039');
      g.strokeStyle = '#a7404a'; g.lineWidth = 0.05;
      g.beginPath(); g.moveTo(0.5, 0.1); g.lineTo(0.9, 0.5); g.lineTo(0.5, 0.9); g.lineTo(0.1, 0.5); g.closePath(); g.stroke();
      g.fillStyle = '#c8962e'; g.beginPath(); g.arc(0.5, 0.5, 0.06, 0, TAU); g.fill();
      pontos(g, r, 10, ['#862b33', '#9a3540'], 0.01, 0.03);
    },
    w(g, r) { base(g, '#4f90bf'); ondas(g, r, '#6fa9d2', 3); ondas(g, r, '#4584b2', 2); },
    f(g, r) { base(g, '#2b5e8f'); ondas(g, r, '#3a6f9f', 3); ondas(g, r, '#22507c', 2); },
    m(g, r) { base(g, '#5b5a38'); pontos(g, r, 6, ['#4a4a2d', '#51502f', '#466048'], 0.07, 0.15); tufos(g, r, 10, ['#6f7a3c', '#7b8545'], 0.12, 0.025); },
    v(g, r) { base(g, '#8a2a0e'); pontos(g, r, 7, ['#d9541f', '#e8692a', '#c94a1a'], 0.12, 0.24); rachas(g, r, '#f5b13a', 3, 0.035); pontos(g, r, 6, ['#ffd166'], 0.01, 0.03); },
    '#'(g, r) {
      base(g, '#26231f');
      for (let i = 0; i < 4; i++) {
        const off = i % 2 ? 0.25 : 0;
        for (let x = -off; x < 1; x += 0.5) { g.fillStyle = ['#3c3937', '#45413e', '#363331'][Math.floor(r() * 3)]; g.fillRect(x + 0.02, i * 0.25 + 0.02, 0.46, 0.21); }
      }
    },
    r(g, r) {
      base(g, '#51473e');
      for (let i = 0; i < 5; i++) {
        const x = r(), y = r(), s = 0.25 + r() * 0.3;
        g.fillStyle = ['#5c5147', '#473e36', '#62574c', '#4b4239'][i % 4];
        g.beginPath(); g.moveTo(x, y - s / 2); g.lineTo(x + s / 2, y); g.lineTo(x + s / 5, y + s / 2); g.lineTo(x - s / 2, y + s / 4); g.closePath(); g.fill();
      }
    },
    x(g, r) { base(g, '#0e0d0c'); pontos(g, r, 6, ['#171513', '#0a0909'], 0.05, 0.12); }
  };
  function textura(c, px, va) {
    const k = c + px + '|' + va;
    let t = TEX.get(k);
    if (t) return t;
    if (TEX.size > 700) TEX.clear();
    t = document.createElement('canvas');
    t.width = t.height = px;
    const g = t.getContext('2d');
    g.scale(px, px);
    (PINTA[c] || ((gg) => base(gg, MP.TER[c] ? MP.TER[c].cor : '#888')))(g, sorteador(semente(c + va)));
    TEX.set(k, t);
    return t;
  }

  /* ---------- objetos (desenhados num quadrado de 0 a 1; o tamanho e o giro vêm de fora) ---------- */
  function circulo(g, x, y, r, cor) { g.fillStyle = cor; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  function anel(g, x, y, r, cor, l) { g.strokeStyle = cor; g.lineWidth = l; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }
  function poligono(g, pts, cor, borda, l) {
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
    if (cor) { g.fillStyle = cor; g.fill(); }
    if (borda) { g.strokeStyle = borda; g.lineWidth = l || 0.03; g.lineJoin = 'round'; g.stroke(); }
  }
  function retArred(g, x, y, w, a, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + a, r); g.arcTo(x + w, y + a, x, y + a, r); g.arcTo(x, y + a, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function traco(g, x0, y0, x1, y1, cor, l) { g.strokeStyle = cor; g.lineWidth = l; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
  const sombra = (g, x, y, r) => circulo(g, x + 0.04, y + 0.06, r, 'rgba(0,0,0,.28)');
  function estrela(g, x, y, r1, r2, n, cor) { const p = []; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, r = i % 2 ? r2 : r1; p.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } poligono(g, p, cor); }
  const DESENHO = {
    arvore(g) {
      sombra(g, 0.5, 0.5, 0.44);
      [[0.5, 0.52, 0.42, '#355f24'], [0.34, 0.44, 0.24, '#41742c'], [0.64, 0.42, 0.23, '#41742c'], [0.52, 0.66, 0.24, '#3c6b29'], [0.5, 0.38, 0.22, '#4a8233']].forEach(([x, y, r, c]) => circulo(g, x, y, r, c));
      [[0.4, 0.36, 0.11], [0.6, 0.32, 0.09], [0.36, 0.56, 0.08]].forEach(([x, y, r]) => circulo(g, x, y, r, '#5f9a40'));
    },
    pinheiro(g) { sombra(g, 0.5, 0.5, 0.4); estrela(g, 0.5, 0.5, 0.46, 0.25, 9, '#24492a'); estrela(g, 0.5, 0.5, 0.32, 0.17, 9, '#2f5e33'); estrela(g, 0.5, 0.5, 0.18, 0.1, 9, '#3d7a3f'); circulo(g, 0.5, 0.5, 0.05, '#5b3b1e'); },
    arbusto(g) {
      sombra(g, 0.5, 0.52, 0.3);
      [[0.5, 0.54, 0.28, '#41722c'], [0.37, 0.46, 0.16, '#4f8835'], [0.62, 0.45, 0.15, '#4f8835'], [0.52, 0.63, 0.14, '#4a7f31']].forEach(([x, y, r, c]) => circulo(g, x, y, r, c));
      circulo(g, 0.42, 0.42, 0.06, '#6aa34a');
    },
    pedra(g) {
      sombra(g, 0.5, 0.52, 0.3);
      poligono(g, [[0.18, 0.56], [0.28, 0.3], [0.52, 0.2], [0.78, 0.33], [0.82, 0.6], [0.62, 0.8], [0.32, 0.8]], '#8a8580', '#5a5652', 0.035);
      poligono(g, [[0.3, 0.36], [0.52, 0.26], [0.68, 0.37], [0.5, 0.5]], '#a7a29c');
      poligono(g, [[0.5, 0.5], [0.68, 0.37], [0.76, 0.58], [0.6, 0.7]], '#7b7671');
    },
    porta(g) {
      g.fillStyle = '#4a3017'; g.fillRect(0, 0.36, 1, 0.28);
      g.fillStyle = '#8b5a2b'; g.fillRect(0.07, 0.4, 0.86, 0.2);
      traco(g, 0.35, 0.41, 0.35, 0.59, '#6b4320', 0.02); traco(g, 0.65, 0.41, 0.65, 0.59, '#6b4320', 0.02);
      circulo(g, 0.82, 0.5, 0.035, '#d8b25a');
    },
    escada(g) {
      g.fillStyle = '#3e3a36'; g.fillRect(0.08, 0.04, 0.84, 0.92);
      for (let i = 0; i < 6; i++) { g.fillStyle = 'hsl(30, 6%, ' + (30 + i * 7) + '%)'; g.fillRect(0.11, 0.06 + i * 0.148, 0.78, 0.12); }
    },
    bau(g) {
      sombra(g, 0.5, 0.52, 0.3);
      g.fillStyle = '#6e421e'; retArred(g, 0.14, 0.26, 0.72, 0.5, 0.06); g.fill();
      g.fillStyle = '#8c5a2c'; retArred(g, 0.18, 0.3, 0.64, 0.2, 0.04); g.fill();
      g.fillStyle = '#c8962e'; g.fillRect(0.14, 0.49, 0.72, 0.05); g.fillRect(0.26, 0.26, 0.05, 0.5); g.fillRect(0.69, 0.26, 0.05, 0.5);
      circulo(g, 0.5, 0.52, 0.055, '#e2b356');
    },
    barril(g) { sombra(g, 0.5, 0.5, 0.36); circulo(g, 0.5, 0.5, 0.36, '#8b5a2b'); anel(g, 0.5, 0.5, 0.335, '#3f2814', 0.05); anel(g, 0.5, 0.5, 0.22, '#5e3c1d', 0.035); circulo(g, 0.5, 0.5, 0.07, '#4e3217'); },
    caixote(g) {
      sombra(g, 0.5, 0.5, 0.34);
      g.fillStyle = '#b0834f'; g.fillRect(0.15, 0.15, 0.7, 0.7);
      g.strokeStyle = '#7a5530'; g.lineWidth = 0.05; g.strokeRect(0.15, 0.15, 0.7, 0.7);
      traco(g, 0.18, 0.18, 0.82, 0.82, '#8a6238', 0.05); traco(g, 0.82, 0.18, 0.18, 0.82, '#8a6238', 0.05);
    },
    mesa(g) {
      sombra(g, 0.5, 0.52, 0.4);
      g.fillStyle = '#6b4626'; retArred(g, 0.04, 0.18, 0.92, 0.64, 0.07); g.fill();
      g.fillStyle = '#9b6c40'; retArred(g, 0.08, 0.22, 0.84, 0.56, 0.05); g.fill();
      traco(g, 0.12, 0.42, 0.88, 0.4, 'rgba(70,40,15,.35)', 0.015); traco(g, 0.12, 0.58, 0.88, 0.6, 'rgba(70,40,15,.35)', 0.015);
    },
    cama(g) {
      g.fillStyle = '#4e3217'; retArred(g, 0.16, 0.04, 0.68, 0.92, 0.05); g.fill();
      g.fillStyle = '#3f6a9e'; retArred(g, 0.2, 0.3, 0.6, 0.62, 0.04); g.fill();
      g.fillStyle = '#eee8dc'; retArred(g, 0.24, 0.09, 0.52, 0.17, 0.05); g.fill();
      traco(g, 0.21, 0.38, 0.79, 0.38, '#5a85bb', 0.04);
    },
    fogueira(g) {
      const gr = g.createRadialGradient(0.5, 0.5, 0.05, 0.5, 0.5, 0.5);
      gr.addColorStop(0, 'rgba(255,180,60,.55)'); gr.addColorStop(1, 'rgba(255,120,30,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 1, 1);
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8; circulo(g, 0.5 + Math.cos(a) * 0.3, 0.5 + Math.sin(a) * 0.3, 0.075, i % 2 ? '#77736e' : '#8d8984'); }
      traco(g, 0.32, 0.36, 0.68, 0.64, '#5b3b1e', 0.08); traco(g, 0.68, 0.36, 0.32, 0.64, '#6b4626', 0.08);
      estrela(g, 0.5, 0.5, 0.2, 0.09, 6, '#f08a24'); estrela(g, 0.5, 0.5, 0.12, 0.05, 6, '#ffd166');
    },
    coluna(g) {
      sombra(g, 0.5, 0.5, 0.38);
      const gr = g.createRadialGradient(0.42, 0.4, 0.05, 0.5, 0.5, 0.38);
      gr.addColorStop(0, '#d3cec6'); gr.addColorStop(1, '#8a857e');
      g.fillStyle = gr; g.beginPath(); g.arc(0.5, 0.5, 0.38, 0, TAU); g.fill();
      anel(g, 0.5, 0.5, 0.38, '#5f5b56', 0.04); anel(g, 0.5, 0.5, 0.26, 'rgba(95,91,86,.5)', 0.025);
    },
    estatua(g) {
      sombra(g, 0.5, 0.52, 0.4);
      g.fillStyle = '#6f6b66'; g.fillRect(0.1, 0.1, 0.8, 0.8);
      g.fillStyle = '#8f8a84'; g.fillRect(0.15, 0.15, 0.7, 0.7);
      g.fillStyle = '#b4afa8'; g.beginPath(); g.ellipse(0.5, 0.56, 0.27, 0.14, 0, 0, TAU); g.fill();
      circulo(g, 0.5, 0.42, 0.12, '#cdc8c1');
    },
    armadilha(g) {
      g.fillStyle = 'rgba(200,40,40,.18)'; g.fillRect(0.06, 0.06, 0.88, 0.88);
      g.setLineDash([0.08, 0.06]); g.strokeStyle = '#d23b3b'; g.lineWidth = 0.05; g.strokeRect(0.08, 0.08, 0.84, 0.84); g.setLineDash([]);
      traco(g, 0.3, 0.3, 0.7, 0.7, '#d23b3b', 0.07); traco(g, 0.7, 0.3, 0.3, 0.7, '#d23b3b', 0.07);
    },
    dificil(g) {
      g.fillStyle = 'rgba(30,25,20,.14)'; g.fillRect(0, 0, 1, 1);
      [[0.28, 0.33], [0.71, 0.3], [0.5, 0.71]].forEach(([x, y]) => poligono(g, [[x, y - 0.13], [x + 0.14, y + 0.1], [x - 0.14, y + 0.1]], 'rgba(60,48,36,.85)', 'rgba(240,230,210,.9)', 0.03));
    }
  };
  /* Desenha o objeto o (não texto) com a transformação atual em quadrados do mapa. */
  function desenharObjeto(g, o) {
    const f = DESENHO[o.t];
    if (!f) return;
    g.save();
    g.translate(o.x + o.s / 2, o.y + o.s / 2);
    if (o.r) g.rotate(o.r * Math.PI / 2);
    g.translate(-o.s / 2, -o.s / 2);
    g.scale(o.s, o.s);
    f(g);
    g.restore();
  }
  /* Um desenho pequeno do objeto ou do terreno para os botões. */
  function amostraObjeto(t) {
    const c = h('canvas.mapa-amostra', { width: 56, height: 56, 'aria-hidden': 'true' });
    const g = c.getContext('2d');
    if (t === 'texto') {
      g.fillStyle = '#f4efe6'; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 5;
      g.font = '700 40px ' + FONTE; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.strokeText('Aa', 28, 30); g.fillText('Aa', 28, 30);
      return c;
    }
    g.scale(56, 56);
    if (DESENHO[t]) DESENHO[t](g);
    return c;
  }
  function amostraTerreno(c) {
    const cv = h('canvas.mapa-amostra', { width: 48, height: 48, 'aria-hidden': 'true' });
    const g = cv.getContext('2d');
    if (c === '.') {
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { g.fillStyle = (i + j) % 2 ? '#bdb5a8' : '#e9e2d6'; g.fillRect(i * 12, j * 12, 12, 12); }
      g.strokeStyle = '#9b1b30'; g.lineWidth = 4; g.beginPath(); g.moveTo(6, 42); g.lineTo(42, 6); g.stroke();
    } else g.drawImage(textura(c, 48, 0), 0, 0);
    return cv;
  }

  /* ---------- imagens de fundo ---------- */
  const IMAGENS = new Map();
  function imagem(url, aoCarregar) {
    let r = IMAGENS.get(url);
    if (!r) {
      if (IMAGENS.size > 8) IMAGENS.delete(IMAGENS.keys().next().value);
      const img = new Image();
      r = { img, ok: false, erro: false, quem: new Set() };
      const reg = r;
      img.onload = () => { reg.ok = true; reg.quem.forEach(f => { try { f(); } catch (e) { /* tela fechada */ } }); reg.quem.clear(); };
      img.onerror = () => { reg.erro = true; reg.quem.clear(); };
      img.src = url;
      IMAGENS.set(url, r);
    }
    if (r.ok) return r.img;
    if (aoCarregar && !r.erro) r.quem.add(aoCarregar);
    return null;
  }
  /* Reduz a imagem escolhida até caber (JPEG; o lado maior até 2048 px). */
  A.mapaImagem = function (arquivo) {
    return new Promise((ok, falha) => {
      if (!arquivo || !/^image\//.test(arquivo.type || '')) { falha(new Error('tipo')); return; }
      if (arquivo.size > 30 * 1024 * 1024) { falha(new Error('enorme')); return; }
      const url = URL.createObjectURL(arquivo);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const cv = document.createElement('canvas'), g = cv.getContext('2d');
        let lado = IMG_LADO, q = 0.8, saida = '';
        for (let i = 0; i < 14; i++) {
          const esc = Math.min(1, lado / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
          cv.width = Math.max(1, Math.round((img.naturalWidth || 1) * esc));
          cv.height = Math.max(1, Math.round((img.naturalHeight || 1) * esc));
          g.fillStyle = '#26221d';
          g.fillRect(0, 0, cv.width, cv.height);
          g.drawImage(img, 0, 0, cv.width, cv.height);
          saida = cv.toDataURL('image/jpeg', q);
          if (saida.length <= IMG_MAX) break;
          if (q > 0.58) q -= 0.08; else lado = Math.round(lado * 0.8);
        }
        if (saida.length <= IMG_MAX && IMG_OK.test(saida)) ok({ url: saida, w: cv.width, h: cv.height }); else falha(new Error('grande'));
      };
      img.onerror = () => { URL.revokeObjectURL(url); falha(new Error('ler')); };
      img.src = url;
    });
  };
  const erroImagem = e => {
    const m = e && e.message;
    return m === 'tipo' ? 'Esse arquivo não é uma imagem.' : m === 'enorme' ? 'Imagem grande demais (até 30 MB).' :
      m === 'grande' ? 'Não consegui deixar essa imagem pequena o bastante. Tente uma menor.' : 'Não consegui ler essa imagem.';
  };

  /* ---------- miniatura ---------- */
  A.mapaMiniatura = function (m, larg, alt) {
    const q = clamp(Math.floor(Math.min((larg || 280) / m.cols, (alt || 170) / m.lins)), 1, 14);
    const cv = h('canvas.mapa-mini', { width: m.cols * q, height: m.lins * q, role: 'img', 'aria-label': 'Miniatura do mapa ' + (m.nome || 'sem nome') });
    const pintar = () => {
      const g = cv.getContext('2d');
      g.fillStyle = m.fundo.cor; g.fillRect(0, 0, cv.width, cv.height);
      const im = m.fundo.img ? imagem(m.fundo.img, pintar) : null;
      if (im) { const ar = m.fundo.iw ? m.fundo.ih / m.fundo.iw : im.naturalHeight / im.naturalWidth; g.drawImage(im, m.fundo.x * q, m.fundo.y * q, m.fundo.w * q, m.fundo.w * ar * q); }
      for (let j = 0; j < m.lins; j++) for (let i = 0; i < m.cols; i++) {
        const c = m.terreno[j * m.cols + i];
        if (c !== '.' && MP.TER[c]) { g.fillStyle = MP.TER[c].cor; g.fillRect(i * q, j * q, q, q); }
      }
      m.objetos.forEach(o => { if (o.t === 'texto' || o.t === 'dificil') return; const l = o.s * q; circulo(g, o.x * q + l / 2, o.y * q + l / 2, Math.max(1, l * 0.32), 'rgba(25,18,12,.6)'); });
      m.fichas.forEach(f => { const l = lado(f) * q; circulo(g, f.x * q + l / 2, f.y * q + l / 2, Math.max(1.5, l * 0.42), MP.CORES[f.cor]); });
    };
    pintar();
    return cv;
  };

  /* Iniciais para a ficha redonda: "Goblin 2" vira G2; "Lia Brasa", LB. */
  function iniciais(nome) {
    const p = String(nome || '').trim().split(/\s+/).filter(Boolean).map(x => Array.from(x));
    if (!p.length) return '?';
    const ult = p[p.length - 1].join('');
    if (p.length > 1 && /^\d+$/.test(ult)) return (p[0][0] + ult).toUpperCase().slice(0, 3);
    return (p.length > 1 ? p[0][0] + p[1][0] : p[0].slice(0, 2).join('')).toUpperCase();
  }
  /* Quadrados de uma linha reta entre dois quadrados (para o pincel não pular quadrados). */
  function linhaDeQuadrados(a, b) {
    const r = [];
    let x = a.x, y = a.y;
    const dx = Math.abs(b.x - x), dy = -Math.abs(b.y - y), sx = x < b.x ? 1 : -1, sy = y < b.y ? 1 : -1;
    let e = dx + dy;
    for (let k = 0; k < 400; k++) {
      r.push({ x, y });
      if (x === b.x && y === b.y) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x += sx; }
      if (e2 <= dx) { e += dx; y += sy; }
    }
    return r;
  }

  /* ---------- a vista ---------- */
  const CAMS = new Map();          /* posição e zoom de cada mapa, enquanto a página estiver aberta */
  let padraoNevoa = null;
  function nevoaMestre(g) {
    if (!padraoNevoa) {
      const c = document.createElement('canvas');
      c.width = c.height = 12;
      const p = c.getContext('2d');
      p.fillStyle = 'rgba(10,8,16,.55)'; p.fillRect(0, 0, 12, 12);
      p.strokeStyle = 'rgba(255,255,255,.10)'; p.lineWidth = 2;
      p.beginPath(); p.moveTo(-2, 14); p.lineTo(14, -2); p.stroke();
      padraoNevoa = c;
    }
    return g.createPattern(padraoNevoa, 'repeat');
  }
  const VISTA_FERR = {
    mover: { n: 'Mover', ico: 'cursor' }, regua: { n: 'Régua', ico: 'regua' }, ping: { n: 'Sinal', ico: 'alvo' },
    revelar: { n: 'Revelar', ico: 'olho' }, esconder: { n: 'Esconder', ico: 'oculto' }
  };

  A.mapaVista = function (op) {
    const modo = op.modo || 'editor', gm = modo !== 'jogador', editor = modo === 'editor';
    const opc = op.opc || { letra: 'g', pincel: 1, objeto: 'arvore', tamObj: 0, nevoa: 'revelar', forma: 'pincel', borracha: 'objetos' };
    const v = {
      cam: null, W: 0, H: 0, dpr: 1, ferr: op.ferramenta || 'mover', sel: null, acao: null, hover: null, pings: [],
      regua: null, reguaAte: 0, pendentes: new Map(), quadro: 0, vivo: true, nev: { k: '', bits: null }, espaco: false, soltando: null
    };
    const mapa = () => op.mapa();
    const eu = () => (op.eu ? op.eu() : '');
    const mesa = () => (op.mesa ? op.mesa() : null);
    const aviso = t => (op.aviso ? op.aviso(t) : A.aviso(t));
    const antes = () => { if (op.antes) op.antes(); };
    const depois = tipo => { if (op.depois) op.depois(tipo); };

    const cv = h('canvas.mapa-canvas', { tabindex: '0', role: 'img' });
    const ctx = cv.getContext('2d');
    const dica = h('p.mapa-dica', { 'aria-live': 'polite' });
    const btnZoom = (ico, rot, fn) => h('button.btn.sec.icone-so.mapa-zbtn', { type: 'button', 'aria-label': rot, title: rot, onclick: fn }, A.icone(ico));
    const telaCheia = document.fullscreenEnabled ? btnZoom('telaCheia', 'Tela cheia', () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else el.requestFullscreen().catch(() => aviso('O navegador não deixou abrir em tela cheia aqui.'));
    }) : null;
    const zoom = h('div.mapa-zoom', null,
      btnZoom('zoomMais', 'Aproximar', () => zoomCentro(1.25)),
      btnZoom('zoomMenos', 'Afastar', () => zoomCentro(0.8)),
      btnZoom('enquadrar', 'Ver o mapa inteiro', () => { enquadrar(); pedirDesenho(); }),
      telaCheia);
    const barra = op.barra ? h('div.mapa-barra-vista', { role: 'toolbar', 'aria-label': 'Ferramentas do mapa' }) : null;
    const el = h('div.mapa-vista' + (op.cls ? '.' + op.cls : ''), null, cv, barra, zoom, dica);

    /* ---------- câmera ---------- */
    function medir() {
      const r = el.getBoundingClientRect();
      const W = Math.max(1, Math.round(cv.clientWidth || r.width)), H = Math.max(1, Math.round(cv.clientHeight || r.height));
      const dpr = clamp(window.devicePixelRatio || 1, 1, 2);
      if (W === v.W && H === v.H && dpr === v.dpr) return false;
      v.W = W; v.H = H; v.dpr = dpr;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      if (!v.cam) {
        const guardada = op.chaveCam ? CAMS.get(op.chaveCam) : null;
        if (guardada) v.cam = Object.assign({}, guardada); else enquadrar();
      }
      limitar();
      return true;
    }
    function enquadrar() {
      const m = mapa();
      if (!m || !v.W) return;
      const topo = barra && v.H > 260 ? 48 : 0;          /* a barra de ferramentas da mesa ao vivo fica em cima do mapa */
      const z = clamp(Math.min(v.W / m.cols, (v.H - topo) / m.lins) * 0.94, ZMIN, ZMAX);
      v.cam = { z, x: m.cols / 2 - v.W / 2 / z, y: m.lins / 2 - (v.H + topo) / 2 / z };
      guardarCam();
    }
    function limitar() {
      const m = mapa();
      if (!m || !v.cam) return;
      const vw = v.W / v.cam.z, vh = v.H / v.cam.z;
      const lim = (p, tam, vis) => { const a = Math.min(-vis * 0.5, tam - vis * 0.5), b = Math.max(-vis * 0.5, tam - vis * 0.5); return clamp(p, a, b); };
      v.cam.x = lim(v.cam.x, m.cols, vw);
      v.cam.y = lim(v.cam.y, m.lins, vh);
    }
    const guardarCam = () => { if (op.chaveCam && v.cam) CAMS.set(op.chaveCam, Object.assign({}, v.cam)); };
    const mundo = (px, py) => ({ x: v.cam.x + px / v.cam.z, y: v.cam.y + py / v.cam.z });
    function zoomEm(f, px, py) {
      if (!v.cam) return;
      const w = mundo(px, py), z = clamp(v.cam.z * f, ZMIN, ZMAX);
      v.cam = { z, x: w.x - px / z, y: w.y - py / z };
      limitar(); guardarCam(); pedirDesenho();
    }
    const zoomCentro = f => zoomEm(f, v.W / 2, v.H / 2);
    function focar(x, y) {
      if (!v.cam) return;
      v.cam.x = x - v.W / 2 / v.cam.z;
      v.cam.y = y - v.H / 2 / v.cam.z;
      limitar(); guardarCam(); pedirDesenho();
    }

    /* ---------- névoa: os quadrados que os jogadores veem ---------- */
    function bitsDe(m) {
      const n = m.cols * m.lins;
      if (v.nev.k === '*' && v.nev.bits && v.nev.bits.length === n) return v.nev.bits;   /* pintando agora */
      const k = (m.nevoa ? m.nevoa.rev : '') + '|' + n;
      if (v.nev.k !== k || !v.nev.bits || v.nev.bits.length !== n) v.nev = { k, bits: MP.desRle(m.nevoa ? m.nevoa.rev : '', n) };
      return v.nev.bits;
    }
    const nevoaLigada = m => !!(m.nevoa && m.nevoa.on);
    function visivel(m, f) {
      if (gm || !nevoaLigada(m)) return true;
      if (f.dono && f.dono === eu()) return true;
      const bits = bitsDe(m), l = lado(f);
      for (let j = Math.floor(f.y); j < Math.ceil(f.y + l); j++) for (let i = Math.floor(f.x); i < Math.ceil(f.x + l); i++) if (bits[j * m.cols + i]) return true;
      return false;
    }
    const minha = f => !gm && !!f.dono && f.dono === eu();
    function posDe(f) {
      const p = v.pendentes.get(f.id);
      return p && Date.now() - p.t < 6000 ? p : f;
    }
    function fichaEm(m, w) {
      for (let i = m.fichas.length - 1; i >= 0; i--) {
        const f = m.fichas[i];
        if (!visivel(m, f)) continue;
        const p = posDe(f), l = lado(f);
        if (w.x >= p.x && w.y >= p.y && w.x < p.x + l && w.y < p.y + l) return f;
      }
      return null;
    }
    function infoDe(f) {
      if (!gm) return { nome: f.nome || 'Sem nome', pv: null, pvMax: null, caido: !!f.caido, naVez: !!f.naVez, dono: f.dono || '' };
      return MP.infoFicha(f, mesa());
    }
    const podeMover = (m, f) => gm || (m.livre && minha(f) && (!op.podeMover || op.podeMover(f)));

    /* ---------- desenho ---------- */
    function pedirDesenho() { if (!v.quadro && v.vivo) v.quadro = requestAnimationFrame(desenhar); }
    function desenhar() {
      v.quadro = 0;
      if (!v.vivo || !cv.isConnected) return;
      if (v.W < 2) medir();
      const g = ctx;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, cv.width, cv.height);
      const m = mapa();
      if (!m || !v.cam) return;
      const dpr = v.dpr, z = v.cam.z, k = z * dpr, cx = v.cam.x, cy = v.cam.y;
      const X = i => Math.round((i - cx) * k), Y = j => Math.round((j - cy) * k);
      const x0 = clamp(Math.floor(cx), 0, m.cols), y0 = clamp(Math.floor(cy), 0, m.lins);
      const x1 = clamp(Math.ceil(cx + v.W / z), 0, m.cols), y1 = clamp(Math.ceil(cy + v.H / z), 0, m.lins);
      const agora = performance.now();
      let anima = false;

      /* fundo e imagem */
      g.fillStyle = m.fundo.cor;
      g.fillRect(X(0), Y(0), X(m.cols) - X(0), Y(m.lins) - Y(0));
      const im = m.fundo.img ? imagem(m.fundo.img, pedirDesenho) : null;
      if (im) {
        g.save();
        g.beginPath(); g.rect(X(0), Y(0), X(m.cols) - X(0), Y(m.lins) - Y(0)); g.clip();
        const ar = m.fundo.iw ? m.fundo.ih / m.fundo.iw : im.naturalHeight / im.naturalWidth;
        g.imageSmoothingQuality = 'high';
        g.drawImage(im, (m.fundo.x - cx) * k, (m.fundo.y - cy) * k, m.fundo.w * k, m.fundo.w * ar * k);
        g.restore();
      }
      /* terreno */
      const px = Math.round(k), tex = px >= 10, bt = tex ? balde(px) : 0;
      const T = m.terreno, C = m.cols;
      const solido = (i, j) => { if (i < 0 || j < 0 || i >= C || j >= m.lins) return false; const t = MP.TER[T[j * C + i]]; return !!(t && t.solido); };
      for (let j = y0; j < y1; j++) {
        const sy = Y(j), hj = Y(j + 1) - sy, b0 = j * C;
        for (let i = x0; i < x1; i++) {
          const c = T[b0 + i];
          if (c === '.') continue;
          const sx = X(i), wi = X(i + 1) - sx;
          if (tex) g.drawImage(textura(c, bt, variante(i, j)), sx, sy, wi, hj);
          else { g.fillStyle = MP.TER[c] ? MP.TER[c].cor : '#888'; g.fillRect(sx, sy, wi, hj); }
        }
      }
      /* paredes: sombra no chão e contorno escuro */
      if (px >= 6) {
        g.fillStyle = 'rgba(0,0,0,.28)';
        for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
          if (solido(i, j)) continue;
          const sx = X(i), sy = Y(j), wi = X(i + 1) - sx, hj = Y(j + 1) - sy;
          if (solido(i, j - 1)) g.fillRect(sx, sy, wi, Math.max(2, hj * 0.16));
          if (solido(i - 1, j)) g.fillRect(sx, sy, Math.max(2, wi * 0.12), hj);
        }
        g.beginPath();
        for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
          if (!solido(i, j)) continue;
          const a = X(i), b = Y(j), c = X(i + 1), d = Y(j + 1);
          if (j > 0 && !solido(i, j - 1)) { g.moveTo(a, b); g.lineTo(c, b); }
          if (j < m.lins - 1 && !solido(i, j + 1)) { g.moveTo(a, d); g.lineTo(c, d); }
          if (i > 0 && !solido(i - 1, j)) { g.moveTo(a, b); g.lineTo(a, d); }
          if (i < C - 1 && !solido(i + 1, j)) { g.moveTo(c, b); g.lineTo(c, d); }
        }
        g.strokeStyle = 'rgba(12,10,9,.85)'; g.lineWidth = Math.max(1, dpr * 1.6); g.stroke();
      }
      /* grade */
      if (m.grade.on && k >= 7 && x1 > x0 && y1 > y0) {
        g.beginPath();
        for (let i = x0; i <= x1; i++) { const x = X(i) + 0.5; g.moveTo(x, Y(y0)); g.lineTo(x, Y(y1)); }
        for (let j = y0; j <= y1; j++) { const y = Y(j) + 0.5; g.moveTo(X(x0), y); g.lineTo(X(x1), y); }
        const fraca = k < 14 ? 0.6 : 1;
        g.strokeStyle = m.grade.tom === 'clara' ? 'rgba(255,255,255,' + (0.34 * fraca) + ')' : 'rgba(0,0,0,' + (0.3 * fraca) + ')';
        g.lineWidth = 1; g.stroke();
      }
      g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = Math.max(1, Math.round(dpr * 1.5));
      g.strokeRect(X(0), Y(0), X(m.cols) - X(0), Y(m.lins) - Y(0));

      /* objetos */
      const textos = [];
      g.setTransform(k, 0, 0, k, -cx * k, -cy * k);
      m.objetos.forEach(o => {
        if (!gm && o.gm) return;
        const l = o.t === 'texto' ? 1 : o.s;
        if (o.x + l < cx - 1 || o.y + l < cy - 1 || o.x > cx + v.W / z + 1 || o.y > cy + v.H / z + 1) { if (o.t !== 'texto') return; }
        if (o.t === 'texto') { textos.push(o); return; }
        if (o.gm) g.globalAlpha = 0.72;
        desenharObjeto(g, o);
        g.globalAlpha = 1;
        if (o.gm && gm) {
          g.save(); g.setLineDash([0.12, 0.08]); g.strokeStyle = '#b36bff'; g.lineWidth = 0.05;
          g.strokeRect(o.x + 0.04, o.y + 0.04, o.s - 0.08, o.s - 0.08); g.restore();
        }
      });
      g.setTransform(1, 0, 0, 1, 0, 0);
      textos.forEach(o => {
        const tam = [0.42, 0.7, 1.05][o.s - 1] || 0.42;
        const fs = Math.max(7, tam * k);
        g.font = '700 ' + fs + 'px ' + FONTE;
        g.textBaseline = 'middle'; g.textAlign = 'left';
        const tx = (o.x + 0.12 - cx) * k, ty = (o.y + 0.5 - cy) * k;
        g.lineJoin = 'round'; g.lineWidth = Math.max(2, fs * 0.18); g.strokeStyle = 'rgba(15,10,8,.82)';
        g.globalAlpha = o.gm ? 0.75 : 1;
        g.strokeText(o.txt, tx, ty);
        g.fillStyle = o.gm ? '#e6ccff' : '#fbf6ec';
        g.fillText(o.txt, tx, ty);
        g.globalAlpha = 1;
      });

      /* névoa */
      if (nevoaLigada(m)) {
        const bits = bitsDe(m);
        g.fillStyle = gm ? nevoaMestre(g) : '#0b0a0c';
        for (let j = y0; j < y1; j++) {
          const sy = Y(j), hj = Y(j + 1) - sy, b0 = j * C;
          let i = x0;
          while (i < x1) {
            if (bits[b0 + i]) { i++; continue; }
            let e = i;
            while (e < x1 && !bits[b0 + e]) e++;
            g.fillRect(X(i), sy, X(e) - X(i), hj);
            i = e;
          }
        }
      }

      /* fichas */
      const mostrarNomes = z >= 30;
      const rotulos = [];
      const arr = v.acao && v.acao.tipo === 'ficha' && v.acao.movido ? v.acao : null;
      m.fichas.forEach(f => {
        if (!visivel(m, f)) return;
        const info = infoDe(f), p = posDe(f);
        const sel = v.sel && v.sel.tipo === 'ficha' && v.sel.id === f.id;
        const hov = v.hover && v.hover.ficha === f.id;
        if (arr && arr.id === f.id) {
          desenharFicha(g, f, info, p.x, p.y, { alfa: 0.35 });
          desenharFicha(g, f, info, arr.tx, arr.ty, { sel: true });
          rotulos.push([f, info, arr.tx, arr.ty, 3]);
          return;
        }
        desenharFicha(g, f, info, p.x, p.y, { sel, alfa: f.oculto ? 0.5 : 1, oculto: f.oculto, minha: minha(f) });
        if (sel || hov || mostrarNomes) rotulos.push([f, info, p.x, p.y, sel || hov ? 3 : info.naVez ? 2 : minha(f) ? 1 : 0]);
      });
      rotulosSemSobrepor(g, rotulos);
      if (arr) {
        const l = lado(arr.f || {}), d = MP.distancia(arr.x0, arr.y0, arr.tx, arr.ty);
        const a = [(arr.x0 + l / 2 - cx) * k, (arr.y0 + l / 2 - cy) * k], b = [(arr.tx + l / 2 - cx) * k, (arr.ty + l / 2 - cy) * k];
        linhaMedida(g, a, b, medida(d));
      }

      /* régua */
      if (v.regua) {
        const r = v.regua;
        const a = [(r.x0 + 0.5 - cx) * k, (r.y0 + 0.5 - cy) * k], b = [(r.x1 + 0.5 - cx) * k, (r.y1 + 0.5 - cy) * k];
        g.fillStyle = 'rgba(39,70,144,.22)';
        g.fillRect(X(r.x0), Y(r.y0), X(r.x0 + 1) - X(r.x0), Y(r.y0 + 1) - Y(r.y0));
        g.fillRect(X(r.x1), Y(r.y1), X(r.x1 + 1) - X(r.x1), Y(r.y1 + 1) - Y(r.y1));
        linhaMedida(g, a, b, medida(MP.distancia(r.x0, r.y0, r.x1, r.y1)));
        if (!v.acao || v.acao.tipo !== 'regua') {
          if (Date.now() > v.reguaAte) v.regua = null; else anima = true;
        }
      }

      /* prévia da ferramenta */
      const ac = v.acao;
      if (ac && (ac.tipo === 'ret' || ac.tipo === 'nevoaRet')) {
        const a = Math.min(ac.x0, ac.x1), b = Math.min(ac.y0, ac.y1), c = Math.max(ac.x0, ac.x1) + 1, d = Math.max(ac.y0, ac.y1) + 1;
        g.fillStyle = 'rgba(39,70,144,.2)'; g.fillRect(X(a), Y(b), X(c) - X(a), Y(d) - Y(b));
        g.strokeStyle = '#8aa5ec'; g.lineWidth = Math.max(1, dpr * 2); g.setLineDash([6 * dpr, 4 * dpr]);
        g.strokeRect(X(a) + 0.5, Y(b) + 0.5, X(c) - X(a) - 1, Y(d) - Y(b) - 1); g.setLineDash([]);
        rotuloTela(g, X(c) + 6 * dpr, Y(d) + 6 * dpr, (c - a) + ' × ' + (d - b) + ' (' + MP.metros(c - a).replace(' m', '') + ' × ' + MP.metros(d - b) + ')');
      } else if (v.hover && !v.acao && v.hover.dentro && ['pincel', 'borracha', 'nevoa', 'objeto', 'balde', 'retangulo', 'sala'].includes(v.ferr) && (gm || v.ferr === 'ping')) {
        const t = v.ferr === 'objeto' ? (opc.objeto === 'texto' ? 1 : opc.tamObj || (MP.OBJ[opc.objeto] && MP.OBJ[opc.objeto].grande ? 2 : 1)) :
          (v.ferr === 'pincel' || v.ferr === 'borracha' || (v.ferr === 'nevoa' && opc.forma !== 'retangulo')) ? opc.pincel : 1;
        const kk = Math.max(1, Math.min(9, t));
        const hx = v.ferr === 'objeto' ? v.hover.cx : v.hover.cx - Math.floor((kk - 1) / 2), hy = v.ferr === 'objeto' ? v.hover.cy : v.hover.cy - Math.floor((kk - 1) / 2);
        g.strokeStyle = v.ferr === 'borracha' ? '#ee8091' : '#8aa5ec'; g.lineWidth = Math.max(1, dpr * 2);
        g.strokeRect(X(hx) + 0.5, Y(hy) + 0.5, X(hx + kk) - X(hx) - 1, Y(hy + kk) - Y(hy) - 1);
      }
      if (v.soltando) {
        g.strokeStyle = '#ffd166'; g.lineWidth = Math.max(1, dpr * 2.5);
        g.strokeRect(X(v.soltando.x) + 1, Y(v.soltando.y) + 1, X(v.soltando.x + 1) - X(v.soltando.x) - 2, Y(v.soltando.y + 1) - Y(v.soltando.y) - 2);
      }
      /* objeto escolhido */
      if (v.sel && v.sel.tipo === 'objeto') {
        const o = m.objetos.find(x => x.id === v.sel.id);
        if (o) {
          const l = o.t === 'texto' ? 1 : o.s;
          g.strokeStyle = '#8aa5ec'; g.lineWidth = Math.max(1, dpr * 2); g.setLineDash([5 * dpr, 4 * dpr]);
          g.strokeRect(X(o.x) + 1, Y(o.y) + 1, X(o.x + l) - X(o.x) - 2, Y(o.y + l) - Y(o.y) - 2); g.setLineDash([]);
        }
      }

      /* sinais (ping) */
      v.pings = v.pings.filter(p => agora - p.t < 2600);
      v.pings.forEach(p => {
        const a = (agora - p.t) / 2600, sx = (p.x - cx) * k, sy = (p.y - cy) * k;
        for (let i = 0; i < 2; i++) {
          const f = (a * 1.6 + i * 0.35) % 1;
          anel(g, sx, sy, (0.25 + f * 1.4) * Math.max(k, 18 * dpr), hexAlfa(p.cor, (1 - f) * (1 - a * 0.6)), Math.max(2, 3 * dpr));
        }
        circulo(g, sx, sy, Math.max(4 * dpr, k * 0.12), p.cor);
        if (p.nome) rotuloTela(g, sx + 10 * dpr, sy - 22 * dpr, p.nome);
      });
      if (v.pings.length) anima = true;
      if (anima) pedirDesenho();
    }
    function hexAlfa(hex, a) {
      const n = parseInt(String(hex).slice(1, 7), 16);
      if (!isFinite(n)) return 'rgba(255,209,102,' + a + ')';
      return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + clamp(a, 0, 1).toFixed(3) + ')';
    }
    function rotuloTela(g, x, y, txt) {
      const dpr = v.dpr, fs = 13 * dpr;
      g.font = '600 ' + fs + 'px ' + FONTE;
      g.textBaseline = 'middle'; g.textAlign = 'left';
      const w = g.measureText(txt).width + 12 * dpr, hh = fs + 8 * dpr;
      const bx = clamp(x, 2, Math.max(2, v.W * dpr - w - 2)), by = clamp(y, 2, Math.max(2, v.H * dpr - hh - 2));
      g.fillStyle = 'rgba(18,12,14,.86)'; retArred(g, bx, by, w, hh, 6 * dpr); g.fill();
      g.fillStyle = '#fbf6ec'; g.fillText(txt, bx + 6 * dpr, by + hh / 2 + 0.5);
    }
    function linhaMedida(g, a, b, txt) {
      const dpr = v.dpr;
      g.save();
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(15,10,12,.65)'; g.lineWidth = 6 * dpr;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      g.strokeStyle = '#ffd166'; g.lineWidth = 3 * dpr; g.setLineDash([10 * dpr, 6 * dpr]);
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      g.setLineDash([]);
      circulo(g, a[0], a[1], 5 * dpr, '#ffd166'); circulo(g, b[0], b[1], 5 * dpr, '#ffd166');
      g.restore();
      rotuloTela(g, b[0] + 12 * dpr, b[1] - 30 * dpr, txt);
    }
    /* A ficha redonda: cor, borda pelo tipo, iniciais; caída = cinza com X; na vez = anel dourado. */
    function desenharFicha(g, f, info, x, y, e) {
      const dpr = v.dpr, k = v.cam.z * dpr, l = lado(f);
      const sx = (x + l / 2 - v.cam.x) * k, sy = (y + l / 2 - v.cam.y) * k;
      const r = Math.max(3 * dpr, l / 2 * k * 0.86);
      const fantasma = e.alfa != null && e.alfa < 0.5;
      g.save();
      g.globalAlpha = e.alfa == null ? 1 : e.alfa;
      circulo(g, sx + r * 0.06, sy + r * 0.12, r, 'rgba(0,0,0,.35)');
      if (info.naVez && !fantasma) {
        g.save(); g.shadowColor = '#ffd166'; g.shadowBlur = 10 * dpr;
        anel(g, sx, sy, r + Math.max(3 * dpr, r * 0.16), '#ffd166', Math.max(2.5 * dpr, r * 0.14));
        g.restore();
      }
      circulo(g, sx, sy, r, MP.CORES[f.cor] || MP.CORES[0]);
      const gr = g.createRadialGradient(sx - r * 0.35, sy - r * 0.4, r * 0.1, sx, sy, r);
      gr.addColorStop(0, 'rgba(255,255,255,.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(sx, sy, r, 0, TAU); g.fill();
      anel(g, sx, sy, r, BORDA_TIPO[f.tipo] || BORDA_TIPO.pj, Math.max(1.5 * dpr, r * 0.13));
      if (r >= 7 * dpr) {
        const fs = Math.max(8 * dpr, r * 0.78);
        g.font = '700 ' + fs + 'px ' + FONTE;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = Math.max(2, fs * 0.12); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineJoin = 'round';
        const t = iniciais(info.nome);
        g.strokeText(t, sx, sy + fs * 0.04);
        g.fillStyle = '#ffffff'; g.fillText(t, sx, sy + fs * 0.04);
      }
      if (info.caido) {
        circulo(g, sx, sy, r, 'rgba(25,25,25,.55)');
        traco(g, sx - r * 0.55, sy - r * 0.55, sx + r * 0.55, sy + r * 0.55, '#e04848', Math.max(2 * dpr, r * 0.16));
        traco(g, sx + r * 0.55, sy - r * 0.55, sx - r * 0.55, sy + r * 0.55, '#e04848', Math.max(2 * dpr, r * 0.16));
      }
      if (e.oculto) { g.globalAlpha = 1; g.setLineDash([4 * dpr, 3 * dpr]); anel(g, sx, sy, r + 3 * dpr, '#b36bff', 2 * dpr); g.setLineDash([]); }
      if (e.minha) anel(g, sx, sy, r + 3 * dpr, 'rgba(138,165,236,.95)', 2 * dpr);
      if (e.sel) { g.globalAlpha = 1; g.setLineDash([5 * dpr, 4 * dpr]); anel(g, sx, sy, r + 5 * dpr, '#8aa5ec', 2.5 * dpr); g.setLineDash([]); }
      /* barra de PV (só para o mestre) */
      if (gm && info.pvMax > 0 && info.pv != null && !fantasma) {
        const w = Math.max(16 * dpr, r * 1.7), hh = Math.max(3 * dpr, r * 0.14), p = clamp(info.pv / info.pvMax, 0, 1);
        const bx = sx - w / 2, by = sy - r - hh - 4 * dpr;
        g.fillStyle = 'rgba(15,10,12,.75)'; g.fillRect(bx - dpr, by - dpr, w + 2 * dpr, hh + 2 * dpr);
        g.fillStyle = p > 0.5 ? '#3fae5a' : p > 0.25 ? '#e0a030' : '#d9443a'; g.fillRect(bx, by, w * p, hh);
      }
      g.restore();
    }
    /* Nomes embaixo das fichas sem um tampar o outro: a ficha escolhida (ou sob o mouse) sempre mostra
       o nome inteiro com os PV; as outras mostram o nome, ou só o primeiro nome, ou nada quando não cabe. */
    function caixaRotulo(g, f, x, y, txt) {
      const dpr = v.dpr, k = v.cam.z * dpr, l = lado(f);
      const sx = (x + l / 2 - v.cam.x) * k, sy = (y + l - v.cam.y) * k + 2 * dpr;
      const w = g.measureText(txt).width + 10 * dpr, hh = 12 * dpr + 6 * dpr;
      return { x: sx - w / 2, y: sy, w, h: hh, sx, txt };
    }
    function rotulosSemSobrepor(g, lista) {
      if (!lista.length) return;
      const dpr = v.dpr, fs = 12 * dpr, folga = 2 * dpr;
      g.font = '600 ' + fs + 'px ' + FONTE;
      const bate = (a, b) => a.x - folga < b.x + b.w && b.x - folga < a.x + a.w && a.y - folga < b.y + b.h && b.y - folga < a.y + a.h;
      const postos = [];
      lista.slice().sort((a, b) => b[4] - a[4]).forEach(([f, info, x, y, pr]) => {
        const pv = gm && info.pvMax > 0 && info.pv != null ? ' · ' + info.pv + '/' + info.pvMax : '';
        if (pr >= 3) { postos.push(caixaRotulo(g, f, x, y, info.nome + pv)); return; }
        const curto = String(info.nome).split(/\s+/)[0];
        for (const txt of curto && curto !== info.nome ? [info.nome, curto] : [info.nome]) {
          const c = caixaRotulo(g, f, x, y, txt);
          if (!postos.some(o => bate(o, c))) { postos.push(c); return; }
        }
      });
      g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let i = postos.length - 1; i >= 0; i--) {
        const c = postos[i];
        g.fillStyle = 'rgba(18,12,14,.8)'; retArred(g, c.x, c.y, c.w, c.h, 5 * dpr); g.fill();
        g.fillStyle = '#fbf6ec'; g.fillText(c.txt, c.sx, c.y + c.h / 2 + 0.5);
      }
    }

    /* ---------- ações ---------- */
    const celula = w => ({ x: Math.floor(w.x), y: Math.floor(w.y) });
    function objetoEm(m, w) { return MP.objetoEm(m, Math.floor(w.x), Math.floor(w.y), gm); }
    function selecionar(sel) {
      v.sel = sel;
      if (op.aoSelecionar) op.aoSelecionar(sel);
      pedirDesenho();
    }
    function pintarTerreno(m, c, letra, t) { return MP.trocarLetras(m, MP.pincel(m, c.x, c.y, t), letra); }
    function apagarEm(m, c) {
      const cel = MP.pincel(m, c.x, c.y, opc.pincel);
      let n = 0;
      if (opc.borracha !== 'terreno') {
        const antesN = m.objetos.length;
        m.objetos = m.objetos.filter(o => {
          const l = o.t === 'texto' ? 1 : o.s;
          return !cel.some(i => { const x = i % m.cols, y = Math.floor(i / m.cols); return x >= o.x && y >= o.y && x < o.x + l && y < o.y + l; });
        });
        n += antesN - m.objetos.length;
        if (v.sel && v.sel.tipo === 'objeto' && !m.objetos.some(o => o.id === v.sel.id)) selecionar(null);
      }
      if (opc.borracha !== 'objetos') n += MP.trocarLetras(m, cel, '.');
      return n;
    }
    function nevoaEm(m, lista) {
      const bits = bitsDe(m), val = opc.nevoa === 'esconder' ? 0 : 1;
      v.nev.k = '*';
      lista.forEach(i => { bits[i] = val; });
    }
    function fecharNevoa(m) {
      if (v.nev.k !== '*') return;
      m.nevoa.rev = MP.rle(v.nev.bits);
      v.nev.k = m.nevoa.rev + '|' + (m.cols * m.lins);
    }
    function ligarNevoa(m) {
      if (m.nevoa.on) return;
      m.nevoa.on = true;
      aviso('Névoa ligada: os jogadores só veem os quadrados revelados.');
    }

    function comecar(p, e) {
      const m = mapa();
      if (!m || !v.cam) return;
      const w = mundo(p.x, p.y), c = celula(w), dentro = MP.dentro(m, c.x, c.y);
      const pan = () => { v.acao = { tipo: 'pan', sx: p.x, sy: p.y, cx: v.cam.x, cy: v.cam.y }; el.classList.add('arrastando'); };
      const f = v.ferr;
      if (f === 'mover') {
        const fi = fichaEm(m, w);
        if (fi) {
          if (gm || minha(fi)) selecionar({ tipo: 'ficha', id: fi.id });
          if (podeMover(m, fi)) {
            const pp = posDe(fi);
            v.acao = { tipo: 'ficha', id: fi.id, f: fi, ox: w.x - pp.x, oy: w.y - pp.y, x0: pp.x, y0: pp.y, tx: pp.x, ty: pp.y, sx: p.x, sy: p.y, movido: false };
            return;
          }
          if (!gm && minha(fi) && !m.livre) aviso('O mestre não liberou mover as fichas agora.');
          pan();
          return;
        }
        const ob = editor ? objetoEm(m, w) : null;
        if (ob) {
          selecionar({ tipo: 'objeto', id: ob.id });
          v.acao = { tipo: 'objeto', id: ob.id, ox: c.x - ob.x, oy: c.y - ob.y, x0: ob.x, y0: ob.y, sx: p.x, sy: p.y, movido: false };
          return;
        }
        if (v.sel) selecionar(null);
        pan();
        return;
      }
      if (f === 'regua') {
        v.regua = { x0: clamp(c.x, 0, m.cols - 1), y0: clamp(c.y, 0, m.lins - 1), x1: clamp(c.x, 0, m.cols - 1), y1: clamp(c.y, 0, m.lins - 1) };
        v.acao = { tipo: 'regua' };
        return;
      }
      if (f === 'ping') {
        ping(w.x, w.y, op.corPing || '#ffd166', '');
        if (op.aoPing) op.aoPing(Math.round(w.x * 10) / 10, Math.round(w.y * 10) / 10);
        return;
      }
      if (!gm) { pan(); return; }
      if (!dentro && f !== 'retangulo' && f !== 'sala' && !(f === 'nevoa' && opc.forma === 'retangulo')) { pan(); return; }
      if (f === 'pincel' && editor) {
        antes();
        pintarTerreno(m, c, opc.letra, opc.pincel);
        v.acao = { tipo: 'pintar', ultimo: c };
      } else if ((f === 'retangulo' || f === 'sala') && editor) {
        const cc = { x: clamp(c.x, 0, m.cols - 1), y: clamp(c.y, 0, m.lins - 1) };
        v.acao = { tipo: 'ret', x0: cc.x, y0: cc.y, x1: cc.x, y1: cc.y, sala: f === 'sala' };
      } else if (f === 'balde' && editor) {
        antes();
        MP.trocarLetras(m, MP.area(m, c.x, c.y), opc.letra);
        depois('balde');
      } else if (f === 'objeto' && editor) {
        const t = opc.objeto;
        const por = txt => {
          const mm = mapa();
          if (!mm) return;
          antes();
          const s = t === 'texto' ? (opc.tamTexto || 1) : opc.tamObj || undefined;
          const o = MP.novoObjeto(mm, t, c.x, c.y, Object.assign(s ? { s } : {}, txt != null ? { txt } : {}));
          if (!o) { depois('objeto'); aviso('Este mapa já tem o máximo de ' + MP.LIM.objetos + ' objetos.'); return; }
          depois('objeto');
          selecionar({ tipo: 'objeto', id: o.id });
        };
        if (t === 'texto') { if (op.pedirTexto) op.pedirTexto(por); return; }
        por();
        const novo = v.sel && m.objetos.find(o => o.id === v.sel.id);
        if (novo) v.acao = { tipo: 'objeto', id: novo.id, ox: c.x - novo.x, oy: c.y - novo.y, x0: novo.x, y0: novo.y, sx: p.x, sy: p.y, movido: false, novo: true };
      } else if (f === 'borracha' && editor) {
        antes();
        apagarEm(m, c);
        v.acao = { tipo: 'apagar', ultimo: c };
      } else if (f === 'nevoa') {
        antes();
        ligarNevoa(m);
        if (opc.forma === 'retangulo') {
          const cc = { x: clamp(c.x, 0, m.cols - 1), y: clamp(c.y, 0, m.lins - 1) };
          v.acao = { tipo: 'nevoaRet', x0: cc.x, y0: cc.y, x1: cc.x, y1: cc.y };
        } else {
          nevoaEm(m, MP.pincel(m, c.x, c.y, opc.pincel));
          v.acao = { tipo: 'nevoa', ultimo: c };
        }
      } else pan();
      pedirDesenho();
    }
    function continuar(p) {
      const m = mapa(), ac = v.acao;
      if (!m || !ac) return;
      const w = mundo(p.x, p.y), c = celula(w);
      if (ac.tipo === 'pan') {
        v.cam.x = ac.cx - (p.x - ac.sx) / v.cam.z;
        v.cam.y = ac.cy - (p.y - ac.sy) / v.cam.z;
        limitar(); guardarCam();
      } else if (ac.tipo === 'ficha') {
        if (!ac.movido && Math.hypot(p.x - ac.sx, p.y - ac.sy) < 4) return;
        ac.movido = true;
        const f = m.fichas.find(x => x.id === ac.id);
        if (!f) { v.acao = null; return; }
        const l = lado(f), passo = l < 1 ? 0.5 : 1;
        ac.tx = clamp(Math.round((w.x - ac.ox) / passo) * passo, 0, Math.max(0, m.cols - Math.max(l, passo)));
        ac.ty = clamp(Math.round((w.y - ac.oy) / passo) * passo, 0, Math.max(0, m.lins - Math.max(l, passo)));
        mostrarDica(medida(MP.distancia(ac.x0, ac.y0, ac.tx, ac.ty)));
      } else if (ac.tipo === 'objeto') {
        if (!ac.movido && Math.hypot(p.x - ac.sx, p.y - ac.sy) < 4) return;
        const o = m.objetos.find(x => x.id === ac.id);
        if (!o) { v.acao = null; return; }
        const l = o.t === 'texto' ? 1 : o.s;
        const nx = clamp(c.x - ac.ox, 0, m.cols - l), ny = clamp(c.y - ac.oy, 0, m.lins - l);
        if (nx === o.x && ny === o.y) return;
        if (!ac.movido && !ac.novo) antes();
        ac.movido = true;
        o.x = nx; o.y = ny;
      } else if (ac.tipo === 'pintar') {
        linhaDeQuadrados(ac.ultimo, c).forEach(q => pintarTerreno(m, q, opc.letra, opc.pincel));
        ac.ultimo = c;
      } else if (ac.tipo === 'apagar') {
        linhaDeQuadrados(ac.ultimo, c).forEach(q => apagarEm(m, q));
        ac.ultimo = c;
      } else if (ac.tipo === 'nevoa') {
        linhaDeQuadrados(ac.ultimo, c).forEach(q => nevoaEm(m, MP.pincel(m, q.x, q.y, opc.pincel)));
        ac.ultimo = c;
      } else if (ac.tipo === 'ret' || ac.tipo === 'nevoaRet') {
        ac.x1 = clamp(c.x, 0, m.cols - 1); ac.y1 = clamp(c.y, 0, m.lins - 1);
      } else if (ac.tipo === 'regua' && v.regua) {
        v.regua.x1 = clamp(c.x, 0, m.cols - 1); v.regua.y1 = clamp(c.y, 0, m.lins - 1);
        mostrarDica(medida(MP.distancia(v.regua.x0, v.regua.y0, v.regua.x1, v.regua.y1)));
      }
      pedirDesenho();
    }
    function terminar(cancelou) {
      const m = mapa(), ac = v.acao;
      v.acao = null;
      el.classList.remove('arrastando');
      if (!m || !ac) { pedirDesenho(); return; }
      if (ac.tipo === 'ficha' && ac.movido && !cancelou) {
        const f = m.fichas.find(x => x.id === ac.id);
        if (f && (ac.tx !== ac.x0 || ac.ty !== ac.y0)) {
          if (gm) { antes(); MP.moverFicha(m, f.id, ac.tx, ac.ty); depois('ficha'); }
          else {
            const l = lado(f);
            const alvo = MP.ocupado(m, ac.tx, ac.ty, l, f.id) ? MP.lugarLivre(m, ac.tx, ac.ty, l, f.id) : { x: ac.tx, y: ac.ty };
            v.pendentes.set(f.id, { x: alvo.x, y: alvo.y, t: Date.now() });
            if (op.aoMoverFicha) op.aoMoverFicha(f.id, alvo.x, alvo.y);
          }
        }
      } else if (ac.tipo === 'objeto') {
        if (ac.movido && !ac.novo) depois('objeto');
        else if (ac.movido && ac.novo) { if (op.salvarSem) op.salvarSem(); else depois('objeto'); }
      } else if (ac.tipo === 'pintar' || ac.tipo === 'apagar') depois(ac.tipo);
      else if (ac.tipo === 'nevoa') { fecharNevoa(m); depois('nevoa'); }
      else if (ac.tipo === 'nevoaRet') {
        if (!cancelou) nevoaEm(m, MP.retangulo(m, ac.x0, ac.y0, ac.x1, ac.y1));
        fecharNevoa(m);
        depois('nevoa');
      } else if (ac.tipo === 'ret' && !cancelou) {
        antes();
        if (ac.sala) {
          const piso = opc.letra;
          if (piso !== '.' && !(MP.TER[piso] && MP.TER[piso].solido)) {
            const dentroSala = MP.retangulo(m, Math.min(ac.x0, ac.x1) + 1, Math.min(ac.y0, ac.y1) + 1, Math.max(ac.x0, ac.x1) - 1, Math.max(ac.y0, ac.y1) - 1);
            if (Math.abs(ac.x1 - ac.x0) >= 2 && Math.abs(ac.y1 - ac.y0) >= 2) MP.trocarLetras(m, dentroSala, piso);
          }
          MP.trocarLetras(m, MP.contorno(m, ac.x0, ac.y0, ac.x1, ac.y1), '#');
        } else MP.trocarLetras(m, MP.retangulo(m, ac.x0, ac.y0, ac.x1, ac.y1), opc.letra);
        depois(ac.sala ? 'sala' : 'retangulo');
      } else if (ac.tipo === 'regua') v.reguaAte = Date.now() + 1800;
      if (ac.tipo === 'ficha' || ac.tipo === 'regua') setTimeout(() => mostrarDica(''), 1800);
      pedirDesenho();
    }
    let tDica = 0;
    function mostrarDica(t) {
      clearTimeout(tDica);
      dica.textContent = t;
      dica.classList.toggle('on', !!t);
    }
    function ping(x, y, cor, nome) {
      v.pings.push({ x, y, t: performance.now(), cor: /^#[0-9a-f]{6}$/i.test(cor || '') ? cor : '#ffd166', nome: nome || '' });
      if (v.pings.length > 12) v.pings.shift();
      pedirDesenho();
    }

    /* ---------- ponteiro, roda, teclado e soltar ---------- */
    const ptrs = new Map();
    let pinca = null;
    const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    function iniciarPinca() {
      const [a, b] = [...ptrs.values()];
      pinca = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: v.cam.z, w: mundo((a.x + b.x) / 2, (a.y + b.y) / 2) };
    }
    function cancelar() {
      const ac = v.acao;
      if (!ac) return;
      if (['pintar', 'apagar', 'nevoa', 'nevoaRet'].includes(ac.tipo) || (ac.tipo === 'objeto' && ac.movido)) {
        const m = mapa();
        if (m && (ac.tipo === 'nevoa' || ac.tipo === 'nevoaRet')) fecharNevoa(m);
        terminar(true);
        if (op.desfazer) op.desfazer(true);      /* o primeiro dedo já pintou: volta */
        return;
      }
      v.acao = null;
      el.classList.remove('arrastando');
    }
    cv.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button > 2) return;
      if (!v.cam) medir();
      cv.focus({ preventScroll: true });
      const p = pos(e);
      ptrs.set(e.pointerId, p);
      try { cv.setPointerCapture(e.pointerId); } catch (x) { /* sem captura */ }
      if (ptrs.size === 2) { cancelar(); iniciarPinca(); pedirDesenho(); return; }
      if (ptrs.size > 2 || v.acao) return;
      if (e.button === 1 || e.button === 2 || v.espaco) {
        v.acao = { tipo: 'pan', sx: p.x, sy: p.y, cx: v.cam.x, cy: v.cam.y };
        el.classList.add('arrastando');
        e.preventDefault();
        return;
      }
      comecar(p, e);
    });
    cv.addEventListener('pointermove', e => {
      const p = pos(e);
      if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, p);
      if (pinca && ptrs.size >= 2) {
        const [a, b] = [...ptrs.values()];
        const z = clamp(pinca.z * (Math.hypot(a.x - b.x, a.y - b.y) / pinca.d), ZMIN, ZMAX);
        v.cam = { z, x: pinca.w.x - (a.x + b.x) / 2 / z, y: pinca.w.y - (a.y + b.y) / 2 / z };
        limitar(); guardarCam(); pedirDesenho();
        return;
      }
      const m = mapa();
      if (m && v.cam) {
        const w = mundo(p.x, p.y), c = celula(w), fi = v.ferr === 'mover' ? fichaEm(m, w) : null;
        const antes0 = v.hover;
        v.hover = { cx: c.x, cy: c.y, dentro: MP.dentro(m, c.x, c.y), ficha: fi ? fi.id : '' };
        cv.style.cursor = v.acao && v.acao.tipo === 'pan' ? 'grabbing' : v.ferr === 'mover' ? (fi && podeMover(m, fi) ? 'grab' : fi ? 'pointer' : 'default') : 'crosshair';
        if (op.aoPassar && v.hover.dentro) op.aoPassar(c.x, c.y);
        if (!v.acao && (!antes0 || antes0.cx !== c.x || antes0.cy !== c.y || antes0.ficha !== v.hover.ficha)) pedirDesenho();
      }
      if (v.acao) continuar(p);
    });
    const soltar = e => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      if (pinca) { if (ptrs.size < 2) pinca = null; return; }
      if (v.acao) terminar(e.type === 'pointercancel');
    };
    cv.addEventListener('pointerup', soltar);
    cv.addEventListener('pointercancel', soltar);
    cv.addEventListener('pointerleave', () => { if (!v.acao && v.hover) { v.hover = null; pedirDesenho(); } });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('wheel', e => {
      if (!v.cam) return;
      e.preventDefault();
      const p = pos(e);
      const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
      zoomEm(Math.exp(-clamp(dy, -300, 300) * 0.0018), p.x, p.y);
    }, { passive: false });
    cv.addEventListener('keydown', e => {
      const m = mapa();
      if (!m || !v.cam) return;
      if (e.code === 'Space') { v.espaco = true; e.preventDefault(); return; }
      if (e.key === '+' || e.key === '=') { zoomCentro(1.25); e.preventDefault(); return; }
      if (e.key === '-' || e.key === '_') { zoomCentro(0.8); e.preventDefault(); return; }
      if (e.key === '0') { enquadrar(); pedirDesenho(); e.preventDefault(); return; }
      if (e.key === 'Escape') { if (v.acao) cancelar(); else if (v.regua) v.regua = null; else selecionar(null); pedirDesenho(); return; }
      const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (dir) {
        e.preventDefault();
        const f = v.sel && v.sel.tipo === 'ficha' ? m.fichas.find(x => x.id === v.sel.id) : null;
        if (f && podeMover(m, f)) {
          const p = posDe(f), passo = lado(f) < 1 ? 0.5 : 1;
          const nx = clamp(p.x + dir[0] * passo, 0, m.cols - Math.max(lado(f), passo)), ny = clamp(p.y + dir[1] * passo, 0, m.lins - Math.max(lado(f), passo));
          if (gm) { antes(); MP.moverFicha(m, f.id, nx, ny); depois('ficha'); }
          else { v.pendentes.set(f.id, { x: nx, y: ny, t: Date.now() }); if (op.aoMoverFicha) op.aoMoverFicha(f.id, nx, ny); }
        } else { v.cam.x += dir[0] * 2; v.cam.y += dir[1] * 2; limitar(); guardarCam(); }
        pedirDesenho();
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && editor && v.sel) { e.preventDefault(); apagarSelecao(); }
    });
    cv.addEventListener('keyup', e => { if (e.code === 'Space') v.espaco = false; });
    cv.addEventListener('blur', () => { v.espaco = false; });
    function apagarSelecao() {
      const m = mapa();
      if (!m || !v.sel) return;
      antes();
      if (v.sel.tipo === 'ficha') m.fichas = m.fichas.filter(f => f.id !== v.sel.id);
      else m.objetos = m.objetos.filter(o => o.id !== v.sel.id);
      selecionar(null);
      depois('apagar');
    }
    /* soltar uma ficha da lista da campanha em cima do mapa */
    const TIPO_DND = 'application/x-forja-ficha';
    cv.addEventListener('dragover', e => {
      if (!op.aoSoltar || !e.dataTransfer || ![...e.dataTransfer.types].includes(TIPO_DND)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      const w = mundo(pos(e).x, pos(e).y), c = celula(w);
      if (!v.soltando || v.soltando.x !== c.x || v.soltando.y !== c.y) { v.soltando = c; pedirDesenho(); }
    });
    cv.addEventListener('dragleave', () => { v.soltando = null; pedirDesenho(); });
    cv.addEventListener('drop', e => {
      v.soltando = null;
      if (!op.aoSoltar || !e.dataTransfer) return;
      let dado = null;
      try { dado = JSON.parse(e.dataTransfer.getData(TIPO_DND) || 'null'); } catch (x) { dado = null; }
      if (!dado) return;
      e.preventDefault();
      const w = mundo(pos(e).x, pos(e).y);
      op.aoSoltar(dado, Math.floor(w.x), Math.floor(w.y));
      pedirDesenho();
    });

    /* barra própria (mesa ao vivo) */
    function pintarBarra() {
      if (!barra) return;
      const nome = id => (id === 'revelar' || id === 'esconder' ? v.ferr === 'nevoa' && opc.nevoa === id : v.ferr === id);
      const itens = op.barra.map(id => {
        const d = VISTA_FERR[id];
        if (!d) return null;
        return h('button.btn.sec.mapa-vbtn' + (nome(id) ? '.on' : ''), { type: 'button', 'aria-pressed': nome(id) ? 'true' : 'false', title: d.n, 'aria-label': d.n,
          onclick: () => { if (id === 'revelar' || id === 'esconder') { opc.nevoa = id; api.ferramenta('nevoa'); } else api.ferramenta(id); } },
        A.icone(d.ico), h('span', null, d.n));
      });
      if (v.ferr === 'nevoa') {
        itens.push(h('button.btn.sec.mapa-vbtn', { type: 'button', title: 'Forma da névoa', onclick: () => { opc.forma = opc.forma === 'retangulo' ? 'pincel' : 'retangulo'; pintarBarra(); } },
          A.icone(opc.forma === 'retangulo' ? 'retangulo' : 'pincel'), h('span', null, opc.forma === 'retangulo' ? 'Retângulo' : 'Pincel ' + opc.pincel + '×' + opc.pincel)));
        if (opc.forma !== 'retangulo') itens.push(h('button.btn.sec.mapa-vbtn', { type: 'button', title: 'Tamanho do pincel', onclick: () => { opc.pincel = opc.pincel >= 5 ? 1 : opc.pincel + 1; pintarBarra(); } }, h('span', null, 'Tamanho')));
      }
      barra.replaceChildren(...itens.filter(Boolean));
    }

    const api = {
      el, canvas: cv,
      desenhar: pedirDesenho,
      ferramenta(id) {
        if (id && id !== v.ferr) { if (v.acao) cancelar(); v.ferr = id; }
        el.dataset.ferr = v.ferr;
        pintarBarra();
        pedirDesenho();
        return v.ferr;
      },
      selecionar(sel) { selecionar(sel); },
      selecao: () => v.sel,
      apagarSelecao,
      centro: () => (v.cam ? mundo(v.W / 2, v.H / 2) : { x: 0, y: 0 }),
      /* ponto do mapa (em quadrados) -> pixels dentro do canvas (usado pelos testes) */
      tela: (x, y) => (v.cam ? { x: (x - v.cam.x) * v.cam.z, y: (y - v.cam.y) * v.cam.z, z: v.cam.z } : null),
      focar,
      enquadrar() { enquadrar(); pedirDesenho(); },
      ping,
      mostrarDica,
      /* o estado do mestre chegou: as posições pedidas que já valem saem da espera */
      chegou() {
        const m = mapa();
        if (m) v.pendentes.forEach((p, id) => { const f = m.fichas.find(x => x.id === id); if (!f || (f.x === p.x && f.y === p.y) || Date.now() - p.t > 6000) v.pendentes.delete(id); });
        pedirDesenho();
      },
      ocupado: () => !!v.acao,
      destruir() { v.vivo = false; if (ro) ro.disconnect(); window.removeEventListener('resize', aoRedimensionar); }
    };
    const aoRedimensionar = () => { if (medir()) pedirDesenho(); };
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(aoRedimensionar) : null;
    if (ro) ro.observe(el); else window.addEventListener('resize', aoRedimensionar);
    api.ferramenta(v.ferr);
    requestAnimationFrame(() => { medir(); pedirDesenho(); });
    return api;
  };

  /* ---------- fichas da campanha (lista para pôr no mapa) ---------- */
  function tamanhoDaFicha(fichaId) {
    const f = fichaId ? A.armazem.obter(fichaId) : null;
    if (!f) return 'medio';
    try { const t = String(D.derivar(f).tamanho || ''); return /pequen/i.test(t) && !/m[ée]dio/i.test(t) ? 'pequeno' : 'medio'; } catch (e) { return 'medio'; }
  }
  function daCampanha(mesa) {
    if (!mesa) return [];
    const nm = (x, pad) => String(x || '').trim() || pad;
    return [
      ['Personagens', mesa.jogadores.map(j => ({ ref: 'j:' + j.id, nome: nm(j.nome, 'Sem nome'), tipo: 'pj', tam: tamanhoDaFicha(j.fichaId), sub: nm(j.classe, nm(j.jogador, '')) }))],
      ['NPCs', mesa.npcs.map(n => ({ ref: 'n:' + n.id, nome: nm(n.nome, 'NPC sem nome'), tipo: 'npc', tam: 'medio', sub: nm(n.papel, '') }))],
      ['Combate', mesa.combate.lista.filter(e => !e.jogadorId).map(e => ({ ref: 'c:' + e.id, nome: nm(e.nome, 'Sem nome'), tipo: e.tipo === 'npc' ? 'npc' : e.tipo === 'pj' ? 'pj' : 'criatura', tam: 'medio', sub: e.pv + '/' + e.pvMax + ' PV' }))]
    ];
  }
  /* Põe uma ficha da campanha (ou avulsa) no mapa m perto de (x, y). Devolve a ficha nova, a que já estava ou null. */
  function porNoMapa(m, dado, x, y) {
    if (dado.ref) { const ja = m.fichas.find(f => f.ref === dado.ref); if (ja) return { ja }; }
    const f = MP.porFicha(m, { nome: dado.nome, tipo: dado.tipo, ref: dado.ref || '', tam: dado.tam || 'medio', oculto: !!dado.oculto }, x, y);
    return f ? { f } : null;
  }
  /* O painel "Fichas": lista da campanha com "Pôr no mapa" (e arrastar) e as fichas que já estão no mapa.
     ctx: { mapa(), mesa(), vista, mexer(fn, tipo) }   mexer: guarda o desfazer, roda fn(m) e salva. */
  function painelFichas(ctx) {
    const m = ctx.mapa(), mesa = ctx.mesa();
    const grupos = daCampanha(mesa);
    const noMapa = new Set(m.fichas.map(f => f.ref).filter(Boolean));
    const por = (dado, todos) => {
      const c = ctx.vista.centro();
      let r = null;
      ctx.mexer(mm => { r = porNoMapa(mm, dado, c.x, c.y); }, 'ficha');
      if (!r) { A.aviso('Este mapa já tem o máximo de ' + MP.LIM.fichas + ' fichas.'); return null; }
      if (r.ja) { if (!todos) { ctx.vista.selecionar({ tipo: 'ficha', id: r.ja.id }); ctx.vista.focar(r.ja.x + 0.5, r.ja.y + 0.5); A.aviso(dado.nome + ' já está no mapa.'); } return null; }
      if (!todos) { ctx.vista.selecionar({ tipo: 'ficha', id: r.f.id }); A.aviso(dado.nome + ' entrou no mapa. Arraste para o lugar certo.'); }
      return r.f;
    };
    const porVarios = lista => {
      const faltam = lista.filter(d => !noMapa.has(d.ref));
      if (!faltam.length) { A.aviso('Todos já estão no mapa.'); return; }
      const c = ctx.vista.centro();
      let n = 0;
      ctx.mexer(mm => { faltam.forEach(d => { const r = porNoMapa(mm, d, c.x, c.y); if (r && r.f) n++; }); }, 'ficha');
      A.aviso(n ? A.plural(n, 'ficha entrou', 'fichas entraram') + ' no mapa.' : 'O mapa já está cheio de fichas.');
    };
    const linha = d => {
      const ja = noMapa.has(d.ref);
      return h('li.mf-item' + (ja ? '.ja' : ''), {
        draggable: ja ? null : 'true',
        ondragstart: ja ? null : e => { e.dataTransfer.setData('application/x-forja-ficha', JSON.stringify(d)); e.dataTransfer.effectAllowed = 'copy'; }
      },
      h('span.tipo.tipo-' + d.tipo, { role: 'img', 'aria-label': NOME_TIPO[d.tipo], title: NOME_TIPO[d.tipo] }, A.icone(ICONE_TIPO[d.tipo])),
      h('span.mf-txt', null, h('strong', null, d.nome), d.sub ? h('span.muted', null, d.sub) : null),
      ja ? h('button.btn.fantasma.pequeno', { type: 'button', 'aria-label': 'Mostrar ' + d.nome + ' no mapa', onclick: () => {
        const f = ctx.mapa().fichas.find(x => x.ref === d.ref);
        if (f) { ctx.vista.selecionar({ tipo: 'ficha', id: f.id }); ctx.vista.focar(f.x + 0.5, f.y + 0.5); }
      } }, 'No mapa') :
        h('button.btn.sec.pequeno', { type: 'button', 'aria-label': 'Pôr ' + d.nome + ' no mapa', onclick: () => por(d) }, A.icone('mais'), 'Pôr'));
    };
    const avulsa = { nome: h('input.campo', { type: 'text', maxlength: MP.LIM.ficha, placeholder: 'Ex.: Lobo, Guarda, Cultista', 'aria-label': 'Nome da ficha avulsa' }),
      tipo: h('select.campo', { 'aria-label': 'Tipo da ficha avulsa' }, MP.TIPOS.map(t => h('option', { value: t, selected: t === 'criatura' }, NOME_TIPO[t]))),
      tam: h('select.campo', { 'aria-label': 'Tamanho da ficha avulsa' }, MP.TAMANHOS.map(t => h('option', { value: t.id, selected: t.id === 'medio' }, t.n))),
      qtd: h('input.campo.mini', { type: 'number', min: 1, max: 12, step: 1, value: 1, 'aria-label': 'Quantas' }) };
    const porAvulsa = () => {
      const nome = avulsa.nome.value.trim();
      if (!nome) { A.aviso('Dê um nome à ficha.'); avulsa.nome.focus(); return; }
      const q = clamp(Math.round(Number(avulsa.qtd.value) || 1), 1, 12);
      const c = ctx.vista.centro();
      let ultima = null, n = 0;
      ctx.mexer(mm => {
        for (let i = 1; i <= q; i++) {
          const r = porNoMapa(mm, { nome: q > 1 ? nome + ' ' + i : nome, tipo: avulsa.tipo.value, tam: avulsa.tam.value }, c.x, c.y);
          if (r && r.f) { ultima = r.f; n++; }
        }
      }, 'ficha');
      if (!n) { A.aviso('Este mapa já tem o máximo de ' + MP.LIM.fichas + ' fichas.'); return; }
      if (ultima) ctx.vista.selecionar({ tipo: 'ficha', id: ultima.id });
      A.aviso(n === 1 ? nome + ' entrou no mapa.' : n + ' × ' + nome + ' no mapa.');
      avulsa.nome.value = '';
    };
    avulsa.nome.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); porAvulsa(); } });
    const todosPj = (grupos[0] || [0, []])[1], todosComb = (grupos[2] || [0, []])[1];
    return h('div.mapa-fichas', null,
      !mesa ? h('p.dica', null, 'Este mapa não está ligado a uma campanha do Painel do Mestre. Dá para pôr fichas avulsas.') :
        h('div.linha-botoes.mf-grupo-btns', null,
          todosPj.length ? h('button.btn.sec.pequeno', { type: 'button', onclick: () => porVarios(todosPj) }, A.icone('grupo'), 'Pôr o grupo') : null,
          todosComb.length ? h('button.btn.sec.pequeno', { type: 'button', onclick: () => porVarios(todosComb) }, A.icone('espadas'), 'Pôr o combate') : null),
      grupos.map(([titulo, lista]) => lista.length ? h('div.mf-grupo', null, h('h4', null, titulo), h('ul.mf-lista', null, lista.map(linha))) : null),
      mesa && !grupos.some(g => g[1].length) ? h('p.dica', null, 'A campanha ainda não tem personagens, NPCs nem combate. Dá para pôr fichas avulsas aqui embaixo.') : null,
      h('div.mf-grupo', null, h('h4', null, 'Ficha avulsa'),
        h('div.mf-avulsa', null, avulsa.nome, h('div.linha-campos', null, avulsa.tipo, avulsa.tam, avulsa.qtd)),
        h('button.btn.sec.pequeno', { type: 'button', onclick: porAvulsa }, A.icone('mais'), 'Pôr no mapa')),
      mesa ? h('p.dica', null, 'Arraste da lista para o mapa, ou use "Pôr" (entra no meio da vista). Nome e PV dos personagens e do combate vêm da campanha.') : null);
  }
  A.mapaPainelFichas = painelFichas;
  A.mapaPorNoMapa = porNoMapa;

  /* O painel da escolha: ficha ou objeto selecionado. */
  function painelSelecao(ctx) {
    const m = ctx.mapa(), sel = ctx.vista.selecao();
    if (!sel) return null;
    if (sel.tipo === 'ficha') {
      const f = m.fichas.find(x => x.id === sel.id);
      if (!f) return null;
      const info = MP.infoFicha(f, ctx.mesa()), ligada = !!f.ref;
      const mudar = (fn) => ctx.mexer(mm => { const ff = mm.fichas.find(x => x.id === f.id); if (ff) fn(ff); }, 'ficha');
      return h('section.mapa-sel', { 'aria-label': 'Ficha escolhida' },
        h('div.mapa-sel-topo', null,
          h('span.tipo.tipo-' + f.tipo, { role: 'img', 'aria-label': NOME_TIPO[f.tipo] }, A.icone(ICONE_TIPO[f.tipo])),
          h('div', null, h('strong', null, info.nome), h('span.muted', null, NOME_TIPO[f.tipo] + (ligada ? ' · ligado à campanha' : ''))),
          h('button.btn.fantasma.icone-so', { type: 'button', 'aria-label': 'Fechar', title: 'Fechar', onclick: () => ctx.vista.selecionar(null) }, A.icone('x'))),
        info.pvMax > 0 && info.pv != null ? h('p.mapa-sel-pv', null, 'PV ' + info.pv + ' de ' + info.pvMax, info.caido ? A.chip('Caído', 'perigo') : null, info.naVez ? A.chip('Na vez', 'forte') : null) : null,
        f.ref ? h('p.dica', null, 'O nome e os PV vêm da campanha (mude no Painel do Mestre).') :
          h('label.campo-bloco', null, h('span.campo-rot', null, 'Nome'), h('input.campo', { type: 'text', value: f.nome, maxlength: MP.LIM.ficha, 'data-fk': 'ms|nome',
            onchange: e => mudar(ff => { ff.nome = e.target.value.trim() || ff.nome; }) })),
        h('div.linha-campos', null,
          h('label.campo-bloco', null, h('span.campo-rot', null, 'Tipo'), h('select.campo', { 'data-fk': 'ms|tipo', onchange: e => mudar(ff => { ff.tipo = e.target.value; }) },
            MP.TIPOS.map(t => h('option', { value: t, selected: t === f.tipo }, NOME_TIPO[t])))),
          h('label.campo-bloco', null, h('span.campo-rot', null, 'Tamanho'), h('select.campo', { 'data-fk': 'ms|tam', onchange: e => mudar(ff => {
            ff.tam = e.target.value;
            const l = Math.max(MP.lado(ff.tam), 0.5), passo = l < 1 ? 0.5 : 1;
            MP.moverFicha(ctx.mapa(), ff.id, Math.round(ff.x / passo) * passo, Math.round(ff.y / passo) * passo);
          }) }, MP.TAMANHOS.map(t => h('option', { value: t.id, selected: t.id === f.tam }, t.n))))),
        h('p.dica', null, 'Espaço: ' + (MP.TAM[f.tam] ? MP.TAM[f.tam].espaco : '1,5 m') + '.'),
        h('div.mapa-cores', { role: 'group', 'aria-label': 'Cor da ficha' }, MP.CORES.map((c, i) => h('button.mapa-cor' + (f.cor === i ? '.on' : ''), {
          type: 'button', style: { '--cor': c }, 'aria-label': 'Cor ' + (i + 1), 'aria-pressed': f.cor === i ? 'true' : 'false', onclick: () => mudar(ff => { ff.cor = i; }) }))),
        h('label.alternar', null, h('input', { type: 'checkbox', checked: f.oculto, 'data-fk': 'ms|oculto', onchange: e => mudar(ff => { ff.oculto = e.target.checked; }) }), 'Escondida dos jogadores'),
        h('div.linha-botoes', null,
          h('button.btn.sec.pequeno', { type: 'button', onclick: () => ctx.vista.focar(f.x + 0.5, f.y + 0.5) }, A.icone('alvo'), 'Centralizar'),
          h('button.btn.perigo.pequeno', { type: 'button', onclick: () => { ctx.mexer(mm => { mm.fichas = mm.fichas.filter(x => x.id !== f.id); }, 'apagar'); ctx.vista.selecionar(null); } }, A.icone('lixo'), 'Tirar do mapa')));
    }
    const o = m.objetos.find(x => x.id === sel.id);
    if (!o) return null;
    const def = MP.OBJ[o.t] || { n: 'Objeto' };
    const mudar = fn => ctx.mexer(mm => { const oo = mm.objetos.find(x => x.id === o.id); if (oo) fn(oo, mm); }, 'objeto');
    return h('section.mapa-sel', { 'aria-label': 'Objeto escolhido' },
      h('div.mapa-sel-topo', null, amostraObjeto(o.t), h('div', null, h('strong', null, def.n), h('span.muted', null, o.gm ? 'só o mestre vê' : 'todos veem')),
        h('button.btn.fantasma.icone-so', { type: 'button', 'aria-label': 'Fechar', title: 'Fechar', onclick: () => ctx.vista.selecionar(null) }, A.icone('x'))),
      o.t === 'texto' ? h('label.campo-bloco', null, h('span.campo-rot', null, 'Texto'), h('input.campo', { type: 'text', value: o.txt, maxlength: MP.LIM.texto, 'data-fk': 'ms|txt',
        onchange: e => mudar(oo => { oo.txt = e.target.value.trim() || oo.txt; }) })) : null,
      h('label.campo-bloco', null, h('span.campo-rot', null, o.t === 'texto' ? 'Tamanho da letra' : 'Tamanho'),
        h('select.campo', { 'data-fk': 'ms|s', onchange: e => mudar((oo, mm) => {
          oo.s = Number(e.target.value);
          const l = oo.t === 'texto' ? 1 : oo.s;
          oo.x = Math.min(oo.x, mm.cols - l); oo.y = Math.min(oo.y, mm.lins - l);
        }) }, (o.t === 'texto' ? [[1, 'Pequena'], [2, 'Média'], [3, 'Grande']] : [[1, '1 × 1 quadrado'], [2, '2 × 2 quadrados'], [3, '3 × 3 quadrados'], [4, '4 × 4 quadrados']])
          .map(([val, n]) => h('option', { value: val, selected: o.s === val }, n)))),
      h('label.alternar', null, h('input', { type: 'checkbox', checked: o.gm, 'data-fk': 'ms|gm', onchange: e => mudar(oo => { oo.gm = e.target.checked; }) }), 'Só o mestre vê'),
      h('div.linha-botoes', null,
        def.gira ? h('button.btn.sec.pequeno', { type: 'button', onclick: () => mudar(oo => { oo.r = (oo.r + 1) % 4; }) }, A.icone('girar'), 'Girar') : null,
        h('button.btn.perigo.pequeno', { type: 'button', onclick: () => { ctx.mexer(mm => { mm.objetos = mm.objetos.filter(x => x.id !== o.id); }, 'apagar'); ctx.vista.selecionar(null); } }, A.icone('lixo'), 'Apagar')));
  }

  A.mapaPainelSelecao = painelSelecao;

  /* ---------- o editor (#mapa-<id>) ---------- */
  const UIM = { ferr: 'mover', letra: 'g', pincel: 1, objeto: 'arvore', tamObj: 0, tamTexto: 1, nevoa: 'revelar', forma: 'pincel', borracha: 'objetos' };
  const HIST = new Map();
  let ED = null;
  const FERRAMENTAS = [
    { id: 'mover', n: 'Mover e escolher', ico: 'cursor', k: 'v' },
    { id: 'pincel', n: 'Pincel de terreno', ico: 'pincel', k: 'b' },
    { id: 'retangulo', n: 'Retângulo de terreno', ico: 'retangulo', k: 'r' },
    { id: 'sala', n: 'Sala com paredes', ico: 'sala', k: 's' },
    { id: 'balde', n: 'Balde (pinta a área toda)', ico: 'balde', k: 'g' },
    { id: 'objeto', n: 'Objetos e textos', ico: 'objeto', k: 'o' },
    { id: 'borracha', n: 'Borracha', ico: 'borracha', k: 'e' },
    { id: 'nevoa', n: 'Névoa', ico: 'nuvem', k: 'n' },
    { id: 'regua', n: 'Régua', ico: 'regua', k: 'm' }
  ];
  const DICAS = {
    mover: 'Arraste fichas e objetos para mudar de lugar; clique para ver e mudar os detalhes ao lado. Arraste o fundo (ou segure Espaço) para andar pelo mapa; roda do mouse ou dois dedos para o zoom.',
    pincel: 'Clique e arraste para pintar o terreno escolhido.',
    retangulo: 'Arraste para pintar um retângulo com o terreno escolhido.',
    sala: 'Arraste para fazer uma sala: paredes em volta e o piso escolhido dentro.',
    balde: 'Clique para pintar toda a área de mesmo terreno (sem passar pela diagonal).',
    objeto: 'Escolha um objeto e clique no mapa para pôr. Depois, use "Mover e escolher" para girar, mudar o tamanho ou esconder dos jogadores.',
    borracha: 'Clique e arraste para apagar.',
    nevoa: 'A névoa esconde dos jogadores o que eles ainda não descobriram. Revele aos poucos, durante o jogo, ou deixe pronto antes. Você continua vendo tudo (escurecido).',
    regua: 'Arraste para medir. Cada quadrado vale 1,5 m, e na diagonal também conta 1 quadrado (regra de 2024).'
  };
  const semImg = m => Object.assign({}, m, { atualizado: '', fundo: Object.assign({}, m.fundo, { img: m.fundo.img ? m.fundo.img.length + ':' + m.fundo.img.slice(-48) : '' }) });
  const clonar = m => { const c = JSON.parse(JSON.stringify(Object.assign({}, m, { fundo: Object.assign({}, m.fundo, { img: '' }) }))); c.fundo.img = m.fundo.img; return c; };
  const igual = (a, b) => JSON.stringify(semImg(a)) === JSON.stringify(semImg(b));
  const tamTexto = m => m.cols + ' × ' + m.lins + ' quadrados (' + MP.metros(m.cols).replace(' m', '') + ' × ' + MP.metros(m.lins) + ')';

  A.telaMapa = function (raiz, id) {
    const m = A.mapas.obter(id);
    if (!m) {
      if (ED) { ED.fechar(); ED = null; }
      const carregando = A.mapas.estado() === 'conectando';
      A.trocar(raiz, h('section.vazio-tela', null, h('h1', null, carregando ? 'Carregando o mapa…' : 'Mapa não encontrado'),
        carregando ? null : h('p', null, 'Ele pode ter sido apagado.'), h('a.btn.prim', { href: '#mesas' }, 'Ir para o Painel do Mestre')));
      return;
    }
    if (ED && ED.id === id && ED.el.isConnected && ED.el.parentNode === raiz) { ED.atualizar(); return; }
    if (ED) ED.fechar();
    ED = montarEditor(raiz, id);
  };
  A.mapaEditor = () => (ED && ED.el.isConnected ? ED : null);
  /* Teclas do editor (só com o editor na tela e sem campo de texto em foco). */
  document.addEventListener('keydown', e => {
    if (!ED || !ED.el.isConnected || !naoDigitando() || e.altKey) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); if (e.shiftKey) ED.refazer(); else ED.desfazer(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); ED.refazer(); return; }
    if (e.ctrlKey || e.metaKey) return;
    const f = FERRAMENTAS.find(x => x.k === k);
    if (f) { e.preventDefault(); ED.usar(f.id); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && ED.vista.selecao()) { e.preventDefault(); ED.vista.apagarSelecao(); }
  });

  function montarEditor(raiz, id) {
    const pega = () => A.mapas.obter(id);
    const mesaDe = () => { const m = pega(); return m && m.mesaId ? A.mesas.obter(m.mesaId) : null; };
    const hist = HIST.get(id) || { antes: [], depois: [] };
    HIST.set(id, hist);
    if (HIST.size > 12) HIST.delete(HIST.keys().next().value);
    const salvar = () => { const m = pega(); if (m) A.mapas.salvar(m, true); };
    let ed = null;
    const antes = () => { const m = pega(); if (!m) return; hist.antes.push(clonar(m)); if (hist.antes.length > 60) hist.antes.shift(); hist.depois = []; };
    const depois = () => {
      const m = pega();
      if (!m) return;
      const topo = hist.antes[hist.antes.length - 1];
      if (topo && igual(topo, m)) hist.antes.pop(); else salvar();
      pintarTopo(); pintarLado(); sincOpcoes(); vista.desenhar();
    };
    /* a caixa "Névoa ligada" acompanha o mapa (a ferramenta liga a névoa sozinha; desfazer pode desligar) */
    const sincOpcoes = () => { const m = pega(), cx = opcoes.querySelector('input[data-nevoa-on]'); if (m && cx) cx.checked = !!m.nevoa.on; };
    const mexer = (fn, tipo) => { const m = pega(); if (!m) return; antes(); fn(m); depois(tipo); };
    function restaurar(s) {
      const m = pega();
      if (!m) return;
      Object.keys(s).forEach(k => { if (!['id', 'criado', 'atualizado', 'mesaId'].includes(k)) m[k] = s[k]; });
      if (vista.selecao()) {
        const sel = vista.selecao();
        if (!(sel.tipo === 'ficha' ? m.fichas : m.objetos).some(x => x.id === sel.id)) vista.selecionar(null);
      }
      salvar(); pintarTopo(); pintarLado(); sincOpcoes(); vista.desenhar();
      nome.value = m.nome;
    }
    function desfazer(calado) {
      const m = pega();
      if (!m || !hist.antes.length) { if (!calado) A.aviso('Nada para desfazer.'); return; }
      const s = hist.antes.pop();
      if (!calado) hist.depois.push(clonar(m));
      restaurar(s);
    }
    function refazer() {
      const m = pega();
      if (!m || !hist.depois.length) { A.aviso('Nada para refazer.'); return; }
      hist.antes.push(clonar(m));
      restaurar(hist.depois.pop());
    }
    const status = h('p.mapa-status', { 'aria-live': 'off' });
    const vista = A.mapaVista({
      modo: 'editor', mapa: pega, mesa: mesaDe, opc: UIM, ferramenta: UIM.ferr, chaveCam: 'ed:' + id,
      antes, depois, desfazer: () => desfazer(true),
      aoSelecionar: () => { pintarLado(); },
      aoSoltar: (dado, x, y) => {
        const m = pega();
        if (!m) return;
        let r = null;
        mexer(mm => { r = porNoMapa(mm, dado, x, y); }, 'ficha');
        if (!r) A.aviso('Este mapa já tem o máximo de ' + MP.LIM.fichas + ' fichas.');
        else if (r.ja) { vista.selecionar({ tipo: 'ficha', id: r.ja.id }); A.aviso(dado.nome + ' já está no mapa.'); }
        else vista.selecionar({ tipo: 'ficha', id: r.f.id });
      },
      pedirTexto: por => {
        const campo = h('input.campo', { type: 'text', maxlength: MP.LIM.texto, placeholder: 'Ex.: Taverna do Javali, Sala do trono, 1' });
        let dlg = null;
        const ok = () => { const t = campo.value.trim(); if (!t) { A.aviso('Escreva o texto.'); campo.focus(); return false; } por(t); return undefined; };
        dlg = A.dialogo({ titulo: 'Texto no mapa', corpo: [h('label.campo-bloco', null, h('span.campo-rot', null, 'Texto'), campo)],
          acoes: [{ txt: 'Cancelar' }, { txt: 'Pôr no mapa', cls: 'prim', fn: ok }] });
        campo.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (ok() !== false) dlg.fechar(); } });
        setTimeout(() => campo.focus(), 30);
      },
      aoPassar: (x, y) => {
        const m = pega();
        if (!m) return;
        const t = MP.TER[MP.terrenoEm(m, x, y)], ob = MP.objetoEm(m, x, y, true);
        status.textContent = 'Coluna ' + (x + 1) + ', linha ' + (y + 1) + ' · ' + (t ? t.n : 'sem terreno') + (ob ? ' · ' + (ob.t === 'texto' ? '"' + ob.txt + '"' : MP.OBJ[ob.t].n) : '');
      }
    });
    const ctxLado = { mapa: pega, mesa: mesaDe, vista, mexer };

    /* topo */
    const m0 = pega();
    const nome = h('input.campo.mapa-nome', { type: 'text', value: m0.nome, maxlength: MP.LIM.nome, 'aria-label': 'Nome do mapa', 'data-fk': 'mapa-nome',
      oninput: e => { const m = pega(); if (m) { m.nome = e.target.value; A.mapas.salvar(m, true); } } });
    const tam = h('span.mapa-tam');
    const btnDesfazer = h('button.btn.sec.icone-so', { type: 'button', 'aria-label': 'Desfazer (Ctrl+Z)', title: 'Desfazer (Ctrl+Z)', onclick: () => desfazer() }, A.icone('desfazer'));
    const btnRefazer = h('button.btn.sec.icone-so', { type: 'button', 'aria-label': 'Refazer (Ctrl+Y)', title: 'Refazer (Ctrl+Y)', onclick: refazer }, A.icone('refazer'));
    const vivoBtn = h('span.mapa-vivo-btn');
    function pintarTopo() {
      const m = pega();
      if (!m) return;
      tam.textContent = tamTexto(m) + ' · ' + A.plural(m.fichas.length, 'ficha', 'fichas');
      btnDesfazer.disabled = !hist.antes.length;
      btnRefazer.disabled = !hist.depois.length;
      const ao = A.vivo && A.vivo.mapaDoMestre ? A.vivo.mapaDoMestre(m.mesaId) : null;
      vivoBtn.replaceChildren(!ao ? '' : ao.mapaId === m.id ? h('a.btn.sec', { href: '#ao-vivo' }, A.icone('aovivo'), 'Na mesa ao vivo') :
        h('button.btn.sec', { type: 'button', onclick: () => { if (A.vivo.mostrarMapa(m.id)) pintarTopo(); } }, A.icone('aovivo'), 'Mostrar na mesa ao vivo'));
    }
    const voltar = () => { const m = pega(); if (m && m.mesaId) A.ui.mesa = { id: m.mesaId, aba: 'mapas', qtd: {} }; };

    /* ferramentas */
    const botoes = FERRAMENTAS.map(f => h('button.btn.mapa-fbtn', { type: 'button', 'data-ferr': f.id, 'aria-label': f.n + ' (' + f.k.toUpperCase() + ')', title: f.n + ' (' + f.k.toUpperCase() + ')',
      onclick: () => usar(f.id) }, A.icone(f.ico), h('span', null, f.n.split(' (')[0].replace('Mover e escolher', 'Mover').replace(' de terreno', '').replace('Objetos e textos', 'Objetos').replace('Sala com paredes', 'Sala'))));
    const opcoes = h('div.mapa-opcoes');
    function usar(f) {
      UIM.ferr = f;
      vista.ferramenta(f);
      botoes.forEach(b => { const on = b.dataset.ferr === f; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      pintarOpcoes();
    }
    const grupoBtns = (rot, lista, atual, fn) => h('div.mapa-seg', { role: 'group', 'aria-label': rot }, h('span.mapa-seg-rot', null, rot),
      lista.map(([v, n]) => h('button.btn.sec.pequeno' + (atual === v ? '.on' : ''), { type: 'button', 'aria-pressed': atual === v ? 'true' : 'false', onclick: () => { fn(v); pintarOpcoes(); vista.desenhar(); } }, n)));
    const paleta = () => h('div.mapa-paleta', { role: 'group', 'aria-label': 'Terreno' },
      [{ c: '.', n: 'Sem terreno' }].concat(MP.TERRENOS).map(t => h('button.mapa-tbtn' + (UIM.letra === t.c ? '.on' : ''), {
        type: 'button', title: t.n, 'aria-label': t.n, 'aria-pressed': UIM.letra === t.c ? 'true' : 'false', onclick: () => { UIM.letra = t.c; pintarOpcoes(); } },
      amostraTerreno(t.c), h('span', null, t.n))));
    const tamPincel = () => grupoBtns('Pincel', [[1, '1×1'], [2, '2×2'], [3, '3×3'], [5, '5×5']], UIM.pincel, v => { UIM.pincel = v; });
    function pintarOpcoes() {
      const f = UIM.ferr, m = pega();
      let corpo = [];
      if (f === 'pincel') corpo = [tamPincel(), paleta()];
      else if (f === 'retangulo' || f === 'balde') corpo = [paleta()];
      else if (f === 'sala') corpo = [h('p.mapa-seg-rot', null, 'Piso da sala:'), paleta()];
      else if (f === 'objeto') {
        corpo = [
          UIM.objeto === 'texto' ? grupoBtns('Letra', [[1, 'Pequena'], [2, 'Média'], [3, 'Grande']], UIM.tamTexto, v => { UIM.tamTexto = v; }) :
            grupoBtns('Tamanho', [[0, 'Normal'], [1, '1×1'], [2, '2×2'], [3, '3×3'], [4, '4×4']], UIM.tamObj, v => { UIM.tamObj = v; }),
          h('div.mapa-paleta.objetos', { role: 'group', 'aria-label': 'Objeto' }, MP.OBJETOS.map(o => h('button.mapa-tbtn' + (UIM.objeto === o.id ? '.on' : ''), {
            type: 'button', title: o.n + (o.gm ? ' (só o mestre vê)' : ''), 'aria-label': o.n, 'aria-pressed': UIM.objeto === o.id ? 'true' : 'false',
            onclick: () => { UIM.objeto = o.id; pintarOpcoes(); } }, amostraObjeto(o.id), h('span', null, o.n))))];
      } else if (f === 'borracha') {
        corpo = [tamPincel(), grupoBtns('Apaga', [['objetos', 'Objetos'], ['terreno', 'Terreno'], ['tudo', 'Os dois']], UIM.borracha, v => { UIM.borracha = v; })];
      } else if (f === 'nevoa') {
        corpo = [
          h('label.alternar', null, h('input', { type: 'checkbox', 'data-nevoa-on': '', checked: m && m.nevoa.on, onchange: e => { mexer(mm => { mm.nevoa.on = e.target.checked; }, 'nevoa'); } }), 'Névoa ligada'),
          grupoBtns('Ação', [['revelar', 'Revelar'], ['esconder', 'Esconder']], UIM.nevoa, v => { UIM.nevoa = v; }),
          grupoBtns('Forma', [['pincel', 'Pincel'], ['retangulo', 'Retângulo']], UIM.forma, v => { UIM.forma = v; }),
          UIM.forma === 'pincel' ? tamPincel() : null,
          h('div.linha-botoes', null,
            h('button.btn.sec.pequeno', { type: 'button', onclick: () => mexer(mm => { mm.nevoa.on = true; mm.nevoa.rev = MP.rle(new Uint8Array(mm.cols * mm.lins).fill(1)); }, 'nevoa') }, A.icone('olho'), 'Revelar tudo'),
            h('button.btn.sec.pequeno', { type: 'button', onclick: () => mexer(mm => { mm.nevoa.on = true; mm.nevoa.rev = ''; }, 'nevoa') }, A.icone('oculto'), 'Esconder tudo'))];
      }
      A.trocar(opcoes, corpo.length ? corpo : null, h('p.mapa-ajuda', null, A.icone('info'), DICAS[f] || ''));
    }

    /* lado: a escolha e as fichas */
    const lado = h('aside.mapa-lado', { 'aria-label': 'Fichas e detalhes' });
    function pintarLado() {
      if (!pega()) return;
      const sel = painelSelecao(ctxLado);
      A.trocar(lado, sel, h('section.mapa-lado-fichas', null, h('h2', null, A.icone('grupo'), 'Fichas'), painelFichas(ctxLado)));
      pintarTopo();
    }

    const el = h('article.mapa-editor', null,
      h('header.mapa-topo', null,
        h('a.btn.sec', { href: '#mesa-' + m0.mesaId, onclick: voltar }, A.icone('voltar'), h('span.so-largo', null, 'Campanha')),
        h('div.mapa-titulo', null, nome, tam),
        h('div.mapa-topo-acoes', null, btnDesfazer, btnRefazer, vivoBtn,
          h('button.btn.sec', { type: 'button', onclick: () => configurar(pega(), mexer, vista) }, A.icone('ajustes'), h('span.so-largo', null, 'Configurar')),
          h('button.btn.sec.icone-so', { type: 'button', 'aria-label': A.podeBaixar() ? 'Exportar o mapa' : 'Copiar o JSON do mapa', title: A.podeBaixar() ? 'Exportar' : 'Copiar JSON',
            onclick: () => { const m = pega(); if (m) A.baixar('mapa-' + (D.slug(m.nome) || 'sem-nome') + '.json', MP.exportar(m)); } }, A.icone(A.podeBaixar() ? 'baixar' : 'copiar')))),
      A.mapas.grande && A.mapas.grande(id) ? h('p.alerta', null, A.icone('alerta'), 'Este mapa passou do tamanho que cabe na sua conta e está salvo só neste navegador. Use uma imagem de fundo menor para voltar a sincronizar.') : null,
      h('div.mapa-corpo', null,
        h('div.mapa-ferramentas', { role: 'toolbar', 'aria-label': 'Ferramentas do mapa' }, botoes),
        h('div.mapa-centro', null, opcoes, vista.el, status),
        lado));
    document.getElementById('app').classList.add('tela-larga');
    A.trocar(raiz, el);
    usar(UIM.ferr);
    pintarLado();
    ed = {
      id, el, vista, usar, desfazer: () => desfazer(), refazer,
      atualizar() {
        const m = pega();
        if (!m) return;
        if (document.activeElement !== nome) nome.value = m.nome;
        if (!vista.ocupado()) { pintarLado(); vista.desenhar(); } else pintarTopo();
      },
      fechar() { vista.destruir(); }
    };
    return ed;
  }

  /* Configurar o mapa: tamanho, fundo (cor e imagem), grade, névoa e se os jogadores movem as fichas. */
  function configurar(m, mexer, vista) {
    if (!m) return;
    const f = { img: m.fundo.img, iw: m.fundo.iw, ih: m.fundo.ih };
    const num = (v, min, max, passo) => h('input.campo', { type: 'number', inputmode: 'decimal', min, max, step: passo || 1, value: v });
    const c = {
      nome: h('input.campo', { type: 'text', value: m.nome, maxlength: MP.LIM.nome }),
      cols: num(m.cols, MP.LIM.min, MP.LIM.cols), lins: num(m.lins, MP.LIM.min, MP.LIM.lins),
      cor: h('input.campo.mapa-corcampo', { type: 'color', value: m.fundo.cor }),
      w: num(m.fundo.w, 1, 400, 0.05), x: num(m.fundo.x, -MP.LIM.cols, MP.LIM.cols, 0.05), y: num(m.fundo.y, -MP.LIM.lins, MP.LIM.lins, 0.05),
      grade: h('input', { type: 'checkbox', checked: m.grade.on }),
      tom: h('select.campo', null, h('option', { value: 'escura', selected: m.grade.tom === 'escura' }, 'Linhas escuras'), h('option', { value: 'clara', selected: m.grade.tom === 'clara' }, 'Linhas claras')),
      livre: h('input', { type: 'checkbox', checked: m.livre }),
      nevoa: h('input', { type: 'checkbox', checked: m.nevoa.on })
    };
    const medidas = h('p.dica');
    const contas = () => {
      const a = clamp(Math.round(Number(c.cols.value) || m.cols), MP.LIM.min, MP.LIM.cols), b = clamp(Math.round(Number(c.lins.value) || m.lins), MP.LIM.min, MP.LIM.lins);
      medidas.textContent = 'Cada quadrado vale 1,5 m: o mapa terá ' + MP.metros(a) + ' × ' + MP.metros(b) + '. Até ' + MP.LIM.cols + ' × ' + MP.LIM.lins + ' quadrados. Diminuir apaga o que ficar de fora.';
    };
    [c.cols, c.lins].forEach(x => x.addEventListener('input', contas));
    contas();
    const imgInfo = h('p.dica');
    const imgPrevia = h('div.mapa-img-previa');
    const imgCampos = h('div.mapa-img-campos');
    const pintarImg = () => {
      imgInfo.textContent = f.img ? 'Imagem de ' + f.iw + ' × ' + f.ih + ' px (' + Math.round(f.img.length / 1024) + ' KB).' : 'Sem imagem. Dá para usar o desenho de um mapa pronto e marcar só as paredes e a névoa por cima.';
      imgPrevia.replaceChildren(f.img ? h('img', { src: f.img, alt: 'Prévia da imagem de fundo' }) : '');
      imgCampos.hidden = !f.img;
    };
    const arquivo = h('input.escondido', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', onchange: ev => {
      const a = ev.target.files && ev.target.files[0];
      ev.target.value = '';
      if (!a) return;
      imgInfo.textContent = 'Preparando a imagem…';
      A.mapaImagem(a).then(r => {
        f.img = r.url; f.iw = r.w; f.ih = r.h;
        c.x.value = 0; c.y.value = 0; c.w.value = Number(c.cols.value) || m.cols;
        pintarImg();
      }, e => { A.aviso(erroImagem(e), 'erro'); pintarImg(); });
    } });
    pintarImg();
    const rot = (r, campo) => h('label.campo-bloco', null, h('span.campo-rot', null, r), campo);
    const salvar = () => {
      const cols = Number(c.cols.value), lins = Number(c.lins.value);
      const perde = (cols < m.cols || lins < m.lins);
      const aplicar = () => {
        mexer(mm => {
          mm.nome = c.nome.value.trim() || mm.nome;
          MP.redimensionar(mm, cols, lins);
          mm.fundo.cor = /^#[0-9a-f]{6}$/i.test(c.cor.value) ? c.cor.value.toLowerCase() : mm.fundo.cor;
          mm.fundo.img = f.img || ''; mm.fundo.iw = f.img ? f.iw : 0; mm.fundo.ih = f.img ? f.ih : 0;
          const n = MP.normalizar({ cols: mm.cols, lins: mm.lins, fundo: { img: mm.fundo.img, iw: mm.fundo.iw, ih: mm.fundo.ih, x: c.x.value, y: c.y.value, w: c.w.value } });
          mm.fundo.x = n.fundo.x; mm.fundo.y = n.fundo.y; mm.fundo.w = n.fundo.w;
          mm.grade.on = c.grade.checked; mm.grade.tom = c.tom.value === 'clara' ? 'clara' : 'escura';
          mm.livre = c.livre.checked;
          mm.nevoa.on = c.nevoa.checked;
        }, 'config');
        vista.enquadrar();
        if (ED) ED.atualizar();
        A.aviso('Mapa atualizado.');
      };
      if (perde) {
        A.confirmar('Diminuir o mapa?', 'O que estiver fora do novo tamanho (terreno, objetos e névoa) será apagado; as fichas vão para a borda. Dá para desfazer com Ctrl+Z.', 'Diminuir', aplicar, true);
        return undefined;
      }
      aplicar();
      return undefined;
    };
    A.dialogo({ titulo: 'Configurar o mapa', largo: true, corpo: [
      rot('Nome', c.nome),
      h('div.linha-campos', null, rot('Colunas (largura)', c.cols), rot('Linhas (altura)', c.lins)), medidas,
      h('h3', null, 'Fundo'),
      h('div.linha-campos', null, rot('Cor do fundo', c.cor),
        h('div.campo-bloco', null, h('span.campo-rot', null, 'Imagem de fundo'),
          h('div.linha-botoes', null, h('label.btn.sec.arquivo', null, arquivo, A.icone('imagem'), 'Escolher imagem'),
            h('button.btn.fantasma', { type: 'button', onclick: () => { f.img = ''; f.iw = 0; f.ih = 0; pintarImg(); } }, A.icone('x'), 'Tirar')))),
      imgInfo, imgPrevia,
      h('div', null, imgCampos),
      h('h3', null, 'Grade e jogo'),
      h('div.linha-campos', null, h('label.alternar', null, c.grade, 'Mostrar a grade'), rot('Cor das linhas', c.tom)),
      h('label.alternar', null, c.nevoa, 'Usar névoa (os jogadores só veem o que você revelar)'),
      h('label.alternar', null, c.livre, 'Na mesa ao vivo, os jogadores podem mover o próprio personagem')],
    acoes: [{ txt: 'Cancelar' }, { txt: 'Salvar', cls: 'prim', fn: salvar }] });
    imgCampos.append(
      h('div.linha-campos', null, rot('Largura da imagem (em quadrados)', c.w), rot('Começa na coluna', c.x), rot('Começa na linha', c.y)),
      h('div.linha-botoes', null,
        h('button.btn.sec.pequeno', { type: 'button', onclick: () => { c.x.value = 0; c.y.value = 0; c.w.value = Number(c.cols.value) || m.cols; } }, 'Encaixar na largura do mapa'),
        h('button.btn.sec.pequeno', { type: 'button', onclick: () => {
          if (!f.img || !f.iw) return;
          const w = Number(c.w.value) || Number(c.cols.value) || m.cols;
          c.lins.value = clamp(Math.round(w * f.ih / f.iw), MP.LIM.min, MP.LIM.lins);
          contas();
        } }, 'Linhas do tamanho da imagem')),
      h('p.dica', null, 'Se a imagem já tem grade desenhada, ajuste a largura até as linhas dela baterem com as do mapa.'));
  }

  /* ---------- aba "Mapas" do Painel do Mestre ---------- */
  A.abaMapas = function (mesa, redesenhar) {
    const lista = A.mapas.lista().filter(x => x.mesaId === mesa.id);
    const cartao = m => {
      const nomeM = m.nome.trim() || 'Mapa sem nome';
      return h('article.mapa-cartao', null,
        h('a.mapa-cartao-link', { href: '#mapa-' + m.id }, A.mapaMiniatura(m, 280, 150),
          h('span.mapa-cartao-txt', null, h('strong', null, nomeM),
            h('span.muted', null, tamTexto(m)),
            h('span.muted', null, A.plural(m.fichas.length, 'ficha', 'fichas') + (m.nevoa.on ? ' · névoa ligada' : '') + (m.fundo.img ? ' · com imagem' : '')))),
        h('div.mapa-cartao-acoes', null,
          h('a.btn.prim.pequeno', { href: '#mapa-' + m.id }, A.icone('editar'), 'Abrir'),
          h('button.btn.sec.pequeno', { type: 'button', onclick: () => {
            const c = MP.normalizar(Object.assign(clonar(m), { id: MP.novoId('mp'), nome: (nomeM + ' (cópia)').slice(0, MP.LIM.nome), criado: new Date().toISOString() }));
            A.mapas.salvar(c);
            A.aviso('Mapa duplicado.');
            redesenhar();
          } }, A.icone('copiar'), 'Duplicar'),
          h('button.btn.fantasma.icone-so', { type: 'button', 'aria-label': 'Exportar ' + nomeM, title: 'Exportar', onclick: () => A.baixar('mapa-' + (D.slug(nomeM) || 'sem-nome') + '.json', MP.exportar(m)) }, A.icone(A.podeBaixar() ? 'baixar' : 'copiar')),
          h('button.btn.fantasma.icone-so', { type: 'button', 'aria-label': 'Apagar ' + nomeM, title: 'Apagar', onclick: () => A.confirmar('Apagar ' + nomeM + '?',
            'O mapa (terreno, objetos, névoa e as fichas postas nele) será apagado' + (A.mapas.naConta() ? ' da sua conta e deste navegador' : ' deste navegador') + '. Não dá para desfazer; exporte antes se quiser guardar uma cópia. A campanha e as fichas dos personagens continuam.',
            'Apagar para sempre', () => { A.mapas.excluir(m.id); A.aviso('Mapa apagado.'); redesenhar(); }, true) }, A.icone('lixo'))));
    };
    return [
      h('div.mesa-barra', null,
        h('button.btn.sec', { type: 'button', onclick: () => importarMapa(mesa) }, A.icone('enviar'), 'Importar mapa'),
        h('button.btn.prim', { type: 'button', onclick: () => novoMapa(mesa) }, A.icone('mais'), 'Novo mapa')),
      lista.length ? h('div.mapa-cartoes', null, lista.map(cartao)) :
        h('div.mesa-vazia', null, A.icone('mapa'), h('p.mesa-vazia-t', null, A.mapas.estado() === 'conectando' ? 'Carregando os mapas…' : 'Nenhum mapa ainda.'),
          h('p', null, 'Monte o lugar da cena com terreno, paredes e objetos (ou uma imagem pronta), ponha os personagens, os NPCs e os monstros e mostre na mesa ao vivo.'),
          h('button.btn.prim', { type: 'button', onclick: () => novoMapa(mesa) }, A.icone('mais'), 'Criar o primeiro mapa'))
    ];
  };
  function novoMapa(mesa) {
    const nome = h('input.campo', { type: 'text', maxlength: MP.LIM.nome, placeholder: 'Ex.: Cripta sob a capela' });
    const TAMS = [['20x15', 'Pequeno: 20 × 15 (30 × 22,5 m)'], ['30x20', 'Médio: 30 × 20 (45 × 30 m)'], ['40x30', 'Grande: 40 × 30 (60 × 45 m)'], ['60x40', 'Enorme: 60 × 40 (90 × 60 m)']];
    const tam = h('select.campo', null, TAMS.map(([v, n]) => h('option', { value: v, selected: v === '30x20' }, n)));
    const chao = h('select.campo', null, h('option', { value: '.' }, 'Nenhum (só a cor de fundo)'),
      MP.TERRENOS.filter(t => !t.solido).map(t => h('option', { value: t.c, selected: t.c === 'p' }, t.n)));
    const grupo = h('input', { type: 'checkbox', checked: mesa.jogadores.length > 0, disabled: !mesa.jogadores.length });
    const criar = () => {
      const [cols, lins] = tam.value.split('x').map(Number);
      const m = MP.novo(nome.value, mesa.id, cols, lins, chao.value);
      if (grupo.checked) mesa.jogadores.forEach(j => porNoMapa(m, { ref: 'j:' + j.id, nome: (j.nome || '').trim() || 'Sem nome', tipo: 'pj', tam: tamanhoDaFicha(j.fichaId) }, cols / 2, lins / 2));
      A.mapas.salvar(m);
      location.hash = '#mapa-' + m.id;
      A.aviso('Mapa criado. Escolha uma ferramenta à esquerda e comece a desenhar.');
      return undefined;
    };
    const dlg = A.dialogo({ titulo: 'Novo mapa', corpo: [
      h('label.campo-bloco', null, h('span.campo-rot', null, 'Nome do mapa'), nome),
      h('div.linha-campos', null, h('label.campo-bloco', null, h('span.campo-rot', null, 'Tamanho (em quadrados de 1,5 m)'), tam),
        h('label.campo-bloco', null, h('span.campo-rot', null, 'Chão'), chao)),
      h('label.alternar', null, grupo, mesa.jogadores.length ? 'Já pôr os personagens da campanha no mapa' : 'Pôr os personagens (a campanha ainda não tem)'),
      h('p.dica', null, 'Depois dá para mudar o tamanho, pôr uma imagem de fundo e ajustar tudo em "Configurar".')],
    acoes: [{ txt: 'Cancelar' }, { txt: 'Criar mapa', cls: 'prim', ico: 'mapa', fn: criar }] });
    nome.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); criar(); dlg.fechar(); } });
    setTimeout(() => nome.focus(), 30);
  }
  function importarMapa(mesa) {
    const arq = h('input', { type: 'file', accept: '.json,application/json', 'aria-label': 'Arquivo JSON do mapa' });
    const area = h('textarea.campo.mono', { rows: 6, placeholder: 'Ou cole aqui o conteúdo do arquivo…', 'aria-label': 'Conteúdo JSON do mapa', spellcheck: 'false' });
    const importar = texto => {
      let m;
      try { m = MP.importar(texto, mesa.id); } catch (e) { A.aviso(e.mapa ? e.message : 'Não consegui ler esse mapa.', 'erro'); return false; }
      A.mapas.salvar(m);
      A.aviso('Mapa importado: ' + (m.nome || 'sem nome') + '. As fichas vieram soltas (sem ligação com esta campanha).');
      location.hash = '#mapa-' + m.id;
      return true;
    };
    const dlg = A.dialogo({ titulo: 'Importar mapa', corpo: [
      h('p', null, 'Escolha um arquivo .json de mapa exportado pela Forja de Heróis, ou cole o conteúdo dele.'),
      h('label.campo-bloco', null, h('span.campo-rot', null, 'Arquivo'), arq), area],
    acoes: [{ txt: 'Cancelar' }, { txt: 'Importar texto colado', cls: 'prim', fn: () => {
      if (!area.value.trim()) { A.aviso('Cole o conteúdo primeiro.'); area.focus(); return false; }
      return importar(area.value) ? undefined : false;
    } }] });
    arq.addEventListener('change', () => {
      const f = arq.files && arq.files[0];
      if (!f) return;
      if (f.size > 3 * 1024 * 1024) { A.aviso('Arquivo grande demais.', 'erro'); return; }
      f.text().then(t => { if (importar(t)) dlg.fechar(); }, () => A.aviso('Não consegui ler o arquivo.', 'erro'));
    });
  }
  /* A campanha foi apagada: os mapas dela vão junto. */
  A.apagarMapasDaMesa = function (mesaId) {
    A.mapas.lista().filter(x => x.mesaId === mesaId).forEach(x => A.mapas.excluir(x.id));
  };
})(window.APP, window.DND);
