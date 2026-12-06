/* Forja de Heróis — utilidades de interface.
   Todo texto vindo de dados ou do jogador entra como nó de texto (nunca como HTML).
   As únicas marcações inseridas como HTML são os desenhos SVG fixos deste arquivo. */
window.APP = window.APP || {};
(function (A, D) {
  'use strict';
  const PROPS = { value: 1, checked: 1, disabled: 1, selected: 1, open: 1, indeterminate: 1 };

  /* h('div.classe.outra', {atributos}, ...filhos) */
  function h(tag, props, ...kids) {
    if (props != null && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { kids.unshift(props); props = null; }
    const partes = tag.split('.');
    const el = document.createElement(partes[0] || 'div');
    if (partes.length > 1) el.className = partes.slice(1).join(' ');
    if (props) for (const k in props) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = (el.className ? el.className + ' ' : '') + v;
      else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'style' && typeof v === 'object') Object.keys(v).forEach(s => { if (s.slice(0, 2) === '--') el.style.setProperty(s, v[s]); else el.style[s] = v[s]; });
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (PROPS[k]) el[k] = v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
    kids.flat(Infinity).forEach(c => { if (c != null && c !== false && c !== '') el.append(c instanceof Node ? c : String(c)); });
    return el;
  }
  A.h = h;

  /* ---------- ícones (traço de 24×24, cor = currentColor) ---------- */
  const ICONES = {
    mais: '<path d="M12 5v14M5 12h14"/>',
    menos: '<path d="M5 12h14"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    seta: '<path d="M9 5l7 7-7 7"/>',
    voltar: '<path d="M15 5l-7 7 7 7"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    lixo: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    baixar: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    enviar: '<path d="M12 16V5M7 10l5-5 5 5M5 20h14"/>',
    nivel: '<path d="M12 20V6M6 12l6-6 6 6"/><path d="M5 3h14"/>',
    desfazer: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 010 11H11"/>',
    busca: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    lua: '<path d="M19.5 14.5A8 8 0 019.5 4.5a8 8 0 1010 10z"/>',
    auto: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 000-17z" fill="currentColor"/>',
    escudo: '<path d="M12 3l7.5 3v5.5c0 4.8-3.2 8.3-7.5 9.8-4.3-1.5-7.5-5-7.5-9.8V6z"/>',
    coracao: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0112 7.3a4.2 4.2 0 017.5 2.5C19.5 15.4 12 20 12 20z"/>',
    raio: '<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z"/>',
    bota: '<path d="M8 3h5v8l5.5 2.5c1.5.7 2.5 2 2.5 3.5v2H4v-4.5L8 12z"/><path d="M4 18h17"/>',
    olho: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    livro: '<path d="M4 5.5A2.5 2.5 0 016.5 3H20v14.5H6.5A2.5 2.5 0 004 20z"/><path d="M4 20a2.5 2.5 0 002.5 1.5H20"/>',
    dado: '<path d="M12 2.5l8.5 5v9L12 21.5l-8.5-5v-9z"/><path d="M12 6.5l4.5 8h-9z"/><path d="M12 2.5v4M3.5 7.5l4 7M20.5 7.5l-4 7M7.5 14.5L12 21.5l4.5-7"/>',
    editar: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    alerta: '<path d="M12 3.5l9 16.5H3z"/><path d="M12 10v4.5M12 17v.5"/>',
    estrela: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6l-5.4 2.9 1.2-6-4.5-4.2 6.1-.7z"/>',
    mochila: '<path d="M7 8a5 5 0 0110 0v12H7z"/><path d="M9.5 3.5h5M7 13h10M10 13v3h4v-3"/>',
    pessoa: '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 20.5c.8-4 3.5-6 7-6s6.2 2 7 6"/>',
    lista: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.5M4 12h.5M4 18h.5"/>',
    copiar: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>',
    compartilhar: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.9l7.6-3.8M8.2 13.1l7.6 3.8"/>',
    colar: '<path d="M9 4.5H7a2 2 0 00-2 2V19a2 2 0 002 2h10a2 2 0 002-2V6.5a2 2 0 00-2-2h-2"/><rect x="9" y="3" width="6" height="3.5" rx="1"/><path d="M9 12h6M9 16h4"/>',
    descanso: '<path d="M3 18h18M5 18v-5a3 3 0 013-3h8a3 3 0 013 3v5M8 10V7"/><path d="M15 5h4l-4 4h4"/>',
    martelo: '<path d="M14 4l6 6-3 3-6-6z"/><path d="M12.5 8.5L4 17l3 3 8.5-8.5"/>',
    moeda: '<circle cx="12" cy="12" r="8.5"/><path d="M14.6 9.3c-.6-.9-1.6-1.4-2.7-1.4-1.6 0-2.8.9-2.8 2.1 0 2.8 5.8 1.5 5.8 4.3 0 1.3-1.3 2.2-3 2.2-1.2 0-2.3-.5-2.9-1.5M12 6v1.8M12 16.5V18"/>',
    /* Painel do Mestre */
    coroa: '<path d="M4 19h16"/><path d="M4.6 16L3 7.5l5 4 4-6.5 4 6.5 5-4-1.6 8.5z"/>',
    espadas: '<path d="M4.5 4.5l10 10M19.5 4.5l-10 10"/><path d="M12.5 17l4.5-4.5M7 12.5l4.5 4.5"/><path d="M15.5 15.5l3.5 3.5M8.5 15.5L5 19"/>',
    grupo: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19.5c.7-3.5 3-5.5 6-5.5s5.3 2 6 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.3c2.6-.2 4.4 1.5 5 4.7"/>',
    mascara: '<path d="M5 5c4.6 1.6 9.4 1.6 14 0v6.5a7 7 0 01-14 0z"/><path d="M8.5 10.5c.8-.6 1.7-.6 2.5 0M13 10.5c.8-.6 1.7-.6 2.5 0M9.5 14.5c1.6 1.2 3.4 1.2 5 0"/>',
    caveira: '<path d="M12 3.5c-4.4 0-7.5 3-7.5 7 0 2.4 1.1 4.2 2.7 5.2v3.8h9.6v-3.8c1.6-1 2.7-2.8 2.7-5.2 0-4-3.1-7-7.5-7z"/><circle cx="9.2" cy="11" r="1.7"/><circle cx="14.8" cy="11" r="1.7"/><path d="M12 13.6v1.4M10.5 19.5v-2M13.5 19.5v-2"/>',
    relogio: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    proximo: '<path d="M6 5.5l8.5 6.5L6 18.5z"/><path d="M18 5.5v13"/>',
    ordenar: '<path d="M7 4.5v15M4 16.5l3 3 3-3M17 19.5v-15M14 7.5l3-3 3 3"/>',
    sincronizar: '<path d="M19.5 9.5A8 8 0 006 6.4L4 8.5"/><path d="M4 4v4.5h4.5"/><path d="M4.5 14.5A8 8 0 0018 17.6l2-2.1"/><path d="M20 20v-4.5h-4.5"/>',
    pergaminho: '<path d="M8 3.5h10.5a2 2 0 012 2V7H17"/><path d="M8 3.5a2 2 0 00-2 2V17"/><path d="M17 5.5V18a2.5 2.5 0 01-2.5 2.5H6A2.5 2.5 0 013.5 18v-1H13v1a2.5 2.5 0 002.5 2.5"/><path d="M9.5 8.5h4.5M9.5 12h4.5"/>',
    /* Mesa ao vivo */
    aovivo: '<circle cx="12" cy="12" r="2"/><path d="M8.3 8.3a5.2 5.2 0 000 7.4M15.7 8.3a5.2 5.2 0 010 7.4M5.5 5.5a9.2 9.2 0 000 13M18.5 5.5a9.2 9.2 0 010 13"/>',
    telefone: '<path d="M6.5 3.5h3l1.5 4.5-2.2 1.4a10.5 10.5 0 005.8 5.8l1.4-2.2 4.5 1.5v3a2 2 0 01-2.2 2A16.5 16.5 0 014.5 5.7a2 2 0 012-2.2z"/>',
    tela: '<rect x="3" y="4.5" width="18" height="12" rx="1.5"/><path d="M8.5 20h7M12 16.5V20"/>',
    imagem: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="9.5" r="1.8"/><path d="M20.5 15.5l-5-5-9 9"/>',
    sair: '<path d="M14 4.5h4a1.5 1.5 0 011.5 1.5v12a1.5 1.5 0 01-1.5 1.5h-4"/><path d="M10 16.5L5.5 12 10 7.5M5.5 12H15"/>',
    oculto: '<path d="M3.5 3.5l17 17"/><path d="M10.5 5.6c.5-.1 1-.1 1.5-.1 6 0 9.5 6.5 9.5 6.5a16 16 0 01-2.8 3.6M6.7 6.8C4.1 8.5 2.5 12 2.5 12s3.5 6.5 9.5 6.5c1.7 0 3.2-.5 4.5-1.2"/><path d="M9.9 9.9a2.9 2.9 0 004.2 4.2"/>',
    microfone: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21M8.5 21h7"/>',
    mudo: '<path d="M15 10V6a3 3 0 00-5.8-1.1M9 9v2a3 3 0 004.6 2.5"/><path d="M5.5 11a6.5 6.5 0 009.55 5.74M18.5 11a6.5 6.5 0 01-1.5 4.2M12 17.5V21M8.5 21h7M3.5 3.5l17 17"/>',
    fone: '<path d="M4 15.5V12a8 8 0 0116 0v3.5"/><rect x="3.5" y="14" width="4.5" height="6.5" rx="1.5"/><rect x="16" y="14" width="4.5" height="6.5" rx="1.5"/>',
    telaCheia: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
    /* Mapas */
    mapa: '<path d="M3.5 6.5L9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5-5.5 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
    cursor: '<path d="M6 3.5l12 9-5.6.9-3 5.1z"/>',
    pincel: '<path d="M19.6 4.4c-1.9 1.1-6.9 6.2-8.5 8.4l1.9 1.9c2.2-1.6 7.3-6.6 8.5-8.5a1.3 1.3 0 00-1.9-1.8z"/><path d="M11 12.9c-2-.2-3.8 1.3-3.9 3.3-.1 1.5-.9 2.5-2.4 2.9 2.8 1 6.3.6 7.8-1.2.9-1.1.9-2.4.5-3.1"/>',
    retangulo: '<rect x="4" y="6" width="16" height="12" rx="1.5"/><rect x="7.5" y="9.5" width="9" height="5" fill="currentColor" stroke="none" opacity=".35"/>',
    sala: '<rect x="3.5" y="3.5" width="17" height="17" rx="1"/><path d="M3.5 8.5h4M11.5 3.5v5M15.5 8.5h5M3.5 15.5h6.5M14 15.5h6.5M10 8.5h6"/>',
    balde: '<path d="M4.5 10l6.5-6 7 7-6.5 6.5z"/><path d="M4.5 10c-1.2 2.6-.6 4.6 1 6.1"/><path d="M19.5 14.5c0 1.3 1 2.3 1 3.4a1.5 1.5 0 01-3 0c0-1.1 1-2.1 2-3.4z"/>',
    objeto: '<path d="M4 7.5l8-4 8 4v9l-8 4-8-4z"/><path d="M4 7.5l8 4 8-4M12 11.5v9"/>',
    borracha: '<path d="M14.2 4.3l5.5 5.5-8.8 8.7H6.5L3.8 15.8a1.4 1.4 0 010-2z"/><path d="M9.3 9.3l5.4 5.4M10.9 18.5H20"/>',
    nuvem: '<path d="M7 18.5h10.5a4 4 0 00.6-8 5.5 5.5 0 00-10.7-1.3A4.6 4.6 0 007 18.5z"/>',
    regua: '<path d="M3.5 15.5l12-12 5 5-12 12z"/><path d="M7 12l2 2M10 9l2 2M13 6l2 2"/>',
    alvo: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
    zoomMais: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5l5 5M10.5 7.5v6M7.5 10.5h6"/>',
    zoomMenos: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5l5 5M7.5 10.5h6"/>',
    enquadrar: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><rect x="8.5" y="8.5" width="7" height="7" rx="1"/>',
    refazer: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 000 11H13"/>',
    girar: '<path d="M19.5 12a7.5 7.5 0 11-2.2-5.3"/><path d="M19.5 4v4.5H15"/>',
    ajustes: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
    conta: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20.5c.9-4.2 3.8-6.4 7.5-6.4s6.6 2.2 7.5 6.4"/>',
    nuvemOk: '<path d="M7 18.5h10.5a4 4 0 00.6-8 5.5 5.5 0 00-10.7-1.3A4.6 4.6 0 007 18.5z"/><path d="M9.5 13.5l2 2 3.5-4"/>',
    cadeado: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 017 0v3"/>'
  };
  const NS = 'http://www.w3.org/2000/svg';
  function svgDe(markup, viewBox, cls) {
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', viewBox || '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('focusable', 'false');
    if (cls) s.setAttribute('class', cls);
    s.innerHTML = markup; // somente marcação fixa deste arquivo
    return s;
  }
  A.icone = (nome, cls) => svgDe(ICONES[nome] || '', '0 0 24 24', 'ico ' + (cls || ''));

  /* Emblemas das classes */
  const EMBLEMAS = {
    barbaro: '<path d="M12 3v18.5"/><path d="M12 5.5c-3.2 0-6.2 1.6-7.5 4.5 1.3 2.9 4.3 4.5 7.5 4.5"/><path d="M12 5.5c3.2 0 6.2 1.6 7.5 4.5-1.3 2.9-4.3 4.5-7.5 4.5"/>',
    bardo: '<circle cx="9" cy="15" r="5"/><circle cx="9" cy="15" r="1.3"/><path d="M12.6 11.4L19 5"/><path d="M17.3 3.3l3.4 3.4"/>',
    clerigo: '<circle cx="12" cy="12" r="3.6"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4M5.3 5.3l2.6 2.6M16.1 16.1l2.6 2.6M5.3 18.7l2.6-2.6M16.1 7.9l2.6-2.6"/>',
    druida: '<path d="M5 19.5C5 11 10.5 5 19.5 4.5 19 13.5 13 19 5 19.5z"/><path d="M5 19.5L14 10.5M10 14.5h3.5M12.5 12V9"/>',
    guerreiro: '<path d="M4.5 4.5l10 10M19.5 4.5l-10 10"/><path d="M12.5 17l4.5-4.5M7 12.5l4.5 4.5"/><path d="M15.5 15.5l3.5 3.5M8.5 15.5L5 19"/>',
    monge: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a4.25 4.25 0 010 8.5 4.25 4.25 0 000 8.5"/><circle cx="12" cy="7.8" r=".9" fill="currentColor"/><circle cx="12" cy="16.2" r=".9"/>',
    paladino: '<path d="M12 3l7 3v5.5c0 4.7-3 8.2-7 9.7-4-1.5-7-5-7-9.7V6z"/><path d="M12 7.5v9M8.5 11h7"/>',
    patrulheiro: '<path d="M6.5 3c-4.5 5-4.5 13 0 18"/><path d="M6.5 3v18"/><path d="M3 12h18M17 8l4 4-4 4"/>',
    ladino: '<path d="M20 4l-1.5 5.5-7.5 7.5-2.5-2.5L16 7z"/><path d="M6.5 12.5l5 5"/><path d="M8 16L4 20"/>',
    feiticeiro: '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.6 3-5.6 4-9.3 2.6 1.7 4.6 4.3 4.8 7 .9-.7 1.4-1.8 1.4-3 2 1.8 2.8 3.6 2.8 5.5 0 3.5-2.6 6-6.5 6z"/><path d="M12 21c-1.6 0-2.7-1.1-2.7-2.6 0-1.6 1.4-2.4 2-3.9 1.4 1 2.4 2.3 2.4 3.6 0 1.6-.9 2.9-1.7 2.9z"/>',
    bruxo: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><path d="M12 8.5c1.2 1 1.2 6 0 7-1.2-1-1.2-6 0-7z" fill="currentColor"/>',
    mago: '<path d="M3 20h18"/><path d="M6 20c1.8-4.5 3.2-10.5 7.5-16 .8 4.4 2 9.6 4.5 16"/><path d="M8 15.5h8.5"/><path d="M15.8 9.5l.6 1.2 1.3.2-1 .9.3 1.3-1.2-.7-1.1.7.2-1.3-.9-.9 1.3-.2z"/>'
  };
  A.emblema = (id, cls) => svgDe(EMBLEMAS[id] || ICONES.estrela, '0 0 24 24', 'emblema ' + (cls || ''));

  /* d20 grande da página inicial */
  A.d20 = function (cls) {
    const s = svgDe(
      '<polygon class="d20-face" points="50,4 90,27 90,73 50,96 10,73 10,27"/>' +
      '<polygon class="d20-centro" points="50,26 79,70 21,70"/>' +
      '<path class="d20-aresta" d="M50,4L50,26M90,27L50,26M10,27L50,26M90,27L79,70M90,73L79,70M50,96L79,70M50,96L21,70M10,73L21,70M10,27L21,70"/>' +
      '<text x="50" y="60" text-anchor="middle" class="d20-num">20</text>', '0 0 100 100', 'd20 ' + (cls || ''));
    s.setAttribute('aria-hidden', 'true');
    return s;
  };

  /* Dados para rolar PV */
  const FORMAS = {
    4: '<polygon class="dado-face" points="50,8 93,88 7,88"/>',
    6: '<rect class="dado-face" x="12" y="12" width="76" height="76" rx="13"/>',
    8: '<polygon class="dado-face" points="50,4 94,50 50,96 6,50"/><path class="dado-aresta" d="M6 50h88"/>',
    10: '<polygon class="dado-face" points="50,4 94,40 50,96 6,40"/><path class="dado-aresta" d="M6 40l44 16 44-16M50 56v40"/>',
    12: '<polygon class="dado-face" points="50,4 95,37 78,93 22,93 5,37"/><polygon class="dado-aresta" points="50,22 71,38 63,64 37,64 29,38"/>',
    20: '<polygon class="dado-face" points="50,4 90,27 90,73 50,96 10,73 10,27"/><path class="dado-aresta" d="M50,4L50,26M90,27L50,26M10,27L50,26M90,27L79,70M90,73L79,70M50,96L79,70M50,96L21,70M10,73L21,70M10,27L21,70M50,26L79,70L21,70Z"/>'
  };
  A.dadoSvg = function (lados, valor) {
    const s = svgDe((FORMAS[lados] || FORMAS[20]) + '<text x="50" y="' + (lados === 4 ? 70 : 60) + '" text-anchor="middle" class="dado-num"></text>', '0 0 100 100', 'dado');
    s.querySelector('text').textContent = valor == null ? 'd' + lados : String(valor);
    s.setAttribute('role', 'img');
    s.setAttribute('aria-label', valor == null ? 'Dado de ' + lados + ' lados' : 'Resultado ' + valor);
    s.removeAttribute('aria-hidden');
    return s;
  };
  A.reduzido = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  A.rolar = function (lados) {
    try { const b = new Uint32Array(1); crypto.getRandomValues(b); return 1 + (b[0] % lados); }
    catch (e) { return 1 + Math.floor(Math.random() * lados); }
  };
  /* Gira o dado e mostra números passando até parar no resultado. */
  A.animarDado = function (svg, lados, final, aoFim) {
    const t = svg.querySelector('text');
    svg.setAttribute('aria-label', 'Resultado ' + final);
    if (A.reduzido()) { t.textContent = String(final); if (aoFim) aoFim(); return; }
    svg.classList.remove('rolando'); void svg.getBoundingClientRect(); svg.classList.add('rolando');
    let n = 0;
    const iv = setInterval(() => {
      t.textContent = String(1 + Math.floor(Math.random() * lados));
      if (++n >= 13) { clearInterval(iv); t.textContent = String(final); svg.classList.remove('rolando'); svg.classList.add('parou'); if (aoFim) aoFim(); }
    }, 65);
  };

  /* ---------- re-renderização sem perder o foco ---------- */
  A.trocar = function (alvo, ...nos) {
    const at = document.activeElement;
    const fk = at && at.dataset ? at.dataset.fk : null;
    let sel = null;
    try { if (fk && at.selectionStart != null) sel = [at.selectionStart, at.selectionEnd]; } catch (e) { sel = null; }
    alvo.replaceChildren(...nos.flat(Infinity).filter(Boolean));
    if (fk) {
      const el = [...alvo.querySelectorAll('[data-fk]')].find(x => x.dataset.fk === fk);
      if (el) { el.focus({ preventScroll: true }); if (sel && el.setSelectionRange) try { el.setSelectionRange(sel[0], sel[1]); } catch (e) { /* tipo sem seleção */ } }
    }
  };

  /* Campo de texto que redesenha a tela no "change": se o change veio de um clique em
     outro botão, redesenhar na hora troca o botão embaixo do mouse e o clique se perde.
     Então, com o botão do mouse apertado, o redesenho espera o clique terminar. */
  let ponteiroAbaixo = false, filaLivre = [];
  document.addEventListener('pointerdown', () => { ponteiroAbaixo = true; }, true);
  const soltarPonteiro = () => {
    if (!ponteiroAbaixo) return;
    ponteiroAbaixo = false;
    setTimeout(() => { const f = filaLivre; filaLivre = []; f.forEach(fn => fn()); }, 0);
  };
  document.addEventListener('pointerup', soltarPonteiro, true);
  document.addEventListener('pointercancel', soltarPonteiro, true);
  A.quandoLivre = function (fn) {
    const rota = location.hash;
    const rodar = () => { if (location.hash === rota) fn(); };
    if (ponteiroAbaixo) filaLivre.push(rodar); else rodar();
  };

  /* <details> que lembra se estava aberto entre re-renderizações */
  A.abertos = new Set();
  A.det = function (chave, resumo, corpo, cls) {
    const d = h('details.det' + (cls ? '.' + cls : ''), { open: A.abertos.has(chave) });
    d.addEventListener('toggle', () => { if (d.open) A.abertos.add(chave); else A.abertos.delete(chave); });
    d.append(h('summary', null, resumo), h('div.det-corpo', null, typeof corpo === 'function' ? corpo() : corpo));
    return d;
  };

  /* ---------- diálogo, aviso e tema ---------- */
  A.dialogo = function ({ titulo, corpo, acoes, aoFechar, largo }) {
    const id = 'dlg' + Math.random().toString(36).slice(2, 7);
    const dlg = h('dialog.dialogo' + (largo ? '.largo' : ''), { 'aria-labelledby': id });
    const fechar = () => { try { dlg.close(); } catch (e) { dlg.remove(); } };
    const rodape = h('div.dialogo-acoes');
    (acoes || [{ txt: 'Fechar' }]).forEach(a => rodape.append(h('button.btn' + (a.cls ? '.' + a.cls : '.sec'), {
      type: 'button', onclick: () => { const r = a.fn ? a.fn() : undefined; if (r !== false) fechar(); }
    }, a.ico ? A.icone(a.ico) : null, a.txt)));
    dlg.append(h('div.dialogo-topo', null, h('h2', { id }, titulo),
      h('button.btn.fantasma.icone-so', { type: 'button', 'aria-label': 'Fechar', onclick: fechar }, A.icone('x'))),
    h('div.dialogo-corpo', null, corpo), rodape);
    dlg.addEventListener('close', () => { dlg.remove(); if (aoFechar) aoFechar(); });
    dlg.addEventListener('click', e => { if (e.target === dlg) fechar(); });
    document.body.append(dlg);
    try { dlg.showModal(); } catch (e) { dlg.setAttribute('open', ''); }
    const foco = dlg.querySelector('.dialogo-acoes .btn');
    if (foco) foco.focus();
    return { fechar, el: dlg };
  };
  A.confirmar = function (titulo, texto, rotulo, aoConfirmar, perigo) {
    return A.dialogo({ titulo, corpo: h('p', null, texto), acoes: [
      { txt: 'Cancelar', cls: 'sec' }, { txt: rotulo, cls: perigo ? 'perigo' : 'prim', fn: aoConfirmar }] });
  };
  let tAviso = 0;
  A.aviso = function (msg, tipo) {
    const t = document.getElementById('aviso');
    if (!t) return;
    t.textContent = msg;
    t.className = 'aviso visivel' + (tipo ? ' ' + tipo : '');
    clearTimeout(tAviso);
    tAviso = setTimeout(() => { t.className = 'aviso'; }, 4200);
  };

  A.ls = {
    get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { window.localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del(k) { try { window.localStorage.removeItem(k); } catch (e) { /* sem armazenamento */ } }
  };
  A.tema = {
    atual() { return A.ls.get('forja.tema') || 'auto'; },
    /* Usa data-tema (do app) e nunca mexe em data-theme, que é do visualizador do Claude:
       no modo automático a página segue o tema do Claude ou do sistema. */
    aplicar(t) {
      const r = document.documentElement;
      if (t === 'claro' || t === 'escuro') r.dataset.tema = t; else delete r.dataset.tema;
    },
    alternar() {
      const ordem = ['auto', 'claro', 'escuro'];
      const t = ordem[(ordem.indexOf(A.tema.atual()) + 1) % 3];
      A.ls.set('forja.tema', t); A.tema.aplicar(t);
      return t;
    }
  };

  /* ---------- formatação ---------- */
  A.sinal = v => D.sinal(v);
  A.metros = m => D.metros(m);
  /* Preço em moedas: 1 PO = 10 PP = 100 PC. */
  A.preco = po => {
    const v = Math.round((+po || 0) * 100) / 100;
    if (v >= 1 || v === 0) return String(v).replace('.', ',') + ' PO';
    const pp = Math.round(v * 1000) / 100;
    return Number.isInteger(pp) ? pp + ' PP' : Math.round(v * 100) + ' PC';
  };
  A.data = iso => {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  };
  A.plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
  A.chip = (txt, cls) => h('span.chip' + (cls ? '.' + cls : ''), null, txt);
  A.escolaChip = id => {
    const e = D.ESCOLAS[id];
    return h('span.escola', { style: { '--esc': e ? e.cor : '#888' } }, e ? e.n : id);
  };
})(window.APP, window.DND);
