/* Forja de Heróis — mesa ao vivo: as regras que não dependem da tela (testes em testes/vivo.test.js).
   Quem cria a mesa é o mestre e ganha um código de 6 letras; os amigos entram com esse código e
   com a ficha deles. Cada pessoa na mesa tem uma "presença" na sala do Claude: um objeto pequeno
   (até 4 KiB) que todos na sala veem e que some quando a pessoa sai. O jogador põe ali o código da
   ficha e as últimas rolagens; o mestre, o link da ligação e o que está mostrando para a mesa.
   Por isso tudo aqui cabe em poucos KB, e tudo o que chega de outra pessoa passa por
   limparPresenca() antes de virar tela. */
window.DND = window.DND || {};
(function (D) {
  'use strict';
  const LIM = {
    nome: 40, personagem: 80, classe: 120, mesa: 80, rot: 60, expr: 60, detalhe: 200, rolagens: 5, log: 150,
    ficha: 2800, ligacao: 300, txtTitulo: 80, txtCorpo: 1200, ini: 30, legenda: 120, presenca: 3900
  };
  const ALFA = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';          /* sem 0, 1, I e O: ninguém confunde ao ditar */
  const CODIGO = /^[2-9A-HJ-NP-Z]{6}$/;
  const ID_ROL = /^[a-z0-9]{4,24}$/;
  const FICHA = /^FORJA\d[1-9A-HJ-NP-Za-km-z]+$/;
  const CORTES = ['notas', 'inventario', 'ficha'];
  /* o código da ficha vai em pedaços: a sala prefere textos de até 1 KiB cada */
  const PEDACO = 900;
  /* caracteres de controle e invisíveis (mantém os que emojis e escritas precisam) */
  const CONTROLE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u200b\u200e\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/g;

  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const corta = (s, max) => { const a = Array.from(s); return a.length > max ? a.slice(0, max).join('') : s; };
  const linha = (v, max) => (typeof v === 'string' ? corta(v.replace(/[\r\n\t\u2028\u2029]+/g, ' ').replace(CONTROLE, ''), max).trim() : '');
  const texto = (v, max) => (typeof v === 'string' ? corta(v.replace(/\r\n?|[\u2028\u2029]/g, '\n').replace(CONTROLE, ''), max) : '');
  const inteiro = (v, min, max, pad) => {
    if (v === null || v === '' || typeof v === 'boolean') return pad;
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : pad;
  };
  const bytes = s => { try { return new TextEncoder().encode(s).length; } catch (e) { return String(s).length * 3; } };
  /* inteiro de 0 a n-1 */
  const sorteio = n => { try { const b = new Uint32Array(1); crypto.getRandomValues(b); return b[0] % n; } catch (e) { return Math.floor(Math.random() * n); } };
  const dado = lados => 1 + sorteio(lados);

  /* ---------- código da mesa e nome da sala ---------- */
  /* aleatorio(n) devolve um inteiro de 0 a n-1 (para os testes) */
  function novoCodigo(aleatorio) {
    const r = aleatorio || sorteio;
    let s = '';
    for (let i = 0; i < 6; i++) s += ALFA[Math.abs(Math.round(r(ALFA.length))) % ALFA.length];
    return s;
  }
  /* Aceita minúsculas, espaços e traços ("k7q 2px", "K7Q-2PX"). '' se não for um código. */
  function lerCodigo(t) {
    const s = String(t == null ? '' : t).toUpperCase().replace(/[\s.\-]/g, '');
    return CODIGO.test(s) ? s : '';
  }
  const nomeSala = codigo => 'forja-mesa-' + String(codigo).toLowerCase();

  /* ---------- link da ligação (Discord, Meet...): só https, sem usuário e senha ---------- */
  function link(v) {
    const s = linha(v, LIM.ligacao);
    if (!/^https:\/\/[^\s"'<>\\]+$/i.test(s)) return '';
    try {
      const u = new URL(s);
      if (u.protocol !== 'https:' || !u.hostname || u.username || u.password) return '';
      return u.href.length <= LIM.ligacao ? u.href : '';
    } catch (e) { return ''; }
  }
  const hostDe = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };

  /* ---------- dados ---------- */
  /* aleatorio(lados) devolve de 1 a lados, como em D.mesa.rolar */
  const idRolagem = () => (Date.now().toString(36) + sorteio(2176782336).toString(36)).slice(0, 20);
  function rolarD20(mod, modo, aleatorio) {
    const r = aleatorio || dado;
    const m = inteiro(mod, -99, 99, 0);
    const dois = modo === 'vantagem' || modo === 'desvantagem';
    const dados = (dois ? [r(20), r(20)] : [r(20)]).map(v => Math.max(1, Math.min(20, Math.round(v) || 1)));
    const fica = modo === 'desvantagem' ? Math.min(...dados) : Math.max(...dados);
    return {
      total: fica + m, d20: fica, modo: dois ? modo : '',
      expr: (dois ? (modo === 'vantagem' ? '2d20kh1' : '2d20kl1') : '1d20') + (m ? (m > 0 ? '+' : '') + m : ''),
      detalhe: (dois ? '2d20 [' + dados.join(', ') + '] ' + (modo === 'vantagem' ? 'com vantagem, fica ' : 'com desvantagem, fica ') + fica : '1d20 [' + fica + ']') +
        (m ? (m > 0 ? ' + ' : ' − ') + Math.abs(m) : '')
    };
  }
  /* "1d20+5", "2d20kh1+3", "2d6+3", "d8" ... null se a expressão não der para rolar. */
  function rolar(expr, aleatorio) {
    const s = String(expr == null ? '' : expr).toLowerCase().replace(/\s+/g, '').replace(/[−–]/g, '-');
    if (!s || s.length > LIM.expr) return null;
    let x = /^1?d20([+-]\d{1,2})?$/.exec(s);
    if (x) return rolarD20(x[1] ? +x[1] : 0, 'normal', aleatorio);
    x = /^2d20k([hl])1?([+-]\d{1,2})?$/.exec(s);
    if (x) return rolarD20(x[2] ? +x[2] : 0, x[1] === 'h' ? 'vantagem' : 'desvantagem', aleatorio);
    const r = D.mesa.rolar(s, aleatorio);
    return r ? { total: r.total, detalhe: r.detalhe, d20: null, expr: s, modo: '' } : null;
  }
  function limparRolagem(r) {
    const o = obj(r);
    if (typeof o.id !== 'string' || !ID_ROL.test(o.id)) return null;
    let det = linha(o.detalhe, LIM.detalhe + 1);
    if (Array.from(det).length > LIM.detalhe) det = corta(det, LIM.detalhe - 1) + '…';
    return {
      id: o.id, t: inteiro(o.t, 0, 1e13, 0), rot: linha(o.rot, LIM.rot), tipo: o.tipo === 'ini' || o.tipo === 'atq' ? o.tipo : '',
      expr: linha(o.expr, LIM.expr), total: inteiro(o.total, -99999, 999999, 0), detalhe: det,
      d20: Number.isInteger(o.d20) && o.d20 >= 1 && o.d20 <= 20 ? o.d20 : null
    };
  }
  /* res vem de rolar()/rolarD20(); op: { rot: 'Ataque com Espada', tipo: 'ini' (iniciativa) | 'atq' (ataque) | '' } */
  const novaRolagem = (res, op) => limparRolagem({ id: idRolagem(), t: Date.now(), rot: obj(op).rot, tipo: obj(op).tipo,
    expr: res.expr, total: res.total, detalhe: res.detalhe, d20: res.d20 });

  /* ---------- presença: o que cada um mostra para a mesa ---------- */
  function limparTela(t) {
    const o = obj(t), r = { ini: null, txt: null, img: null, mapa: null };
    const i = obj(o.ini);
    if (Array.isArray(i.l)) {
      const l = i.l.slice(0, LIM.ini).filter(Array.isArray).map(e => [
        linha(e[0], 40) || 'Sem nome', ['p', 'n', 'c'].includes(e[1]) ? e[1] : 'c', inteiro(e[2], -99, 99, 0), e[3] === 1 ? 1 : 0]);
      const v = inteiro(i.v, -1, l.length - 1, -1);
      r.ini = { r: inteiro(i.r, 1, 9999, 1), v, l };
    }
    const x = obj(o.txt);
    const tt = linha(x.t, LIM.txtTitulo), cc = texto(x.c, LIM.txtCorpo);
    if (tt || cc.trim()) r.txt = { t: tt, c: cc };
    const g = obj(o.img);
    if (typeof g.k === 'string' && ID_ROL.test(g.k)) r.img = { k: g.k, n: linha(g.n, LIM.legenda) };
    /* o mapa de batalha: só a marca da versão (o mapa vai à parte, nos documentos mapas-ao-vivo e mapas-estado) */
    const mp = obj(o.mapa);
    if (typeof mp.k === 'string' && ID_ROL.test(mp.k)) r.mapa = { k: mp.k };
    return r;
  }
  /* null = não é uma pessoa da Forja nesta mesa (outra página, ou presença ainda vazia) */
  const pedacos = cod => { const s = String(cod || ''), r = []; for (let i = 0; i < s.length; i += PEDACO) r.push(s.slice(i, i + PEDACO)); return r; };
  const juntar = v => (Array.isArray(v) ? (v.length <= 8 && v.every(x => typeof x === 'string') ? v.join('') : '') : typeof v === 'string' ? v : '');
  function limparPresenca(p) {
    const o = obj(p);
    if (o.app !== 'forja' || (o.papel !== 'mestre' && o.papel !== 'jogador')) return null;
    const r = { papel: o.papel, nome: linha(o.nome, LIM.nome), desde: inteiro(o.desde, 0, 1e13, 0), rolagens: [] };
    const vistos = new Set();
    (Array.isArray(o.rolagens) ? o.rolagens : []).slice(0, LIM.rolagens).forEach(x => {
      const y = limparRolagem(x);
      if (y && !vistos.has(y.id)) { vistos.add(y.id); r.rolagens.push(y); }
    });
    if (o.papel === 'jogador') {
      const fic = juntar(o.ficha);
      r.ficha = fic.length <= LIM.ficha + 200 && FICHA.test(fic) ? fic : '';
      r.personagem = linha(o.personagem, LIM.personagem);
      r.classe = linha(o.classe, LIM.classe);
      r.cortes = (Array.isArray(o.cortes) ? o.cortes : []).filter((c, i, a) => CORTES.includes(c) && a.indexOf(c) === i);
      /* o pedido para mover a própria ficha no mapa (o mestre confere e aplica) */
      r.mov = D.mapa ? D.mapa.limparPedido(o.mov) : null;
    } else {
      r.mesa = linha(o.mesa, LIM.mesa);
      r.ligacao = link(o.ligacao);
      r.tela = limparTela(o.tela);
      r.encerrada = o.encerrada === true;
    }
    /* o sinal (ping) no mapa: todos veem */
    r.ping = D.mapa ? D.mapa.limparPing(o.ping) : null;
    return r;
  }

  /* Ordem de iniciativa que o mestre mostra: nome, tipo, iniciativa e se caiu. Os PV dos inimigos não vão. */
  function telaIniciativa(m) {
    const c = obj(obj(m).combate), lista = Array.isArray(c.lista) ? c.lista : [];
    const l = lista.slice(0, LIM.ini).map(e => [linha(e.nome, 40) || 'Sem nome', e.tipo === 'pj' ? 'p' : e.tipo === 'npc' ? 'n' : 'c',
      inteiro(e.ini, -99, 99, 0), (Number(e.pv) || 0) <= 0 ? 1 : 0]);
    return { r: inteiro(c.rodada, 1, 9999, 1), v: l.length ? inteiro(c.turno, 0, l.length - 1, 0) : -1, l };
  }

  /* Faz a presença caber no limite (a sala recusa acima de 4 KiB), cortando do menos importante
     para o mais importante. Devolve { obj, cortes }. */
  function caber(p, limite) {
    const lim = limite || LIM.presenca;
    const o = JSON.parse(JSON.stringify(p));
    const cortes = [];
    const tam = () => bytes(JSON.stringify(o));
    const marca = c => { if (!cortes.includes(c)) cortes.push(c); };
    if (tam() <= lim) return { obj: o, cortes };
    /* 1. rolagens antigas (fica ao menos a última) */
    while (Array.isArray(o.rolagens) && o.rolagens.length > 1 && tam() > lim) { o.rolagens.pop(); marca('rolagens'); }
    /* 2. detalhe comprido das rolagens */
    if (tam() > lim && Array.isArray(o.rolagens)) o.rolagens.forEach(r => { if (r && r.detalhe && Array.from(r.detalhe).length > 40) { r.detalhe = corta(r.detalhe, 39) + '…'; marca('rolagens'); } });
    /* 3. o texto que o mestre mostra */
    const t = o.tela && o.tela.txt;
    for (let i = 0; t && typeof t.c === 'string' && i < 6 && tam() > lim; i++) {
      const a = Array.from(t.c);
      t.c = a.slice(0, Math.max(0, a.length - (tam() - lim) - 4)).join('') + '…';
      marca('texto');
    }
    /* 4. a ordem de iniciativa (fica o começo da lista) */
    const ini = o.tela && o.tela.ini;
    while (ini && Array.isArray(ini.l) && ini.l.length > 1 && tam() > lim) { ini.l.pop(); if (ini.v >= ini.l.length) ini.v = -1; marca('iniciativa'); }
    /* 5. a ficha do jogador */
    if (tam() > lim && o.ficha && o.ficha.length) { o.ficha = Array.isArray(o.ficha) ? [] : ''; o.cortes = (Array.isArray(o.cortes) ? o.cortes : []).concat('ficha'); marca('ficha'); }
    /* 6. último recurso: só quem é a pessoa */
    if (tam() > lim) {
      const base = { v: o.v, app: o.app, papel: o.papel, nome: corta(String(o.nome || ''), 20), desde: o.desde };
      const avisar = Array.isArray(o.cortes) ? o.cortes.filter(c => CORTES.includes(c)) : null;   /* quem vê precisa saber que a ficha saiu */
      Object.keys(o).forEach(k => { if (!(k in base)) o[k] = Array.isArray(o[k]) ? [] : o[k] && typeof o[k] === 'object' ? {} : typeof o[k] === 'boolean' ? false : typeof o[k] === 'number' ? 0 : ''; });
      Object.assign(o, base);
      if (avisar) o.cortes = avisar;
      marca('tudo');
    }
    return { obj: o, cortes };
  }

  /* Junta rolagens novas no histórico (mais nova em cima), sem repetir. Entradas: { k, t, ... }. */
  function juntarLog(log, entradas) {
    const tem = new Set(log.map(e => e.k));
    const novas = (entradas || []).filter(e => e && !tem.has(e.k) && (tem.add(e.k), true)).sort((a, b) => b.t - a.t);
    return novas.length ? novas.concat(log).slice(0, LIM.log) : log;
  }

  /* ---------- a ficha do jogador na mesa ---------- */
  /* Gera o código da ficha para a presença. Se passar do limite, tira as notas; depois o inventário. */
  async function codigoMesa(ficha) {
    const passos = [[], ['notas'], ['notas', 'inventario']];
    for (const tirar of passos) {
      const f = D.clone(ficha);
      if (tirar.includes('notas')) f.notas = '';
      if (tirar.includes('inventario')) f.inv = [];
      const codigo = await D.codigo.gerar(f);
      if (codigo.length <= LIM.ficha) {
        return { codigo, cortes: tirar.filter(c => (c === 'notas' ? !!ficha.notas : !!(ficha.inv && ficha.inv.length))) };
      }
    }
    return { codigo: '', cortes: ['ficha'] };
  }
  /* Nome e classe para mostrar na mesa sem abrir a ficha. */
  function resumoFicha(ficha) {
    const f = D.mesa.deFicha(ficha);
    return f ? { personagem: f.nome, classe: f.classe } : { personagem: linha(obj(ficha).nome, LIM.personagem) || 'Sem nome', classe: '' };
  }

  /* Cria (ou atualiza) na mesa do mestre o jogador que entrou ao vivo. chave identifica a pessoa
     (o id dela no Claude). Numa atualização, só muda o que mudou na ficha desde a última vez:
     o dano que o mestre marcou no painel não é desfeito por uma ficha que não mexeu nos PV. */
  function jogadorVivo(m, chave, ficha, antiga, codigo, apelido) {
    const f = D.mesa.deFicha(ficha);
    if (!f) return null;
    f.fichaId = '';
    const cod = typeof codigo === 'string' && FICHA.test(codigo) && codigo.length <= 8000 ? codigo : '';
    let j = m.jogadores.find(x => x.vivo === chave);
    if (!j) {
      if (m.jogadores.length >= D.mesa.LIM.jogadores) return { j: null, cheio: true };
      j = Object.assign(D.mesa.novoJogador(), f, { vivo: String(chave).slice(0, 120), codigo: cod });
      if (!j.jogador) j.jogador = linha(apelido, 80);
      m.jogadores.push(j);
      return { j, criado: true };
    }
    const velho = antiga ? D.mesa.deFicha(antiga) : null;
    ['nome', 'classe', 'ca', 'pvMax', 'pp', 'ini', 'vantIni', 'pv'].forEach(k => { if (!velho || velho[k] !== f[k]) j[k] = f[k]; });
    j.pv = Math.max(0, Math.min(j.pvMax, j.pv));
    if (!j.jogador) j.jogador = f.jogador || linha(apelido, 80);
    if (cod) j.codigo = cod;
    j.fichaId = j.fichaId || '';
    D.mesa.espelhar(m, j);
    return { j, criado: false };
  }
  /* O jogador rolou iniciativa: a rolagem entra no combate e a ordem se arruma.
     Se ele ainda não estava no combate, entra agora (se couber). */
  function iniciativaDeRolagem(m, chave, total) {
    const j = m.jogadores.find(x => x.vivo === chave);
    if (!j) return null;
    let e = m.combate.lista.find(x => x.jogadorId === j.id), novo = false;
    if (!e) {
      if (!D.mesa.vagas(m)) return { j, e: null, cheio: true };
      e = D.mesa.entradaDeJogador(j);
      m.combate.lista.push(e);
      novo = true;
    }
    e.ini = inteiro(total, -99, 99, 0);
    D.mesa.ordenar(m);
    return { j, e, novo };
  }

  D.vivo = {
    LIM, CORTES, pedacos, novoCodigo, lerCodigo, nomeSala, link, hostDe, rolar, rolarD20, novaRolagem, limparRolagem,
    limparPresenca, limparTela, telaIniciativa, caber, juntarLog, codigoMesa, resumoFicha, jogadorVivo,
    iniciativaDeRolagem, bytes, linha, texto
  };
})(window.DND);
