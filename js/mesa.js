/* Forja de Heróis — Painel do Mestre: dados das mesas (campanhas) e contas do combate.
   Só dados, sem tela: a interface fica em js/mestre.js e a mesa é guardada por A.mesas.
   Veio do Painel do Mestre do Grimório de Heróis; importar() também lê as mesas de lá.

   Mesa: { id, v, nome, sistema, cenario, proxima, premissa, notas, criado, atualizado,
           jogadores[], npcs[], missoes[], sessoes[], combate: { rodada, turno, lista[] } } */
window.DND = window.DND || {};
(function (D) {
  'use strict';
  const LIM = { jogadores: 40, npcs: 200, missoes: 200, sessoes: 300, combate: 60, conds: 12, qtd: 20 };
  const ID_OK = /^[A-Za-z0-9_-]{1,64}$/;
  const ATITUDES = [['aliado', 'Aliado', 'ok'], ['neutro', 'Neutro', ''], ['hostil', 'Hostil', 'perigo']];
  const STATUS = [['ativa', 'Em andamento', 'alerta'], ['concluida', 'Concluída', 'ok'], ['falhou', 'Fracassou', 'perigo']];
  const TIPOS = [['criatura', 'Inimigo'], ['npc', 'NPC'], ['pj', 'Jogador']];
  const valores = l => l.map(x => x[0]);

  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const itens = (v, max) => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object' && !Array.isArray(x)).slice(0, max) : []);
  const codigoOk = v => typeof v === 'string' && v.length <= 8000 && /^FORJA\d[1-9A-HJ-NP-Za-km-z]+$/.test(v);
  const txt = (v, max) => (typeof v === 'string' ? v : typeof v === 'number' && isFinite(v) ? String(v) : '').slice(0, max);
  const int = (v, min, max, pad) => {
    if (v == null || (typeof v === 'string' && !v.trim())) return pad;
    const n = Math.round(Number(v));
    return isFinite(n) ? Math.max(min, Math.min(max, n)) : pad;
  };
  const idOk = v => typeof v === 'string' && ID_OK.test(v) && !(v in Object.prototype);   /* nada de "__proto__" */

  /* Dado justo: crypto quando existe. aleatorio(lados) devolve 1..lados. */
  const sorteio = lados => {
    try { const b = new Uint32Array(1); crypto.getRandomValues(b); return 1 + (b[0] % lados); }
    catch (e) { return 1 + Math.floor(Math.random() * lados); }
  };
  const novoId = prefixo => (prefixo || 'm') + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const hoje = () => { try { return new Date().toLocaleDateString('pt-BR'); } catch (e) { return new Date().toISOString().slice(0, 10); } };

  /* ---------- condições (as 15 do Livro do Jogador de 2024) ---------- */
  const EXAUSTAO = /^Exaustão ([1-6])$/;
  const condicoes = () => String(D.CONDICOES || '').split(/,\s*/).filter(Boolean).concat('Concentração');
  /* Exaustão de 2024: cada nível tira 2 dos testes de d20 e 1,5 m do deslocamento; no 6, a criatura morre. */
  function infoCondicao(c) {
    const x = EXAUSTAO.exec(c);
    if (!x) return c === 'Concentração' ? 'Mantendo uma magia de concentração.' : '';
    const n = +x[1];
    return n >= 6 ? 'Exaustão 6: a criatura morre.' :
      'Exaustão ' + n + ': −' + (2 * n) + ' nos testes de d20 e deslocamento −' + D.metros(1.5 * n) + '. Um descanso longo tira 1 nível.';
  }
  function adicionarCondicao(e, nome) {
    const t = String(nome == null ? '' : nome).trim().slice(0, 40);
    if (!t) return false;
    if (t.toLowerCase() === 'exaustão' || EXAUSTAO.test(t)) {
      const i = e.conds.findIndex(x => EXAUSTAO.test(x));
      const nivel = i >= 0 ? +EXAUSTAO.exec(e.conds[i])[1] : 0;
      if (nivel >= 6) return false;
      if (i >= 0) e.conds[i] = 'Exaustão ' + (nivel + 1);
      else if (e.conds.length < LIM.conds) e.conds.push('Exaustão 1');
      else return false;
      return true;
    }
    if (e.conds.some(x => x.toLowerCase() === t.toLowerCase()) || e.conds.length >= LIM.conds) return false;
    e.conds.push(t);
    return true;
  }
  /* Tira a condição; Exaustão desce um nível por vez. */
  function removerCondicao(e, nome) {
    const i = e.conds.indexOf(nome);
    if (i < 0) return;
    const x = EXAUSTAO.exec(nome);
    if (x && +x[1] > 1) e.conds[i] = 'Exaustão ' + (+x[1] - 1);
    else e.conds.splice(i, 1);
  }

  /* ---------- mesa ---------- */
  function normalizar(o) {
    const src = obj(o);
    const usados = new Set();
    const idItem = (v, pre) => {
      let id = idOk(v) && !usados.has(v) ? v : novoId(pre);
      while (usados.has(id)) id = novoId(pre);
      usados.add(id);
      return id;
    };
    const m = {
      id: idOk(src.id) ? src.id : novoId('m'), v: 1,
      nome: txt(src.nome, 80), sistema: txt(src.sistema, 60), cenario: txt(src.cenario, 80),
      proxima: txt(src.proxima, 80), premissa: txt(src.premissa, 3000), notas: txt(src.notas, 20000),
      criado: txt(src.criado, 40) || new Date().toISOString(), atualizado: txt(src.atualizado, 40),
      jogadores: [], npcs: [], missoes: [], sessoes: [], combate: { rodada: 1, turno: 0, lista: [] }
    };
    itens(src.jogadores, LIM.jogadores).forEach(j => {
      const pvMax = int(j.pvMax, 1, 9999, 10);
      m.jogadores.push({
        id: idItem(j.id, 'j'), fichaId: idOk(j.fichaId) ? j.fichaId : '',
        nome: txt(j.nome, 80), jogador: txt(j.jogador, 80), classe: txt(j.classe, 120),
        ca: int(j.ca, 0, 99, 10), pv: int(j.pv, 0, 9999, pvMax), pvMax,
        pp: int(j.pp, 0, 99, 10), ini: int(j.ini, -20, 30, 0), vantIni: j.vantIni === true,
        notas: txt(j.notas, 2000),
        /* entrou pela mesa ao vivo: quem é a pessoa e o código da ficha dela (para o mestre ver a ficha) */
        vivo: txt(j.vivo, 120), codigo: codigoOk(j.codigo) ? j.codigo : ''
      });
    });
    itens(src.npcs, LIM.npcs).forEach(n => m.npcs.push({
      id: idItem(n.id, 'n'), nome: txt(n.nome, 80), papel: txt(n.papel, 120), local: txt(n.local, 120),
      atitude: valores(ATITUDES).includes(n.atitude) ? n.atitude : 'neutro', desc: txt(n.desc, 1500)
    }));
    itens(src.missoes, LIM.missoes).forEach(q => m.missoes.push({
      id: idItem(q.id, 'q'), titulo: txt(q.titulo, 120),
      status: valores(STATUS).includes(q.status) ? q.status : 'ativa',
      recompensa: txt(q.recompensa, 200), desc: txt(q.desc, 1500)
    }));
    itens(src.sessoes, LIM.sessoes).forEach(s => m.sessoes.push({
      id: idItem(s.id, 's'), titulo: txt(s.titulo, 120), data: txt(s.data, 40), resumo: txt(s.resumo, 6000)
    }));
    const c = obj(src.combate), dosJogadores = new Set(m.jogadores.map(j => j.id));
    itens(c.lista, LIM.combate).forEach(e => {
      const pvMax = int(e.pvMax, 1, 99999, 10), conds = [];
      (Array.isArray(e.conds) ? e.conds : []).forEach(x => {
        const t = txt(x, 40).trim();
        if (t && !conds.includes(t) && conds.length < LIM.conds) conds.push(t);
      });
      m.combate.lista.push({
        id: idItem(e.id, 'c'), tipo: valores(TIPOS).includes(e.tipo) ? e.tipo : 'criatura',
        nome: txt(e.nome, 80), ini: int(e.ini, -99, 99, 0), mod: int(e.mod, -20, 30, 0), vant: e.vant === true,
        ca: int(e.ca, 0, 99, 10), pv: int(e.pv, 0, 99999, pvMax), pvMax, conds,
        jogadorId: typeof e.jogadorId === 'string' && dosJogadores.has(e.jogadorId) ? e.jogadorId : '',
        fichaId: idOk(e.fichaId) ? e.fichaId : ''
      });
    });
    m.combate.rodada = int(c.rodada, 1, 9999, 1);
    m.combate.turno = int(c.turno, 0, Math.max(0, m.combate.lista.length - 1), 0);
    return m;
  }
  const nova = (nome, sistema) => normalizar({ nome: String(nome || '').trim() || 'Nova campanha', sistema: sistema == null ? 'D&D 5.5 (2024)' : String(sistema).trim() });

  const novoJogador = () => ({ id: novoId('j'), fichaId: '', nome: '', jogador: '', classe: '', ca: 10, pv: 10, pvMax: 10, pp: 10, ini: 0, vantIni: false, notas: '', vivo: '', codigo: '' });
  const novoNpc = () => ({ id: novoId('n'), nome: '', papel: '', local: '', atitude: 'neutro', desc: '' });
  const novaMissao = () => ({ id: novoId('q'), titulo: '', status: 'ativa', recompensa: '', desc: '' });
  const novaSessao = () => ({ id: novoId('s'), titulo: '', data: hoje(), resumo: '' });

  /* ---------- fichas da Forja como jogadores ---------- */
  /* Números da ficha que importam na mesa. null se a ficha não der para calcular. */
  function deFicha(ficha) {
    let d;
    try { d = D.derivar(ficha); } catch (e) { return null; }
    const pvMax = Math.max(1, Math.round(d.pvMax) || 1);
    const pv = ficha.pvAtual == null ? pvMax : Math.max(0, Math.min(pvMax, Math.round(ficha.pvAtual) || 0));
    const esp = D.ESP && Object.prototype.hasOwnProperty.call(D.ESP, ficha.especie) ? D.ESP[ficha.especie] : null;
    const classes = d.classes.map(x => x.c.n + ' ' + x.n).join(' / ');
    return {
      fichaId: ficha.id, nome: txt(ficha.nome, 80) || 'Sem nome', jogador: txt(ficha.jogador, 80),
      classe: [classes, esp ? esp.n : ''].filter(Boolean).join(' · ').slice(0, 120),
      ca: int(d.ca, 0, 99, 10), pv, pvMax, pp: int(d.percPassiva, 0, 99, 10), ini: int(d.iniciativa, -20, 30, 0),
      vantIni: !!(d.iniVant && d.iniVant.length)
    };
  }
  function jogadorDeFicha(ficha) {
    const f = deFicha(ficha);
    return f ? Object.assign(novoJogador(), f) : null;
  }
  /* Puxa da ficha de novo; as notas do mestre ficam. */
  function sincronizar(j, ficha) {
    const f = deFicha(ficha);
    if (!f) return false;
    if (!f.jogador) f.jogador = j.jogador;
    Object.assign(j, f);
    return true;
  }
  /* O combatente ligado ao jogador acompanha os números dele. */
  function espelhar(m, j) {
    m.combate.lista.forEach(e => {
      if (e.jogadorId !== j.id) return;
      Object.assign(e, { ca: j.ca, pv: j.pv, pvMax: j.pvMax, mod: j.ini, vant: j.vantIni, fichaId: j.fichaId });
    });
  }
  function removerJogador(m, id) {
    m.jogadores = m.jogadores.filter(j => j.id !== id);
    m.combate.lista.forEach(e => { if (e.jogadorId === id) e.jogadorId = ''; });
  }

  /* ---------- combate ---------- */
  const porId = (lista, id) => lista.find(x => x.id === id) || null;
  /* Maior iniciativa primeiro; no empate, maior modificador. Quem está na vez continua na vez
     (antes de o combate andar, a vez fica com o primeiro da lista). */
  function ordenar(m) {
    const c = m.combate, atual = c.lista[c.turno];
    const comecando = c.rodada <= 1 && c.turno === 0;
    c.lista.sort((a, b) => (b.ini - a.ini) || (b.mod - a.mod));
    const i = !comecando && atual ? c.lista.indexOf(atual) : 0;
    c.turno = Math.max(0, i);
  }
  function proximoTurno(m) {
    const c = m.combate;
    if (!c.lista.length) return;
    c.turno += 1;
    if (c.turno >= c.lista.length) { c.turno = 0; c.rodada += 1; }
  }
  function turnoAnterior(m) {
    const c = m.combate;
    if (!c.lista.length) return;
    if (c.turno > 0) c.turno -= 1;
    else if (c.rodada > 1) { c.rodada -= 1; c.turno = c.lista.length - 1; }
  }
  /* Dano (quanto < 0) ou cura (quanto > 0). PV não passam do máximo nem ficam abaixo de 0. */
  const aplicar = (pv, max, quanto) => (quanto < 0 ? Math.max(0, pv + quanto) : Math.min(Math.max(max, pv), pv + quanto));
  function alterarPV(m, entradaId, quanto) {
    const e = porId(m.combate.lista, entradaId);
    if (!e) return null;
    e.pv = aplicar(e.pv, e.pvMax, Math.round(quanto) || 0);
    const j = e.jogadorId ? porId(m.jogadores, e.jogadorId) : null;
    if (j) j.pv = e.pv;
    return e;
  }
  function alterarPVJogador(m, jogadorId, quanto) {
    const j = porId(m.jogadores, jogadorId);
    if (!j) return null;
    j.pv = aplicar(j.pv, j.pvMax, Math.round(quanto) || 0);
    espelhar(m, j);
    return j;
  }
  /* Iniciativa = 1d20 + modificador; com vantagem, dois d20 e fica o maior. */
  function rolarIniciativa(mod, vant, aleatorio) {
    const r = aleatorio || sorteio;
    const dados = vant ? [r(20), r(20)] : [r(20)];
    const dado = Math.max.apply(null, dados), m = Math.round(mod) || 0;
    return { total: dado + m, dados, dado, mod: m };
  }
  function rolarTodas(m, aleatorio) {
    m.combate.lista.forEach(e => { e.ini = rolarIniciativa(e.mod, e.vant, aleatorio).total; });
    m.combate.lista.sort((a, b) => (b.ini - a.ini) || (b.mod - a.mod));
    m.combate.turno = 0;
  }
  const vagas = m => Math.max(0, LIM.combate - m.combate.lista.length);
  function entradaDeJogador(j) {
    return { id: novoId('c'), tipo: 'pj', nome: j.nome.trim() || 'Jogador', ini: 0, mod: j.ini, vant: j.vantIni,
      ca: j.ca, pv: j.pv, pvMax: j.pvMax, conds: [], jogadorId: j.id, fichaId: j.fichaId };
  }
  /* Põe no combate os jogadores que ainda não estão. Devolve quantos entraram. */
  function adicionarGrupo(m) {
    let n = 0;
    m.jogadores.forEach(j => {
      if (!vagas(m) || m.combate.lista.some(e => e.jogadorId === j.id)) return;
      m.combate.lista.push(entradaDeJogador(j));
      n++;
    });
    if (n) ordenar(m);
    return n;
  }
  /* Maior número já usado com esse nome ("Goblin" conta como 1, "Goblin 3" como 3). */
  function maiorNumero(lista, nome) {
    const base = nome.toLowerCase();
    let maior = 0;
    lista.forEach(e => {
      const n = e.nome.trim().toLowerCase();
      if (n === base) maior = Math.max(maior, 1);
      else if (n.startsWith(base + ' ') && /^\d{1,3}$/.test(n.slice(base.length + 1))) maior = Math.max(maior, +n.slice(base.length + 1));
    });
    return maior;
  }
  /* op: { nome, qtd, ca, pv, mod, formula, rolarPV, modo: 'cada' | 'grupo' | 'zerada', tipo }
     Devolve os combatentes criados, ou null se a fórmula de PV não for válida. */
  function adicionarCriaturas(m, op, aleatorio) {
    const r = aleatorio || sorteio;
    const nome = txt(op.nome, 70).trim() || 'Criatura';
    const qtd = Math.min(int(op.qtd, 1, LIM.qtd, 1), vagas(m));
    const mod = int(op.mod, -20, 30, 0), ca = int(op.ca, 0, 99, 10), pvBase = int(op.pv, 1, 99999, 10);
    const tipo = valores(TIPOS).includes(op.tipo) ? op.tipo : 'criatura';
    const formula = txt(op.formula, 40).trim();
    if (op.rolarPV && formula && !rolar(formula, () => 1)) return null;
    const grupo = op.modo === 'grupo' ? rolarIniciativa(mod, false, r).total : 0;
    let k = maiorNumero(m.combate.lista, nome);
    const numerar = qtd > 1 || k > 0;
    const novos = [];
    for (let i = 0; i < qtd; i++) {
      let pv = pvBase;
      if (op.rolarPV && formula) pv = Math.max(1, Math.min(99999, rolar(formula, r).total));
      novos.push({ id: novoId('c'), tipo, nome: numerar ? nome + ' ' + (++k) : nome,
        ini: op.modo === 'zerada' ? 0 : op.modo === 'grupo' ? grupo : rolarIniciativa(mod, false, r).total,
        mod, vant: false, ca, pv, pvMax: pv, conds: [], jogadorId: '', fichaId: '' });
    }
    m.combate.lista.push(...novos);
    ordenar(m);
    return novos;
  }
  function adicionarAvulso(m, op) {
    if (!vagas(m)) return null;
    const pv = int(op.pv, 1, 99999, 10);
    const e = { id: novoId('c'), tipo: valores(TIPOS).includes(op.tipo) ? op.tipo : 'criatura',
      nome: txt(op.nome, 80).trim() || 'Combatente', ini: int(op.ini, -99, 99, 10), mod: int(op.mod, -20, 30, 0), vant: false,
      ca: int(op.ca, 0, 99, 12), pv, pvMax: pv, conds: [], jogadorId: '', fichaId: '' };
    m.combate.lista.push(e);
    ordenar(m);
    return e;
  }
  /* Tira do combate sem mudar de quem é a vez (se sair quem estava na vez, ela passa para o próximo). */
  function removerEntrada(m, id) {
    const c = m.combate, i = c.lista.findIndex(e => e.id === id);
    if (i < 0) return;
    c.lista.splice(i, 1);
    if (i < c.turno) c.turno -= 1;
    if (c.turno >= c.lista.length) c.turno = 0;
  }
  function encerrar(m) { m.combate = { rodada: 1, turno: 0, lista: [] }; }

  /* ---------- dados: "2d6+3", "1d20", "4d6kh3", "2d8 + 2" ---------- */
  function rolar(expr, aleatorio) {
    const r = aleatorio || sorteio;
    const s = String(expr == null ? '' : expr).toLowerCase().replace(/\s+/g, '').replace(/[−–]/g, '-');
    if (!s || s.length > 60) return null;
    const termos = s.match(/[+-]?[^+-]+/g);
    if (!termos || termos.join('') !== s) return null;
    let total = 0, nDados = 0;
    const partes = [];
    for (const termo of termos) {
      const sinal = termo[0] === '-' ? -1 : 1;
      const corpo = termo.replace(/^[+-]/, '');
      const x = /^(\d{0,3})d(\d{1,4})(?:(kh|kl)(\d{0,2}))?$/.exec(corpo);
      if (x) {
        const n = Math.min(50, Math.max(1, parseInt(x[1] || '1', 10)));
        const faces = Math.max(2, Math.min(1000, parseInt(x[2], 10)));
        if ((nDados += n) > 100) return null;
        const rolagens = Array.from({ length: n }, () => Math.max(1, Math.min(faces, Math.round(r(faces)) || 1)));
        let mantidos = rolagens;
        if (x[3]) {
          const k = Math.min(n, Math.max(1, parseInt(x[4] || '1', 10)));
          const ord = rolagens.slice().sort((a, b) => a - b);
          mantidos = x[3] === 'kh' ? ord.slice(-k) : ord.slice(0, k);
        }
        total += sinal * mantidos.reduce((a, b) => a + b, 0);
        partes.push((sinal < 0 ? '− ' : partes.length ? '+ ' : '') + n + 'd' + faces + ' [' + rolagens.join(', ') + ']');
      } else if (/^\d{1,6}$/.test(corpo)) {
        total += sinal * parseInt(corpo, 10);
        partes.push((sinal < 0 ? '− ' : '+ ') + corpo);
      } else return null;
    }
    return { total, detalhe: partes.join(' ') };
  }

  /* ---------- exportar / importar ---------- */
  const FORMATO = 'forja-de-herois-mesa';
  const exportar = m => JSON.stringify({ formato: FORMATO, versao: 1, exportado: new Date().toISOString(), mesa: m }, null, 2);

  /* Campanha exportada pelo Grimório de Heróis (campos em inglês). As fichas de lá não vêm junto. */
  function deGrimorio(c) {
    const quando = v => { const d = new Date(typeof v === 'number' ? v : String(v || '')); return isNaN(d) ? '' : d.toISOString(); };
    const enc = obj(c.encounter);
    const TIPO = { pc: 'pj', npc: 'npc', mob: 'criatura' };
    return {
      id: c.id, nome: c.name, sistema: c.system, cenario: c.setting, proxima: c.nextSession, premissa: c.pitch, notas: c.notes,
      criado: quando(c.createdAt), atualizado: quando(c.updatedAt),
      jogadores: itens(c.players, LIM.jogadores).map(p => ({ id: p.id, nome: p.name, jogador: p.player, classe: p.cls,
        ca: p.ac, pv: p.hpCur, pvMax: p.hpMax, pp: p.pp, ini: p.initMod, notas: p.notes })),
      npcs: itens(c.npcs, LIM.npcs).map(n => ({ id: n.id, nome: n.name, papel: n.role, local: n.place, atitude: n.attitude, desc: n.desc })),
      missoes: itens(c.quests, LIM.missoes).map(q => ({ id: q.id, titulo: q.title, status: q.status, recompensa: q.reward, desc: q.desc })),
      sessoes: itens(c.sessions, LIM.sessoes).map(s => ({ id: s.id, titulo: s.title, data: s.date, resumo: s.log })),
      combate: { rodada: enc.round, turno: enc.turn, lista: itens(enc.list, LIM.combate).map(e => ({
        id: e.id, tipo: TIPO[e.kind] || 'criatura', nome: e.name, ini: e.init, mod: e.initMod, ca: e.ac, pv: e.hp, pvMax: e.hpMax,
        conds: (Array.isArray(e.conds) ? e.conds : []).map(x => (x === 'Exausto' ? 'Exaustão 1' : x === 'Concentrando' ? 'Concentração' : x)),
        jogadorId: e.playerId })) }
    };
  }
  const ehGrimorio = x => typeof x.name === 'string' && Array.isArray(x.players);
  const ehMesa = x => typeof x.nome === 'string' && Array.isArray(x.jogadores);
  function erro(msg) { const e = new Error(msg); e.mesa = true; return e; }

  /* Aceita: exportação da Forja (uma mesa), lista de mesas, mesa pura,
     mesa exportada pelo Grimório ou backup completo do Grimório. Devolve mesas normalizadas. */
  function importar(texto) {
    let o;
    try { o = JSON.parse(String(texto == null ? '' : texto).trim()); }
    catch (e) { throw erro('Esse texto não é um JSON válido. Copie o conteúdo inteiro do arquivo, do { até o }.'); }
    const base = obj(o);
    let lista;
    if (Array.isArray(o)) lista = o;
    else if (base.formato === FORMATO) lista = Array.isArray(base.mesas) ? base.mesas : [base.mesa];
    else if (Array.isArray(base.campaigns)) lista = base.campaigns;
    else if (base.state && Array.isArray(base.state.campaigns)) lista = base.state.campaigns;
    else lista = [o];
    const mesas = itens(lista, 50).map(x => (ehGrimorio(x) ? deGrimorio(x) : x)).filter(ehMesa).map(normalizar);
    if (!mesas.length) {
      if (base.formato === 'forja-de-herois' || Array.isArray(base.fichas) || Array.isArray(base.niveis)) throw erro('Isso é uma ficha de personagem, não uma mesa. Importe em Minhas fichas.');
      if (Array.isArray(base.characters) || (base.state && Array.isArray(base.state.characters))) throw erro('Esse backup do Grimório não tem nenhuma mesa.');
      throw erro('Não encontrei nenhuma mesa nesse texto.');
    }
    return mesas;
  }

  D.mesa = {
    LIM, ATITUDES, STATUS, TIPOS, condicoes, infoCondicao, EXAUSTAO,
    normalizar, nova, novoId: () => novoId('m'), novoJogador, novoNpc, novaMissao, novaSessao,
    deFicha, jogadorDeFicha, sincronizar, espelhar, removerJogador,
    ordenar, proximoTurno, turnoAnterior, alterarPV, alterarPVJogador, rolarIniciativa, rolarTodas,
    entradaDeJogador, adicionarGrupo, adicionarCriaturas, adicionarAvulso, removerEntrada, encerrar, vagas,
    adicionarCondicao, removerCondicao, rolar, exportar, importar, deGrimorio
  };
})(window.DND);
