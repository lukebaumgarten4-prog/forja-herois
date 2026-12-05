/* Forja de Heróis — motor de regras.
   A ficha guarda só as decisões do jogador (classe, espécie, escolhas...).
   Tudo o mais (atributos finais, PV, CA, perícias, magias) é recalculado aqui. */
window.DND = window.DND || {};
(function (D) {
  'use strict';
  const ATRS = D.ATR_ID;
  const arr = v => (v == null || v === '' ? [] : Array.isArray(v) ? v : [v]);
  D.arr = arr;
  D.clone = o => JSON.parse(JSON.stringify(o));
  D.novoId = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* ---------- índices ---------- */
  D.PER = {}; D.PERICIAS.forEach(x => { D.PER[x.id] = x; });
  D.ESP = {}; D.ESPECIES.forEach(x => { D.ESP[x.id] = x; });
  D.ANT = {}; D.ANTECEDENTES.forEach(x => { D.ANT[x.id] = x; });
  D.MAN = {}; D.MANOBRAS.forEach(x => { D.MAN[x.id] = x; });
  D.META = {}; D.METAMAGIAS.forEach(x => { D.META[x.id] = x; });
  D.ATRN = {}; D.ATR.forEach(a => { D.ATRN[a.id] = a; });
  D.SUB = {}; D.CLASSES.forEach(c => { D.SUB[c.id] = {}; c.subs.forEach(s => { D.SUB[c.id][s.id] = s; }); });

  /* Ordem sugerida de atributos para cada classe (do mais importante ao menos). */
  D.PRIORIDADE = {
    barbaro: ['for', 'con', 'des', 'sab', 'car', 'int'], bardo: ['car', 'des', 'con', 'sab', 'int', 'for'],
    clerigo: ['sab', 'con', 'for', 'des', 'car', 'int'], druida: ['sab', 'con', 'des', 'int', 'car', 'for'],
    guerreiro: ['for', 'con', 'des', 'sab', 'int', 'car'], monge: ['des', 'sab', 'con', 'for', 'int', 'car'],
    paladino: ['for', 'car', 'con', 'sab', 'des', 'int'], patrulheiro: ['des', 'sab', 'con', 'for', 'int', 'car'],
    ladino: ['des', 'con', 'int', 'sab', 'car', 'for'], feiticeiro: ['car', 'con', 'des', 'sab', 'int', 'for'],
    bruxo: ['car', 'con', 'des', 'sab', 'int', 'for'], mago: ['int', 'con', 'des', 'sab', 'car', 'for']
  };
  /* Atributo das magias de subclasse em classes sem Conjuração (Coração Selvagem, Psiônico, Sombra, Elementos). */
  const ATR_SUB_SEM_CONJ = { barbaro: 'sab', guerreiro: 'int', monge: 'sab', ladino: 'int' };

  D.novo = () => ({
    id: D.novoId(), v: 1, nome: '', jogador: '', criado: new Date().toISOString(), atualizado: '',
    especie: '', antecedente: '', metodo: 'compra',
    base: { for: 8, des: 8, con: 8, int: 8, sab: 8, car: 8 }, pool: [], atrib: {},
    modoAnt: '21', bonusAnt: {}, esc: {}, niveis: [], kit: { classe: 'A', ant: 'A' },
    magias: {}, inv: [], po: 0, veste: { arm: '', esc: false },
    pvAtual: null, pvTemp: 0, gastos: {}, notas: '',
    avisosIgnorados: []   /* ids dos avisos de sinergia que o jogador mandou ignorar (js/avisos.js) */
  });

  /* Limpa e valida uma ficha vinda de fora (importação, banco). Nunca confia nos tipos. */
  const txt = (v, max) => String(v == null ? '' : v).slice(0, max);
  /* "__proto__", "constructor", "toString"... existem em todo objeto do JavaScript: vindos de fora
     como id, "achariam" algo nas tabelas e derrubariam o cálculo da ficha. Ids só valem se forem
     texto e não forem um desses nomes; nas tabelas, só o que é delas mesmo. */
  const livre = s => typeof s === 'string' && !(s in Object.prototype);
  const tem = (tab, k) => livre(k) && Object.prototype.hasOwnProperty.call(tab, k);
  const lista = (v, max) => (Array.isArray(v) ? v.filter(livre).map(x => x.slice(0, 80)).slice(0, max) : []);
  D.normalizar = function (o) {
    const src = o && typeof o === 'object' && !Array.isArray(o) ? o : {};
    const p = D.novo();
    p.id = typeof src.id === 'string' && /^[A-Za-z0-9_-]{1,60}$/.test(src.id) ? src.id : p.id;
    p.nome = txt(src.nome, 80); p.jogador = txt(src.jogador, 80);
    p.criado = txt(src.criado || p.criado, 40); p.atualizado = txt(src.atualizado, 40);
    p.especie = tem(D.ESP, src.especie) ? src.especie : '';
    p.antecedente = tem(D.ANT, src.antecedente) ? src.antecedente : '';
    p.metodo = ['compra', 'array', 'rolar'].includes(src.metodo) ? src.metodo : 'compra';
    ATRS.forEach(a => { const v = Math.round(+((src.base || {})[a])); p.base[a] = v >= 3 && v <= 20 ? v : 8; });
    p.pool = Array.isArray(src.pool) ? src.pool.map(v => Math.round(+v)).filter(v => v >= 3 && v <= 18).slice(0, 6) : [];
    if (src.atrib && typeof src.atrib === 'object') ATRS.forEach(a => { const i = src.atrib[a]; if (Number.isInteger(i) && i >= 0 && i < 6) p.atrib[a] = i; });
    p.modoAnt = src.modoAnt === '111' ? '111' : '21';
    if (src.bonusAnt && typeof src.bonusAnt === 'object') ATRS.forEach(a => { const v = Math.round(+src.bonusAnt[a]); if (v === 1 || v === 2) p.bonusAnt[a] = v; });
    if (src.esc && typeof src.esc === 'object' && !Array.isArray(src.esc)) {
      Object.keys(src.esc).slice(0, 400).forEach(k => {
        if (k.length > 160 || !livre(k)) return;
        const v = src.esc[k];
        if (typeof v === 'string') { if (livre(v)) p.esc[k] = v.slice(0, 80); }
        else if (Array.isArray(v)) p.esc[k] = lista(v, 40);
        else if (v && typeof v === 'object') {
          const o2 = { id: livre(v.id) ? v.id.slice(0, 80) : '' };
          if (typeof v.atr === 'string' && ATRS.includes(v.atr)) o2.atr = v.atr;
          if (v.asi && typeof v.asi === 'object') { o2.asi = {}; ATRS.forEach(a => { const n = Math.round(+v.asi[a]); if (n === 1 || n === 2) o2.asi[a] = n; }); }
          p.esc[k] = o2;
        }
      });
    }
    p.niveis = Array.isArray(src.niveis) ? src.niveis.filter(n => n && tem(D.CLS, n.c)).slice(0, 20).map(n => {
      const dv = D.CLS[n.c].dv;
      return { c: n.c, pv: Math.max(1, Math.min(Math.round(+n.pv) || (dv / 2 + 1), dv)), modo: n.modo === 'rolar' ? 'rolar' : n.modo === 'max' ? 'max' : 'media' };
    }) : [];
    if (src.kit && typeof src.kit === 'object') { p.kit.classe = ['A', 'B', 'C'].includes(src.kit.classe) ? src.kit.classe : 'A'; p.kit.ant = src.kit.ant === 'B' ? 'B' : 'A'; }
    if (src.magias && typeof src.magias === 'object') Object.keys(src.magias).forEach(c => {
      if (!tem(D.CLS, c)) return; const m = src.magias[c] || {};
      const mag = id => tem(D.MAG, id);
      p.magias[c] = { truques: lista(m.truques, 12).filter(mag), prep: lista(m.prep, 40).filter(mag), grim: lista(m.grim, 80).filter(mag) };
    });
    p.inv = Array.isArray(src.inv) ? src.inv.slice(0, 300).filter(i => i && typeof i === 'object').map(i => {
      const k = ['a', 'r', 'f', 'p', 'x'].includes(i.k) ? i.k : 'x';
      const it = { k, n: txt(i.n, 120) || 'Item', q: Math.max(0, Math.min(9999, Math.round(+i.q) || 1)) };
      if ((k === 'a' && tem(D.ARMAS, i.id)) || (k === 'r' && tem(D.ARMADURAS, i.id)) || (k === 'f' && tem(D.FERR, i.id)) || (k === 'p' && tem(D.PACOTES, i.id))) it.id = i.id;
      else if (k !== 'x') it.k = 'x';
      if (it.k === 'p' && tem(D.PACOTES, it.id)) it.d = D.PACOTES[it.id].itens;
      return it;
    }) : [];
    p.po = Math.max(0, Math.min(1e7, Math.round(+src.po * 100) / 100 || 0));
    if (src.veste && typeof src.veste === 'object') p.veste = { arm: tem(D.ARMADURAS, src.veste.arm) && src.veste.arm !== 'escudo' ? src.veste.arm : '', esc: !!src.veste.esc };
    p.pvAtual = src.pvAtual == null || src.pvAtual === '' ? null : Math.round(+src.pvAtual) || 0;
    p.pvTemp = Math.max(0, Math.round(+src.pvTemp) || 0);
    if (src.gastos && typeof src.gastos === 'object') Object.keys(src.gastos).forEach(k => { if (/^(n[1-9]|pacto)$/.test(k)) p.gastos[k] = Math.max(0, Math.min(9, Math.round(+src.gastos[k]) || 0)); });
    p.notas = txt(src.notas, 20000);
    p.avisosIgnorados = [...new Set(lista(src.avisosIgnorados, 200))];   /* fichas antigas não têm: fica vazio */
    return p;
  };

  /* ---------- enumeração das escolhas ---------- */
  const TIPO_TALENTO = { talento: 1, dadiva: 1, talentoOrigem: 1, estilo: 1 };
  D.idTalento = v => (v && typeof v === 'object' ? v.id : v) || '';

  function slotsDe(p, out, key, def, ctx) {
    out.push(Object.assign({}, ctx, { key, def }));
    const v = p.esc[key];
    if (v == null || v === '') return;
    if (TIPO_TALENTO[def.tipo]) {
      const fid = D.idTalento(v), t = D.TAL[fid];
      if (t && t.esc) t.esc.forEach(e => slotsDe(p, out, key + '.' + fid + '.' + e.k, e, Object.assign({}, ctx, { fonte: t.n, pai: key, sub: 1 })));
    } else if (def.tipo === 'invocacao') {
      arr(v).forEach(iid => {
        const inv = D.INV[iid];
        if (inv && inv.esc) inv.esc.forEach(e => slotsDe(p, out, key + '.' + iid + '.' + e.k, e, Object.assign({}, ctx, { fonte: inv.n, pai: key, sub: 1 })));
      });
    }
  }

  /* Devolve todas as escolhas que a ficha tem (feitas ou não), na ordem em que aparecem. */
  D.escolhas = function (p) {
    const out = [];
    const esp = D.ESP[p.especie];
    if (esp) arr(esp.esc).forEach(e => slotsDe(p, out, 'esp.' + e.k, e, { grupo: 'especie', fonte: esp.n, nivel: 1 }));
    const ant = D.ANT[p.antecedente];
    if (ant) {
      if (ant.ferr && ant.ferr[0] === '?') {
        const g = ant.ferr.slice(1);
        slotsDe(p, out, 'ant.ferr', { k: 'ferr', tipo: 'ferramenta', qtd: 1, grupo: g, rot: D.FERRAMENTAS[g].n + ' (do antecedente)' }, { grupo: 'antecedente', fonte: ant.n, nivel: 1 });
      }
      const t = D.TAL[ant.talento];
      if (t && t.esc) t.esc.forEach(e => slotsDe(p, out, 'ant.tal.' + t.id + '.' + e.k, e, { grupo: 'antecedente', fonte: t.n, nivel: 1, sub: 1 }));
    }
    if (esp || ant) slotsDe(p, out, 'orig.idiomas', { k: 'idiomas', tipo: 'idioma', qtd: 2, rot: 'Idiomas (além do Comum)' }, { grupo: 'antecedente', fonte: 'Origem', nivel: 1 });
    const cont = {};
    (p.niveis || []).forEach((nv, i) => {
      const c = D.CLS[nv.c]; if (!c) return;
      const n = cont[c.id] = (cont[c.id] || 0) + 1;
      const ctx = { grupo: 'classe', cls: c.id, clsNivel: n, nivel: i + 1, fonte: c.n + ' ' + n };
      if (n === 1) {
        if (i === 0) {
          slotsDe(p, out, c.id + '.per', { k: 'per', tipo: 'pericia', qtd: c.per.qtd, de: c.per.de, rot: 'Perícias de ' + c.n }, Object.assign({}, ctx, { base: 1 }));
          if (c.ferr) slotsDe(p, out, c.id + '.ferr', Object.assign({ k: 'ferr', tipo: 'ferramenta' }, c.ferr, { rot: c.ferr.rot || 'Ferramentas de ' + c.n }), Object.assign({}, ctx, { base: 1 }));
        } else {
          const m = c.multi || {};
          if (m.per) slotsDe(p, out, c.id + '.per', { k: 'per', tipo: 'pericia', qtd: m.per.qtd, de: m.per.de, rot: 'Perícia ao entrar em ' + c.n }, Object.assign({}, ctx, { base: 1 }));
          if (m.ferr && !Array.isArray(m.ferr)) slotsDe(p, out, c.id + '.ferr', Object.assign({ k: 'ferr', tipo: 'ferramenta' }, m.ferr, { rot: 'Ferramenta ao entrar em ' + c.n }), Object.assign({}, ctx, { base: 1 }));
        }
      }
      (c.niv[n] || []).forEach(f => {
        if (f.sub) slotsDe(p, out, c.id + '.sub', { k: 'sub', tipo: 'subclasse', cls: c.id, rot: f.n }, Object.assign({}, ctx, { fonte: c.n + ' ' + n }));
        arr(f.esc).forEach(e => slotsDe(p, out, c.id + '.' + n + '.' + e.k, e, Object.assign({}, ctx, { fonte: f.n })));
      });
      const sid = p.esc[c.id + '.sub'], s = sid && D.SUB[c.id][sid];
      if (s && n >= 3 && s.niv[n]) s.niv[n].forEach(f => arr(f.esc).forEach(e =>
        slotsDe(p, out, c.id + '.' + s.id + '.' + n + '.' + e.k, e, Object.assign({}, ctx, { fonte: f.n, subId: s.id }))));
      if (s && n >= 3 && s.escNiv && s.escNiv[n]) s.escNiv[n].forEach(e =>
        slotsDe(p, out, c.id + '.' + s.id + '.' + n + '.' + e.k, e, Object.assign({}, ctx, { fonte: e.fonte || s.n, subId: s.id })));
    });
    return out;
  };

  D.qtdDe = (def, d) => (def.qtd === 'bp' ? d.bp : def.qtd || 1);
  D.multipla = def => !(TIPO_TALENTO[def.tipo] || def.tipo === 'subclasse' || (def.tipo === 'opcao' && !def.qtd));

  function nivelMagias(def, d) {
    if (typeof def.nivel === 'number') return [def.nivel];
    if (def.nivel === 'ate2') return [1, 2];
    if (def.nivel === 'espaco') { const r = []; for (let i = 1; i <= Math.max(1, d.slotMax); i++) r.push(i); return r; }
    const r = [0]; for (let i = 1; i <= Math.max(1, d.slotMax); i++) r.push(i);
    return r;
  }
  function filtroMaestria(f, w) {
    if (f === 'cac') return w.tipo === 'cac';
    if (f === 'ladino') return w.c === 'simples' || w.p.includes('acuidade') || w.p.includes('leve');
    return true;
  }
  D.preReqTalento = function (t, d, k, nivel) {
    if (t.cat === 'geral' && nivel < 4) return 'Requer nível 4';
    if (t.cat === 'dadiva' && nivel < 19) return 'Requer nível 19';
    if (t.cat === 'estilo') return '';
    const pr = t.pr; if (!pr) return '';
    if (pr.atr) {
      const proprio = d.atrPorSrc[k] || {};
      const ok = pr.atr.some(([a, v]) => d.atr[a] - (proprio[a] || 0) >= v);
      if (!ok) return 'Requer ' + pr.atr.map(([a, v]) => D.ATRN[a].n + ' ' + v).join(' ou ');
    }
    if (pr.conj && !d.temConj) return 'Requer a característica Conjuração';
    if (pr.treino && !d.treino.has(pr.treino)) return 'Requer treino com armaduras ' + D.TREINO_ARMADURA[pr.treino].toLowerCase();
    return '';
  };

  /* Opções disponíveis para uma escolha. `off` explica por que uma opção está bloqueada. */
  D.opcoes = function (p, s, d) {
    const def = s.def, k = s.key;
    const deOutro = src => !!(src && src.some(x => x !== k));
    const jaTem = t => (!t.rep && deOutro(d.talSrc[t.id]) ? 'Você já tem este talento' : '');
    const todas = () => D.PERICIAS.map(x => x.id);
    switch (def.tipo) {
      case 'opcao': return def.opcoes.map(o => ({ id: o.id, n: o.n, d: o.d || '' }));
      case 'subclasse': return D.CLS[def.cls].subs.map(x => ({ id: x.id, n: x.n, d: x.d, sub: x }));
      case 'pericia': return (def.de || todas()).map(id => ({ id, n: D.PER[id].n, d: D.PER[id].d, grupo: '', atr: D.PER[id].atr, off: deOutro(d.perSrc[id]) ? 'Você já tem' : '' }));
      case 'especializacao': return (def.de || todas()).map(id => {
        const prof = d.ef.todasPericias || (d.perSrc[id] || []).length > 0;
        return { id, n: D.PER[id].n, atr: D.PER[id].atr, off: !prof ? 'Precisa de proficiência' : deOutro(d.espSrc[id]) ? 'Já é especialista' : '' };
      });
      case 'ferramenta': {
        const gs = def.grupos || (def.grupo ? [def.grupo] : Object.keys(D.FERRAMENTAS)), r = [];
        gs.forEach(g => Object.entries(D.FERRAMENTAS[g].itens).forEach(([id, n]) => r.push({ id, n, grupo: D.FERRAMENTAS[g].n, off: deOutro(d.ferrSrc[id]) ? 'Você já tem' : '' })));
        return r;
      }
      case 'pericOuFerr': {
        const r = D.PERICIAS.map(x => ({ id: 'p:' + x.id, n: x.n, grupo: 'Perícias', off: deOutro(d.perSrc[x.id]) ? 'Você já tem' : '' }));
        Object.keys(D.FERRAMENTAS).forEach(g => Object.entries(D.FERRAMENTAS[g].itens).forEach(([id, n]) => r.push({ id: 'f:' + id, n, grupo: D.FERRAMENTAS[g].n, off: deOutro(d.ferrSrc[id]) ? 'Você já tem' : '' })));
        return r;
      }
      case 'pericOuEsp': return def.de.map(id => ({ id, n: D.PER[id].n, d: deOutro(d.perSrc[id]) ? 'Você já é proficiente: vira especialização.' : 'Você ganha proficiência.' }));
      case 'idioma': {
        const ja = new Set(d.idiomas.filter(x => x.src !== k).map(x => x.n));
        const r = D.IDIOMAS.padrao.map(n => ({ id: n, n, grupo: 'Idiomas comuns', off: ja.has(n) ? 'Você já fala' : '' }));
        if (k !== 'orig.idiomas') D.IDIOMAS.raros.forEach(n => r.push({ id: n, n, grupo: 'Idiomas raros', off: ja.has(n) ? 'Você já fala' : '' }));
        return r;
      }
      case 'maestria': {
        /* só armas com que o personagem tem proficiência; as do equipamento aparecem primeiro */
        const equip = (p.inv && p.inv.length ? p.inv : p.kit && p.niveis.length ? D.montarEquipamento(p).inv : []).filter(i => i.k === 'a').map(i => i.id);
        const GE = 'Armas do seu equipamento';
        return Object.keys(D.ARMAS).filter(id => filtroMaestria(def.filtro, D.ARMAS[id])).map(id => {
          const w = D.ARMAS[id], m = D.MAESTRIAS[w.m];
          const off = deOutro(d.maestriaSrc[id]) ? 'Já dominada' : d.profArma && !d.profArma(w) ? 'Sem proficiência com esta arma' : '';
          return { id, n: w.n, extra: m.n, d: m.d + ' (Dano ' + w.dano + ' ' + w.dt + (w.p.length ? '; ' + w.p.map(x => (D.PROPRIEDADES[x] || [x])[0]).join(', ') : '') + '.)',
            grupo: equip.includes(id) ? GE : w.c === 'simples' ? 'Armas simples' : 'Armas marciais', off };
        }).sort((a, b) => (b.grupo === GE) - (a.grupo === GE));
      }
      case 'manobra': return D.MANOBRAS.map(x => ({ id: x.id, n: x.n, d: x.d, off: deOutro(d.manSrc[x.id]) ? 'Você já tem' : '' }));
      case 'metamagia': return D.METAMAGIAS.map(x => ({ id: x.id, n: x.n, d: x.d, extra: x.pf + ' PF', off: deOutro(d.metaSrc[x.id]) ? 'Você já tem' : '' }));
      case 'invocacao': return D.INVOCACOES.map(x => {
        const pr = x.pr || {}; let off = '';
        if (pr.nivel && (s.clsNivel || 0) < pr.nivel) off = 'Requer Bruxo nível ' + pr.nivel;
        else if (pr.pacto && !d.invSrc[pr.pacto]) off = 'Requer ' + D.INV[pr.pacto].n;
        else if (pr.invoc && !deOutro(d.invSrc[pr.invoc])) off = 'Requer ' + D.INV[pr.invoc].n;
        else if (!x.rep && deOutro(d.invSrc[x.id])) off = 'Você já tem';
        return { id: x.id, n: x.n, d: x.d, extra: pr.truque ? 'precisa de um truque de Bruxo que cause dano' : '', off };
      });
      case 'talentoOrigem': return D.TALENTOS.filter(t => t.cat === 'origem').map(t => ({ id: t.id, n: t.n, d: t.d, off: jaTem(t) }));
      case 'estilo': return D.TALENTOS.filter(t => t.cat === 'estilo' && (!t.so || t.so === s.cls)).map(t => ({ id: t.id, n: t.n, d: t.d, off: jaTem(t) }));
      case 'talento': case 'dadiva': {
        const cats = def.tipo === 'dadiva' ? ['dadiva', 'geral', 'origem'] : ['geral', 'origem'];
        const nomes = { dadiva: 'Dádivas épicas', geral: 'Talentos gerais', origem: 'Talentos de origem' };
        const r = [];
        cats.forEach(cat => D.TALENTOS.filter(t => t.cat === cat).forEach(t => r.push({ id: t.id, n: t.n, d: t.d, grupo: nomes[cat], tal: t,
          off: jaTem(t) || D.preReqTalento(t, d, k, s.nivel || d.nivel) })));
        return r;
      }
      case 'magia': {
        const nv = nivelMagias(def, d);
        return D.MAGIAS.filter(m => nv.includes(m.nv) && (!def.listas || m.listas.some(l => def.listas.includes(l))) &&
          (!def.escolas || def.escolas.includes(m.esc)) && (!def.ritual || m.rit)).map(m => ({ id: m.id, n: m.n, mag: m }));
      }
    }
    return [];
  };

  /* Está completa? Devolve { ok, falta, conflito } */
  D.estadoEscolha = function (p, s, d) {
    const def = s.def, v = p.esc[s.key];
    if (def.tipo === 'talento' || def.tipo === 'dadiva') {
      const id = D.idTalento(v), t = D.TAL[id];
      if (!t) return { ok: false, falta: 1, txt: 'Escolha um talento' };
      const op = D.opcoes(p, s, d).find(o => o.id === id);
      if (op && op.off) return { ok: false, falta: 0, conflito: [t.n + ': ' + op.off] };
      if (t.asi) {
        const vals = Object.values(v.asi || {});
        const soma = vals.reduce((a, b) => a + b, 0);
        if (soma !== 2) return { ok: false, falta: 1, txt: 'Distribua os +2 de atributo' };
      } else if (t.atr && t.atr.length > 1 && !t.atr.includes(v.atr)) return { ok: false, falta: 1, txt: 'Escolha o atributo que sobe' };
      return { ok: true, falta: 0 };
    }
    const ops = D.opcoes(p, s, d);
    const conflito = arr(v).map(x => ops.find(o => o.id === x)).filter(o => !o || o.off).map(o => (o ? o.n + ' (' + o.off + ')' : 'opção inválida'));
    if (!D.multipla(def)) return { ok: !!v && !conflito.length, falta: v ? 0 : 1, conflito };
    const qtd = D.qtdDe(def, d), n = arr(v).length;
    return { ok: n === qtd && !conflito.length, falta: Math.max(0, qtd - n), excesso: n > qtd, conflito };
  };

  /* Nome legível de um valor escolhido. */
  D.nomeOpcao = function (def, id) {
    switch (def.tipo) {
      case 'opcao': { const o = def.opcoes.find(x => x.id === id); return o ? o.n : String(id); }
      case 'subclasse': { const x = D.SUB[def.cls][id]; return x ? x.n : String(id); }
      case 'pericia': case 'especializacao': case 'pericOuEsp': return D.PER[id] ? D.PER[id].n : String(id);
      case 'ferramenta': return D.FERR[id] ? D.FERR[id].n : String(id);
      case 'pericOuFerr': { const [t, x] = String(id).split(':'); return t === 'p' ? (D.PER[x] || {}).n || x : (D.FERR[x] || {}).n || x; }
      case 'maestria': return D.ARMAS[id] ? D.ARMAS[id].n : String(id);
      case 'manobra': return (D.MAN[id] || {}).n || String(id);
      case 'metamagia': return (D.META[id] || {}).n || String(id);
      case 'invocacao': return (D.INV[id] || {}).n || String(id);
      case 'magia': return (D.MAG[id] || {}).n || String(id);
      case 'idioma': return String(id);
      default: return (D.TAL[D.idTalento(id)] || {}).n || String(id);
    }
  };
  D.textoValor = function (def, v) {
    if (v == null || v === '') return '';
    if (def.tipo === 'talento' || def.tipo === 'dadiva') {
      const t = D.TAL[D.idTalento(v)]; if (!t) return '';
      if (t.asi && v.asi) return t.n + ' (' + Object.keys(v.asi).map(a => D.ATRN[a].a + ' +' + v.asi[a]).join(', ') + ')';
      if (v.atr && D.ATRN[v.atr]) return t.n + ' (' + D.ATRN[v.atr].a + ' +1)';
      return t.n;
    }
    return arr(v).map(x => D.nomeOpcao(def, x)).join(', ');
  };

  /* ---------- cálculo da ficha ---------- */
  const maxDado = s => { const m = /d(\d+)/.exec(s || ''); return m ? +m[1] : 0; };
  D.fmtDano = (dado, mod) => (mod ? dado + (mod > 0 ? ' + ' + mod : ' − ' + Math.abs(mod)) : dado);
  D.nivelConjDe = e => (e.tipo === 'completo' ? e.n : e.tipo === 'meio' ? Math.ceil(e.n / 2) : e.tipo === 'terco' ? Math.ceil(e.n / 3) : 0);

  D.derivar = function (p) {
    const nivel = (p.niveis || []).length;
    const d = {
      nivel, bp: D.bp(nivel || 1), cls: {}, classes: [], subs: {},
      atr: {}, mod: {}, atrPorSrc: {}, incs: [],
      salvSrc: {}, salvNome: {}, efNome: {}, perSrc: {}, espSrc: {}, ferrSrc: {}, maestriaSrc: {}, talSrc: {}, manSrc: {}, metaSrc: {}, invSrc: {},
      idiomas: [{ n: 'Comum', src: 'base' }], armas: new Set(), treino: new Set(), res: [],
      tracos: [], carac: [], talentos: [], magiasExtra: [], pendOuEsp: [],
      ef: { iniciativaProf: 0, iniciativaSab: 0, todasPericias: 0, pvSub: 0, segredos: 0, pvNivel: 0, pvFixo: 0, desloc: 0,
        ataqueDist: 0, caArmadura: 0, desMedia: 0, desarmado: [], visao: 0, caBase: [], truqueExtra: {} }
    };
    const add = (map, id, src) => { (map[id] = map[id] || []).push(src); };
    const esp = D.ESP[p.especie], ant = D.ANT[p.antecedente];

    (p.niveis || []).forEach(nv => { if (D.CLS[nv.c]) d.cls[nv.c] = (d.cls[nv.c] || 0) + 1; });
    const ordem = [];
    (p.niveis || []).forEach(nv => { if (D.CLS[nv.c] && !ordem.includes(nv.c)) ordem.push(nv.c); });
    d.classes = ordem.map(id => {
      const c = D.CLS[id], n = d.cls[id], sid = p.esc[id + '.sub'];
      return { id, c, n, s: n >= 3 && sid ? D.SUB[id][sid] || null : null };
    });
    d.classes.forEach(x => { d.subs[x.id] = x.s; });
    d.primeira = d.classes.length ? d.classes[0].c : null;

    /* proficiência em TR: guarda a origem (chave) e o nome legível de quem deu */
    const addSalv = (a, src, nome) => { add(d.salvSrc, a, src); add(d.salvNome, a, nome || src); };
    function aplicarEf(ef, src, val, cls, nome) {
      if (!ef) return;
      arr(ef.armas).forEach(a => d.armas.add(a));
      arr(ef.treino).forEach(t => d.treino.add(t));
      arr(ef.pericias).forEach(id => add(d.perSrc, id, src));
      arr(ef.ferr).forEach(id => add(d.ferrSrc, id, src));
      arr(ef.salv).forEach(a => addSalv(a, src, nome));
      if (ef.todasSalv) ATRS.forEach(a => addSalv(a, src, nome));
      if (ef.salvaAtr && val && val.atr) addSalv(val.atr, src, nome);
      ['iniciativaProf', 'iniciativaSab', 'todasPericias', 'pvSub', 'segredos'].forEach(x => { if (ef[x]) { d.ef[x] = 1; d.efNome[x] = nome || src; } });
      ['pvNivel', 'pvFixo', 'desloc', 'ataqueDist', 'caArmadura', 'visao'].forEach(x => { if (ef[x]) d.ef[x] += ef[x]; });
      if (ef.desMedia) d.ef.desMedia = Math.max(d.ef.desMedia, ef.desMedia);
      if (ef.desarmado) d.ef.desarmado.push(ef.desarmado);
      if (ef.caBase) d.ef.caBase.push(ef.caBase);
      if (ef.truqueExtra && cls) d.ef.truqueExtra[cls] = (d.ef.truqueExtra[cls] || 0) + ef.truqueExtra;
      if (ef.atr) d.incs.push({ src, atr: ef.atr, max: ef.max || 20 });
    }
    function aplicarTalento(key, id, v, fonte, cls) {
      const t = D.TAL[id]; if (!t) return;
      add(d.talSrc, id, key);
      const val = v && typeof v === 'object' ? v : { id };
      d.talentos.push({ id, n: t.n, d: t.d, cat: t.cat, fonte, key, val });
      if (t.asi) { if (val.asi) d.incs.push({ src: key, atr: val.asi, max: 20 }); }
      else if (t.atr) {
        const a = t.atr.length === 1 ? t.atr[0] : val.atr;
        if (a && t.atr.includes(a)) d.incs.push({ src: key, atr: { [a]: 1 }, max: t.max || 20 });
      }
      aplicarEf(t.ef, key, val, cls, t.n);
      if (t.magias) {
        const a = t.atr && t.atr.length === 1 ? t.atr[0] : val.atr;
        d.magiasExtra.push({ fonte: t.n, key, ids: t.magias.slice(), atr: ['int', 'sab', 'car'].includes(a) ? a : null, livre: 1 });
      }
    }
    function atrPara(s) {
      if (s.def.atrFixo) return s.def.atrFixo;
      const pref = s.key.slice(0, s.key.lastIndexOf('.'));
      const ac = p.esc[pref + '.atrConj']; if (ac) return ac;
      if (s.pai) { const pv = p.esc[s.pai]; if (pv && pv.atr) return pv.atr; }
      if (s.cls) { const c = D.CLS[s.cls]; if (c.conj) return c.conj.atr; const sb = d.subs[s.cls]; if (sb && sb.conj) return sb.conj.atr; }
      return null;
    }

    /* espécie */
    if (esp) {
      esp.tracos.forEach(t => d.tracos.push({ n: t.n, d: t.d, fonte: esp.n }));
      arr(esp.res).forEach(r => d.res.push({ t: r, fonte: esp.n }));
    }
    /* antecedente */
    if (ant) {
      ant.pericias.forEach(id => add(d.perSrc, id, 'ant'));
      if (ant.ferr && ant.ferr[0] !== '?') add(d.ferrSrc, ant.ferr, 'ant');
      aplicarTalento('ant.tal', ant.talento, { id: ant.talento }, ant.n + ' (antecedente)');
    }
    /* classes, nível a nível */
    const cont = {};
    (p.niveis || []).forEach((nv, i) => {
      const c = D.CLS[nv.c]; if (!c) return;
      const n = cont[c.id] = (cont[c.id] || 0) + 1;
      if (n === 1) {
        if (i === 0) {
          c.salv.forEach(a => addSalv(a, c.id, c.n + ' (classe inicial)'));
          c.armas.forEach(a => d.armas.add(a));
          c.treino.forEach(t => d.treino.add(t));
          arr(c.ferrFixas).forEach(f => add(d.ferrSrc, f, c.id));
        } else {
          const m = c.multi || {};
          arr(m.armas).forEach(a => d.armas.add(a));
          arr(m.treino).forEach(t => d.treino.add(t));
          if (Array.isArray(m.ferr)) m.ferr.forEach(f => add(d.ferrSrc, f, c.id));
        }
        if (c.id === 'ladino') d.idiomas.push({ n: 'Gíria de Ladrão', src: c.id });
        if (c.id === 'druida') d.idiomas.push({ n: 'Druídico', src: c.id });
      }
      (c.niv[n] || []).forEach(f => {
        if (!f.n) return;
        d.carac.push({ n: f.n, d: f.d, fonte: c.n, cls: c.id, nivel: n, f, key: c.id + '.' + n, ehSub: !!f.sub });
        aplicarEf(f.ef, c.id + '.' + n, null, c.id, f.n);
      });
      const s = d.subs[c.id];
      if (s && n >= 3 && s.niv[n]) s.niv[n].forEach(f => {
        d.carac.push({ n: f.n, d: f.d, fonte: s.n, cls: c.id, nivel: n, f, key: c.id + '.' + s.id + '.' + n, subId: s.id });
        aplicarEf(f.ef, c.id + '.' + s.id + '.' + n, null, c.id, f.n);
      });
    });

    /* escolhas feitas */
    const slots = D.escolhas(p);
    slots.forEach(s => {
      const v = p.esc[s.key], def = s.def, k = s.key;
      if (v == null || v === '') return;
      switch (def.tipo) {
        case 'pericia': arr(v).forEach(id => { if (D.PER[id]) add(d.perSrc, id, k); }); break;
        case 'especializacao': arr(v).forEach(id => { if (D.PER[id]) add(d.espSrc, id, k); }); break;
        case 'ferramenta': arr(v).forEach(id => { if (D.FERR[id]) add(d.ferrSrc, id, k); }); break;
        case 'pericOuFerr': arr(v).forEach(x => {
          const [t, id] = String(x).split(':');
          if (t === 'p' && D.PER[id]) add(d.perSrc, id, k);
          if (t === 'f' && D.FERR[id]) add(d.ferrSrc, id, k);
        }); break;
        case 'pericOuEsp': arr(v).forEach(id => { if (D.PER[id]) d.pendOuEsp.push([id, k]); }); break;
        case 'idioma': arr(v).forEach(n => d.idiomas.push({ n: String(n), src: k })); break;
        case 'maestria': arr(v).forEach(id => { if (D.ARMAS[id]) add(d.maestriaSrc, id, k); }); break;
        case 'manobra': arr(v).forEach(id => { if (D.MAN[id]) add(d.manSrc, id, k); }); break;
        case 'metamagia': arr(v).forEach(id => { if (D.META[id]) add(d.metaSrc, id, k); }); break;
        case 'invocacao': arr(v).forEach(id => {
          const iv = D.INV[id]; if (!iv) return;
          add(d.invSrc, id, k);
          if (iv.magias) d.magiasExtra.push({ fonte: iv.n, key: k, ids: iv.magias.slice(), atr: 'car', livre: 1, nota: 'à vontade, sem espaço' });
        }); break;
        case 'opcao': arr(v).forEach(id => {
          const o = def.opcoes.find(x => x.id === id); if (!o) return;
          aplicarEf(o.ef, k, null, s.cls, o.n);
          if (o.res) d.res.push({ t: o.res, fonte: s.fonte });
          if (o.dano) d.res.push({ t: o.dano, fonte: s.fonte });
        }); break;
        case 'talento': case 'dadiva': case 'talentoOrigem': case 'estilo':
          aplicarTalento(k, D.idTalento(v), v, s.cls ? D.CLS[s.cls].n + ' ' + s.clsNivel : s.fonte, s.cls); break;
        case 'magia': {
          const ids = arr(v).filter(id => D.MAG[id]);
          if (ids.length) d.magiasExtra.push({ fonte: s.fonte, key: k, ids, atr: atrPara(s), livre: def.livre, ritual: def.ritual, grimorio: def.grimorio, cls: s.cls });
          break;
        }
      }
    });

    /* atributos */
    ATRS.forEach(a => { d.atr[a] = (+(p.base || {})[a] || 8) + (+(p.bonusAnt || {})[a] || 0); });
    d.atrBase = Object.assign({}, d.atr);
    d.incs.forEach(inc => Object.keys(inc.atr).forEach(a => {
      if (!(a in d.atr)) return;
      const antes = d.atr[a];
      const depois = Math.max(antes, Math.min(antes + (+inc.atr[a] || 0), inc.max));
      d.atr[a] = depois;
      const r = d.atrPorSrc[inc.src] = d.atrPorSrc[inc.src] || {};
      r[a] = (r[a] || 0) + (depois - antes);
    }));
    ATRS.forEach(a => { d.mod[a] = D.mod(d.atr[a]); });

    /* testes de resistência (TR) = mod. do atributo + BP (se proficiente) + Aura de Proteção do Paladino */
    const aura = (d.cls.paladino || 0) >= 6 ? Math.max(1, d.mod.car) : 0;
    d.salvAura = aura;
    d.salv = {};
    ATRS.forEach(a => {
      const fontes = (d.salvNome[a] || []).filter((x, i, l) => x && l.indexOf(x) === i);
      const prof = (d.salvSrc[a] || []).length > 0;
      d.salv[a] = { prof, mod: d.mod[a], bp: prof ? d.bp : 0, outros: aura, v: d.mod[a] + (prof ? d.bp : 0) + aura, fontes };
    });
    /* vantagens e regras especiais em TR (Livro do Jogador 2024) */
    d.trNotas = [];
    const notaTR = (n, txt, atr) => d.trNotas.push({ n, txt, atr: atr || null });
    const nc_ = id => d.cls[id] || 0;
    if (aura) notaTR('Aura de Proteção', 'você (e aliados a ' + (nc_('paladino') >= 18 ? '9' : '3') + ' m) soma ' + D.sinal(aura) + ' em todos os TR, enquanto não estiver Incapacitado. Já está somado acima.');
    if (nc_('barbaro') >= 1) notaTR('Fúria', 'vantagem em TR de Força enquanto estiver em Fúria.', ['for']);
    if (nc_('barbaro') >= 2) notaTR('Sentido de Perigo', 'vantagem em TR de Destreza, se não estiver Incapacitado.', ['des']);
    if (nc_('barbaro') >= 18) notaTR('Força Indomável', 'se o total de um TR de Força ficar abaixo do seu valor de Força, use o valor de Força.', ['for']);
    if (nc_('monge') >= 7 || nc_('ladino') >= 7) notaTR('Evasão', 'num TR de Destreza para sofrer metade do dano: passou, nenhum dano; falhou, metade.', ['des']);
    if (nc_('guerreiro') >= 9) notaTR('Indomável', 'ao falhar num TR, role de novo somando seu nível de Guerreiro (+' + nc_('guerreiro') + ').');
    if (nc_('monge') >= 14) notaTR('Sobrevivente Disciplinado', 'ao falhar num TR, gaste 1 ponto de Foco para rolar de novo.');
    if (d.subs.mago && d.subs.mago.id === 'abjurador' && nc_('mago') >= 14) notaTR('Resistência a Magia', 'vantagem em TR contra magias.');
    if (nc_('bardo') >= 7) notaTR('Contrafeitiço', 'quando você ou alguém a 9 m falha num TR contra Enfeitiçado ou Amedrontado, use a reação para rolar de novo com vantagem.');
    if (p.especie === 'anao') notaTR('Resiliência Anã', 'vantagem em TR para evitar ou encerrar a condição Envenenado.');
    if (p.especie === 'elfo') notaTR('Ancestralidade Feérica', 'vantagem em TR para evitar ou encerrar a condição Enfeitiçado.');
    if (p.especie === 'gnomo') notaTR('Esperteza Gnômica', 'vantagem em TR de Inteligência, Sabedoria e Carisma.', ['int', 'sab', 'car']);
    if (p.especie === 'halfling') { notaTR('Bravura', 'vantagem em TR para evitar ou encerrar a condição Amedrontado.'); notaTR('Sorte', 'tirou 1 no d20? Role de novo e use o novo resultado.'); }
    if (d.talSrc['conjurador-guerra']) notaTR('Conjurador de Guerra', 'vantagem em TR de Constituição para manter a Concentração.', ['con']);
    if (d.talSrc['matador-magos']) notaTR('Matador de Magos', 'uma vez por descanso curto ou longo, transforme uma falha num TR de Int, Sab ou Car em sucesso.', ['int', 'sab', 'car']);
    if (d.talSrc.sortudo) notaTR('Sortudo', 'gaste um Ponto de Sorte para ter vantagem num TR.');
    if (d.talSrc.duravel) notaTR('Durável', 'vantagem nos TR contra a morte.');

    /* perícias */
    d.pendOuEsp.forEach(([id, k]) => { if ((d.perSrc[id] || []).length) add(d.espSrc, id, k); else add(d.perSrc, id, k); });
    const pau = (d.cls.bardo || 0) >= 2;
    d.pau = pau;
    d.pericias = D.PERICIAS.map(x => {
      const prof = !!(d.ef.todasPericias || (d.perSrc[x.id] || []).length);
      const espec = prof && (d.espSrc[x.id] || []).length > 0;
      const bonus = espec ? 2 * d.bp : prof ? d.bp : pau ? Math.floor(d.bp / 2) : 0;
      return { id: x.id, n: x.n, atr: x.atr, prof, esp: espec, meio: !prof && pau, v: d.mod[x.atr] + bonus };
    });
    d.per = {}; d.pericias.forEach(x => { d.per[x.id] = x; });
    d.percPassiva = 10 + d.per.perc.v;

    /* conjuração por classe */
    d.conj = [];
    d.classes.forEach(x => {
      const cj = x.c.conj || (x.s && x.s.conj);
      if (!cj) {
        if (x.s && x.s.magias) {
          const ids = [];
          Object.keys(x.s.magias).forEach(lv => { if (x.n >= +lv) ids.push(...x.s.magias[lv]); });
          if (ids.length) d.magiasExtra.push({ fonte: x.s.n, key: x.id + '.' + x.s.id, ids, atr: ATR_SUB_SEM_CONJ[x.id] || null, nota: x.s.magiasNota || '', cls: x.id });
        }
        return;
      }
      const n = x.n, atr = cj.atr, mod = d.mod[atr];
      const e = { cls: x.id, nome: x.c.conj ? x.c.n : x.c.n + ' · ' + x.s.n, n, atr, mod, cd: 8 + mod + d.bp, atq: mod + d.bp, tipo: cj.tipo };
      e.nc = D.nivelConjDe(e);
      e.maxNv = cj.tipo === 'pacto' ? D.PACTO[n][1] : (D.SLOTS[e.nc] || []).length;
      e.truques = cj.truques ? cj.truques[n - 1] + (d.ef.truqueExtra[x.id] || 0) : 0;
      e.prep = cj.prep[n - 1];
      e.listas = [cj.lista];
      if (x.id === 'bardo' && d.ef.segredos) e.listas.push('c', 'd', 'm');
      e.grimorio = !!cj.grimorio; e.grimMax = cj.grimorio ? 6 + 2 * (n - 1) : 0;
      e.troca = cj.troca; e.foco = cj.foco;
      e.sempre = [];
      const sempre = (mapa, nota) => Object.keys(mapa || {}).forEach(lv => { if (n >= +lv) mapa[lv].forEach(id => { if (D.MAG[id] && !e.sempre.some(z => z.id === id)) e.sempre.push({ id, nota: nota || '' }); }); });
      sempre(x.c.magiasSempre);
      if (x.s) {
        sempre(x.s.magias, x.s.magiasNota);
        if (x.s.magiasOp) { const esc = p.esc[x.s.magiasOp.k]; sempre(esc && x.s.magiasOp.mapa[esc]); }
      }
      d.conj.push(e);
    });
    const normais = d.conj.filter(e => e.tipo !== 'pacto');
    let nc = 0;
    if (normais.length === 1) nc = normais[0].nc;
    else normais.forEach(e => { nc += e.tipo === 'completo' ? e.n : e.tipo === 'meio' ? Math.ceil(e.n / 2) : Math.floor(e.n / 3); });
    d.nivelConj = nc;
    d.slots = nc > 0 ? D.SLOTS[Math.min(20, nc)].slice() : [];
    const pac = d.conj.find(e => e.tipo === 'pacto');
    d.pacto = pac ? { qtd: D.PACTO[pac.n][0], nv: D.PACTO[pac.n][1] } : null;
    d.slotMax = Math.max(d.slots.length, d.pacto ? d.pacto.nv : 0);
    d.temConj = d.conj.length > 0;
    d.escolhasLista = slots;

    /* magias da espécie (pelo nível do personagem) */
    if (esp) {
      const atr = esp.atrMagia || p.esc['esp.atrConj'] || null, ids = [], nvl = Math.max(1, nivel);
      Object.keys(esp.magias || {}).forEach(lv => { if (nvl >= +lv) ids.push(...esp.magias[lv]); });
      if (esp.magiasOp) {
        const v = p.esc['esp.' + esp.magiasOp.k], m = v && esp.magiasOp.mapa[v];
        if (m) Object.keys(m).forEach(lv => { if (nvl >= +lv) ids.push(...m[lv]); });
      }
      if (ids.length) d.magiasExtra.unshift({ fonte: esp.n, key: 'esp', ids: ids.filter(id => D.MAG[id]), atr, livre: 1 });
    }
    d.magiasExtra.forEach(g => {
      g.mod = g.atr ? d.mod[g.atr] : null;
      g.cd = g.atr ? 8 + d.mod[g.atr] + d.bp : null;
      g.atq = g.atr ? d.mod[g.atr] + d.bp : null;
    });

    /* PV */
    let pv = 0;
    (p.niveis || []).forEach((nv, i) => {
      const c = D.CLS[nv.c]; if (!c) return;
      const v = i === 0 ? c.dv : (+nv.pv || c.dv / 2 + 1);
      pv += Math.max(1, v + d.mod.con);
    });
    const sorc = d.cls.feiticeiro || 0;
    pv += nivel * (d.ef.pvNivel + ((esp && esp.pvNivel) || 0)) + d.ef.pvFixo + (d.ef.pvSub && sorc >= 3 ? sorc : 0);
    d.pvMax = nivel ? Math.max(1, pv) : 0;
    d.dadosVida = d.classes.map(x => x.n + 'd' + x.c.dv);

    /* CA */
    const veste = p.veste || {};
    const arm = D.ARMADURAS[veste.arm] && D.ARMADURAS[veste.arm].t !== 'escudo' ? D.ARMADURAS[veste.arm] : null;
    const escudo = !!veste.esc;                          // empunhando escudo (com ou sem treino)
    const escudoOk = escudo && d.treino.has('escudo');   // regra 2024: sem treino, o escudo não soma na CA
    let ca, caDet;
    if (arm) {
      let lim = arm.des;
      if (arm.t === 'media' && d.ef.desMedia) lim = Math.max(lim, d.ef.desMedia);
      const dx = Math.min(d.mod.des, lim);
      ca = arm.ca + dx + d.ef.caArmadura;
      caDet = arm.n + ' (' + arm.ca + (arm.des ? ' + Des' + (arm.des < 99 ? ' até ' + lim : '') : '') + ')' + (d.ef.caArmadura ? ' + estilo Defesa' : '');
    } else {
      const ops = [{ v: 10 + d.mod.des, n: 'Sem armadura (10 + Des)' }];
      if (d.cls.barbaro) ops.push({ v: 10 + d.mod.des + d.mod.con, n: 'Defesa sem Armadura (10 + Des + Con)' });
      if (d.cls.monge && !escudo) ops.push({ v: 10 + d.mod.des + d.mod.sab, n: 'Defesa sem Armadura (10 + Des + Sab)' });
      if (d.ef.caBase.includes('danca') && !escudo) ops.push({ v: 10 + d.mod.des + d.mod.car, n: 'Passos Deslumbrantes (10 + Des + Car)' });
      if (d.ef.caBase.includes('draconica')) ops.push({ v: 10 + d.mod.des + d.mod.car, n: 'Resiliência Dracônica (10 + Des + Car)' });
      ops.sort((a, b) => b.v - a.v);
      ca = ops[0].v; caDet = ops[0].n;
    }
    if (escudoOk) { ca += 2; caDet += ' + Escudo (2)'; }
    d.ca = ca; d.caDet = caDet; d.armadura = arm; d.escudo = escudo; d.escudoOk = escudoOk;
    d.armSemTreino = !!(arm && !d.treino.has(arm.t));
    d.furtDesv = !!(arm && arm.furt);
    d.avisos = [];
    if (d.armSemTreino) {
      d.avisos.push('Sem treino com ' + arm.n + ': desvantagem em testes, TR e ataques de Força e Destreza, e você não pode conjurar magias.');
      notaTR('Armadura sem treino', 'desvantagem em TR de Força e Destreza enquanto usar ' + arm.n + '.', ['for', 'des']);
    }
    if (escudo && !escudoOk) d.avisos.push('Sem treino com escudos: o escudo não soma +2 na CA.');
    if (arm && arm.for && d.atr.for < arm.for) d.avisos.push(arm.n + ' exige Força ' + arm.for + ': seu deslocamento cai 3 m.');

    /* iniciativa (teste de Destreza; Pau para Toda Obra não conta: não usa perícia), deslocamento, visão */
    d.iniDet = [{ n: 'Destreza', v: d.mod.des }];
    if (d.ef.iniciativaProf) d.iniDet.push({ n: (d.efNome.iniciativaProf || 'Alerta') + ' (BP)', v: d.bp });
    if (d.ef.iniciativaSab) d.iniDet.push({ n: (d.efNome.iniciativaSab || 'Emboscador Terrível') + ' (Sab)', v: d.mod.sab });
    d.iniciativa = d.iniDet.reduce((s, x) => s + x.v, 0);
    d.iniVant = [];
    if (nc_('barbaro') >= 7) d.iniVant.push('Instinto Selvagem');
    if (d.subs.guerreiro && d.subs.guerreiro.id === 'campeao') d.iniVant.push('Atleta Notável');
    if (d.subs.ladino && d.subs.ladino.id === 'assassino') d.iniVant.push('Assassinar');
    let desloc = esp ? esp.desloc : 9;
    if (p.especie === 'elfo' && p.esc['esp.linhagem'] === 'silvestre') desloc = 10.5;
    desloc += d.ef.desloc;
    if ((d.cls.barbaro || 0) >= 5 && !(arm && arm.t === 'pesada')) desloc += 3;
    const mg = d.cls.monge || 0;
    if (mg >= 2 && !arm && !escudo) desloc += mg < 6 ? 3 : mg < 10 ? 4.5 : mg < 14 ? 6 : mg < 18 ? 7.5 : 9;
    if (arm && arm.for && d.atr.for < arm.for) desloc -= 3;
    d.desloc = desloc;
    let visao = (esp && esp.visao) || 0;
    if (p.especie === 'elfo' && p.esc['esp.linhagem'] === 'drow') visao = 36;
    if (d.ef.visao) visao += d.ef.visao;
    d.visao = visao;
    d.tamanho = esp ? (p.esc['esp.tamanho'] === 'pequeno' ? 'Pequeno' : p.esc['esp.tamanho'] === 'medio' ? 'Médio' : esp.tam) : '';

    /* armas e ataques */
    d.profArma = w => d.armas.has(w.c) || (w.c === 'marcial' && ((d.armas.has('marcial-leve') && w.p.includes('leve')) ||
      (d.armas.has('marcial-ladino') && (w.p.includes('leve') || w.p.includes('acuidade')))));
    d.ataques = [];
    /* Artes Marciais só valem sem armadura e sem escudo; armas de Monge = simples corpo a corpo e marciais corpo a corpo Leves */
    const mgOk = mg > 0 && !arm && !escudo;
    const dadoMonge = mgOk ? '1d' + (mg < 5 ? 6 : mg < 11 ? 8 : mg < 17 ? 10 : 12) : null;
    const tem = id => !!d.talSrc[id];
    const furia = nc_('barbaro') ? (nc_('barbaro') < 9 ? 2 : nc_('barbaro') < 16 ? 3 : 4) : 0;
    const furtivo = nc_('ladino') ? Math.ceil(nc_('ladino') / 2) : 0;
    const camp = d.subs.guerreiro && d.subs.guerreiro.id === 'campeao' ? (nc_('guerreiro') >= 15 ? '18–20' : '19–20') : '';
    /* observações que não dá para somar sempre (dependem da situação), mostradas junto do ataque */
    const notasComuns = (atr, corpo) => {
      const n = [];
      if (d.armSemTreino && (atr === 'for' || atr === 'des')) n.push('Desvantagem: armadura sem treino.');
      if (furia && atr === 'for') n.push('Em Fúria: +' + furia + ' de dano.');
      if (camp) n.push('Crítico com ' + camp + ' (Campeão).');
      if (corpo && nc_('paladino') >= 11) n.push('+1d8 de dano radiante (Golpes Radiantes).');
      return n;
    };
    const vistas = new Set();
    (p.inv || []).forEach(it => {
      if (it.k !== 'a' || !D.ARMAS[it.id] || vistas.has(it.id)) return;
      vistas.add(it.id);
      const w = D.ARMAS[it.id], tem_ = x => w.p.includes(x);
      const armaMonge = mgOk && w.tipo === 'cac' && (w.c === 'simples' || (w.c === 'marcial' && tem_('leve')));
      let atr = w.tipo === 'dist' ? 'des' : 'for';
      if (tem_('acuidade') || armaMonge) atr = d.mod.des > d.mod.for ? 'des' : 'for';
      const prof = d.profArma(w), m = d.mod[atr];
      let dado = w.dano;
      if (armaMonge && maxDado(dadoMonge) > maxDado(dado)) dado = dadoMonge;
      const mae = d.maestriaSrc[it.id] && prof ? D.MAESTRIAS[w.m] : null;
      const notas = [];
      if (!prof) notas.push('Sem proficiência: o BP não entra no ataque' + (d.maestriaSrc[it.id] ? ' e a maestria não funciona.' : '.'));
      if (tem_('pesada') && (w.tipo === 'cac' ? d.atr.for < 13 : d.atr.des < 13)) notas.push('Desvantagem: arma Pesada exige ' + (w.tipo === 'cac' ? 'Força' : 'Destreza') + ' 13.');
      notas.push(...notasComuns(atr, w.tipo === 'cac'));
      if (armaMonge) notas.push('Arma de Monge: usa Des e o dado de Artes Marciais, se forem melhores.');
      if (tem('estilo-duelismo') && w.tipo === 'cac' && !tem_('duas-maos')) notas.push('+2 de dano se for sua única arma, em uma mão (Duelismo).');
      if (tem('estilo-armas-grandes') && w.tipo === 'cac' && (tem_('duas-maos') || tem_('versatil'))) notas.push('Com as duas mãos: 1 e 2 nos dados de dano contam como 3 (Armas Grandes).');
      if (tem('estilo-arremesso') && tem_('arremesso')) notas.push('+2 de dano quando arremessada (Combate com Arremesso).');
      if (tem('estilo-duas-armas') && tem_('leve')) notas.push('Ataque extra da propriedade Leve soma o modificador ao dano (Duas Armas).');
      if (tem('mestre-armas-grandes') && tem_('pesada')) notas.push('Na ação de Ataque: +' + d.bp + ' de dano (Mestre de Armas Grandes).');
      if (furtivo && (tem_('acuidade') || w.tipo === 'dist')) notas.push('Ataque Furtivo: +' + furtivo + 'd6 uma vez por turno (com vantagem, ou aliado ao lado do alvo).');
      d.ataques.push({ n: w.n, id: it.id, atr, prof, mod: m, bp: prof ? d.bp : 0, extra: w.tipo === 'dist' ? d.ef.ataqueDist : 0,
        atq: m + (prof ? d.bp : 0) + (w.tipo === 'dist' ? d.ef.ataqueDist : 0),
        dano: D.fmtDano(dado, m), tipo: w.dt, v: w.v ? D.fmtDano(w.v, m) : '', alc: w.alc || (tem_('alcance') ? '3 m' : '1,5 m'),
        props: w.p.map(x => (D.PROPRIEDADES[x] || [x])[0]), maestria: mae, notas });
    });
    let du = null;
    d.ef.desarmado.forEach(x => { if (!du || maxDado(x) > maxDado(du)) du = x; });
    if (dadoMonge && (!du || maxDado(dadoMonge) > maxDado(du))) du = dadoMonge;
    const atrU = mgOk && d.mod.des > d.mod.for ? 'des' : 'for', mu = d.mod[atrU];
    const notasU = notasComuns(atrU, true);
    if (tem('estilo-desarmado')) notasU.push('Combate Desarmado: 1d8 em vez de 1d6 se não estiver empunhando armas nem escudo.');
    if (mg && !mgOk) notasU.push('Artes Marciais desligadas: você está de armadura ou escudo.');
    d.ataques.push({ n: 'Ataque Desarmado', atr: atrU, prof: true, mod: mu, bp: d.bp, extra: 0, atq: mu + d.bp,
      dano: du ? D.fmtDano(du, mu) : String(Math.max(0, 1 + mu)), tipo: 'concussão', alc: '1,5 m', props: [], maestria: null, notas: notasU });
    d.mgOk = mgOk;

    /* recursos de classe */
    d.recursos = [];
    d.classes.forEach(x => {
      try {
        if (x.c.rec) x.c.rec(x.n, d.mod).forEach(r => d.recursos.push(Object.assign({ fonte: x.c.n }, r)));
        if (x.s && x.s.rec) x.s.rec(x.n, d.mod).forEach(r => d.recursos.push(Object.assign({ fonte: x.s.n }, r)));
      } catch (e) { /* tabela de recurso com erro não pode derrubar a ficha */ }
    });

    /* listas prontas para exibir */
    d.ferramentas = Object.keys(d.ferrSrc).filter(id => D.FERR[id]).map(id => D.FERR[id].n);
    d.maestrias = Object.keys(d.maestriaSrc);
    d.manobras = Object.keys(d.manSrc);
    d.metamagias = Object.keys(d.metaSrc);
    d.invocacoes = Object.keys(d.invSrc);
    const vistosIdi = new Set();
    d.idiomas = d.idiomas.filter(x => (vistosIdi.has(x.n) ? false : (vistosIdi.add(x.n), true)));

    /* pendências */
    d.pend = [];
    slots.forEach(s => { const st = D.estadoEscolha(p, s, d); if (!st.ok) d.pend.push({ s, st }); });
    d.conj.forEach(e => { e.estado = D.estadoMagias(p, e); if (!e.estado.ok) d.pend.push({ magia: e.cls, st: e.estado, e }); });
    return d;
  };

  /* Contagem das magias escolhidas de uma classe. */
  D.estadoMagias = function (p, e) {
    const m = (p.magias || {})[e.cls] || {};
    const so = (l, f) => arr(l).filter(id => D.MAG[id] && f(D.MAG[id]));
    const r = {
      truques: so(m.truques, x => x.nv === 0).length, truquesMax: e.truques,
      prep: so(m.prep, x => x.nv > 0).length, prepMax: e.prep,
      grim: so(m.grim, x => x.nv > 0).length, grimMax: e.grimMax
    };
    r.falta = Math.max(0, r.truquesMax - r.truques) + Math.max(0, r.prepMax - r.prep) + (e.grimorio ? Math.max(0, r.grimMax - r.grim) : 0);
    r.excesso = r.truques > r.truquesMax || r.prep > r.prepMax || (e.grimorio && r.grim > r.grimMax);
    r.ok = !r.falta && !r.excesso;
    return r;
  };

  /* Magias que uma classe pode escolher (truques ou nível 1+). */
  D.magiasDaClasse = function (e, truques) {
    return D.MAGIAS.filter(m => (truques ? m.nv === 0 : m.nv > 0 && m.nv <= e.maxNv) && m.listas.some(l => e.listas.includes(l)));
  };

  /* ---------- atributos ---------- */
  D.custoCompra = base => ATRS.reduce((s, a) => s + (D.CUSTO[base[a]] == null ? 99 : D.CUSTO[base[a]]), 0);
  D.estadoAtributos = function (p) {
    const r = { ok: true, msg: [] };
    if (p.metodo === 'compra') {
      const gasto = D.custoCompra(p.base);
      r.gasto = gasto;
      if (gasto > D.PONTOS) { r.ok = false; r.msg.push('Você gastou mais de ' + D.PONTOS + ' pontos.'); }
      else if (gasto < D.PONTOS) r.msg.push('Ainda sobram ' + (D.PONTOS - gasto) + ' pontos.');
    } else if (p.metodo === 'rolar' && p.pool.length < 6) { r.ok = false; r.msg.push('Role os atributos primeiro.'); }
    else {
      const idx = ATRS.map(a => p.atrib[a]);
      if (idx.some(i => i == null) || new Set(idx).size < 6) { r.ok = false; r.msg.push('Coloque um valor em cada atributo.'); }
    }
    const ant = D.ANT[p.antecedente], b = p.bonusAnt || {};
    const soma = ATRS.reduce((s, a) => s + (b[a] || 0), 0);
    const fora = ant ? Object.keys(b).filter(a => !ant.atr.includes(a)) : [];
    if (!ant || soma !== 3 || fora.length || (p.modoAnt === '21' && !Object.values(b).includes(2))) { r.ok = false; r.bonusOk = false; r.msg.push('Distribua o bônus de atributo do antecedente.'); }
    else r.bonusOk = true;
    return r;
  };
  /* Distribuição sugerida: array padrão nos atributos mais importantes da classe. */
  D.sugerirAtributos = function (p) {
    const ordem = D.PRIORIDADE[(p.niveis[0] || {}).c] || ATRS;
    const valores = p.metodo === 'compra' || p.metodo === 'array' ? D.ARRAY.slice() : p.pool.slice().sort((a, b) => b - a);
    if (p.metodo === 'compra') ordem.forEach((a, i) => { p.base[a] = valores[i]; });
    else {
      const usados = new Set();
      const pool = p.metodo === 'array' ? D.ARRAY : p.pool;
      ordem.forEach((a, i) => {
        const alvo = valores[i];
        const idx = pool.findIndex((v, j) => v === alvo && !usados.has(j));
        usados.add(idx); p.atrib[a] = idx; p.base[a] = pool[idx];
      });
    }
  };
  D.sugerirBonus = function (p) {
    const ant = D.ANT[p.antecedente]; if (!ant) return;
    const ordem = D.PRIORIDADE[(p.niveis[0] || {}).c] || ATRS;
    const melhores = ant.atr.slice().sort((a, b) => ordem.indexOf(a) - ordem.indexOf(b));
    p.bonusAnt = {};
    if (p.modoAnt === '111') ant.atr.forEach(a => { p.bonusAnt[a] = 1; });
    else { p.bonusAnt[melhores[0]] = 2; p.bonusAnt[melhores[1]] = 1; }
  };

  /* ---------- multiclasse ---------- */
  D.requisitoClasse = function (c, d) {
    const ok = c.primOu ? c.prim.some(a => d.atr[a] >= 13) : c.prim.every(a => d.atr[a] >= 13);
    return ok ? '' : c.n + ' precisa de ' + c.prim.map(a => D.ATRN[a].n + ' 13').join(c.primOu ? ' ou ' : ' e ');
  };
  D.podeMulticlasse = function (d, novaId) {
    if (d.cls[novaId]) return [];
    const falhas = [];
    d.classes.forEach(x => { const f = D.requisitoClasse(x.c, d); if (f) falhas.push(f); });
    const f = D.requisitoClasse(D.CLS[novaId], d); if (f) falhas.push(f);
    return falhas;
  };

  /* ---------- equipamento ---------- */
  D.itemDe = function (s, p) {
    const m = /^([arpf]):([^*]+)(?:\*(\d+))?$/.exec(s);
    if (!m) return { k: 'x', n: s, q: 1 };
    const t = m[1], id = m[2], q = +m[3] || 1;
    if (t === 'a' && D.ARMAS[id]) return { k: 'a', id, n: D.ARMAS[id].n, q };
    if (t === 'r' && D.ARMADURAS[id]) return { k: 'r', id, n: D.ARMADURAS[id].n, q };
    if (t === 'p' && D.PACOTES[id]) return { k: 'p', id, n: D.PACOTES[id].n, q: 1, d: D.PACOTES[id].itens };
    if (t === 'f') {
      const fid = id === '?' ? arr((p.esc || {})['ant.ferr'])[0] : id;
      return fid && D.FERR[fid] ? { k: 'f', id: fid, n: D.FERR[fid].n, q: 1 } : { k: 'x', n: 'Ferramenta à sua escolha', q: 1 };
    }
    return { k: 'x', n: id, q };
  };
  D.montarEquipamento = function (p) {
    const c = D.CLS[(p.niveis[0] || {}).c], ant = D.ANT[p.antecedente], inv = [];
    let po = 0;
    const junta = it => { const ig = inv.find(x => x.k === it.k && x.n === it.n && x.id === it.id); if (ig && it.k !== 'p') ig.q += it.q; else inv.push(it); };
    if (c) { const kit = c.kit.find(k => k.id === p.kit.classe) || c.kit[0]; kit.itens.forEach(s => junta(D.itemDe(s, p))); po += kit.po; }
    if (ant) { if (p.kit.ant === 'B') po += 50; else { ant.equip.forEach(s => junta(D.itemDe(s, p))); po += ant.po; } }
    return { inv, po };
  };
  D.vestirMelhor = function (p) {
    const d = D.derivar(Object.assign({}, p, { veste: { arm: '', esc: false } }));
    let melhor = '', melhorCA = d.ca;
    (p.inv || []).forEach(i => {
      const a = i.k === 'r' && D.ARMADURAS[i.id];
      if (!a || a.t === 'escudo' || !d.treino.has(a.t)) return;
      const lim = a.t === 'media' && d.ef.desMedia ? Math.max(a.des, d.ef.desMedia) : a.des;
      const ca = a.ca + Math.min(d.mod.des, lim) + d.ef.caArmadura;
      if (ca > melhorCA) { melhorCA = ca; melhor = i.id; }
    });
    const temEscudo = (p.inv || []).some(i => i.k === 'r' && i.id === 'escudo') && d.treino.has('escudo');
    p.veste = { arm: melhor, esc: temEscudo && !(d.cls.monge && !melhor) };
  };

  /* Remove decisões que não se aplicam mais (ex.: depois de desfazer um nível). */
  D.podar = function (p) {
    const ks = new Set(D.escolhas(p).map(s => s.key));
    Object.keys(p.esc).forEach(k => { if (!ks.has(k)) delete p.esc[k]; });
    const d = D.derivar(p), cs = new Set(d.conj.map(e => e.cls));
    Object.keys(p.magias || {}).forEach(c => { if (!cs.has(c)) delete p.magias[c]; });
  };

  D.resumoClasses = function (p) {
    const d = typeof p.niveis === 'object' ? D.derivar(p) : null;
    if (!d || !d.classes.length) return 'Sem classe';
    return d.classes.map(x => x.c.n + ' ' + x.n).join(' / ');
  };
})(window.DND);
