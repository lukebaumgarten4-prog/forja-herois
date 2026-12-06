/* Forja de Heróis — Mesa ao vivo: a tela, a sala e as rolagens (as regras puras ficam em js/vivo.js).
   Quem cria a mesa é o mestre: escolhe uma campanha do Painel do Mestre e ganha um código de 6 letras.
   Os amigos entram com esse código e com a ficha (colando o código da ficha ou escolhendo uma salva).
   Cada pessoa publica uma presença pequena (quem é, a ficha, as últimas rolagens; o mestre, o link da
   ligação e o que mostra na tela) e todo mundo vê todo mundo. A imagem do mestre vai à parte, num
   documento (mesas-ao-vivo/<id do mestre>), porque não cabe na presença; o mapa de batalha também, em dois
   (mapas-ao-vivo e mapas-estado, veja "o mapa na mesa"). A sala vem de um de dois lugares:
   - dentro do Claude, a sala ao vivo do Claude (capacidade room). Lá não existe microfone: a ligação é por
     fora (Discord, Meet...) e a "tela do mestre" mostra ordem de iniciativa, texto, imagem e o mapa;
   - fora do Claude (GitHub Pages, o arquivo no computador), js/rede.js: os navegadores se ligam direto e
     a sala ganha voz (sala.midia). */
window.APP = window.APP || {};
(function (A, D) {
  'use strict';
  const h = A.h, V = D.vivo;
  const ROTA = '#ao-vivo';
  const GUARDA = 'forja.vivo.ultima', GUARDA_NOME = 'forja.vivo.nome';
  const VALIDADE = 12 * 3600 * 1000;            /* "Voltar para a mesa" vale por 12 horas */
  const ESPERA_MESTRE = 6000, CHECA_COLISAO = 1200;
  /* fora do Claude as pessoas se acham pelos servidores de mensagens: leva um pouco mais */
  const ESPERA_MESTRE_REDE = 9000, CHECA_COLISAO_REDE = 2500;
  const IMG_MAX = 230 * 1024, IMG_LADO = 1600;
  const DADOS = [4, 6, 8, 10, 12, 20, 100];
  const IMG_OK = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  const TERMINAIS = new Set(['revoked', 'not_granted', 'capability_disabled', 'capability_removed', 'transform_error', 'not_permitted', 'fora', 'inseguro', 'sem-sala']);
  const naRota = () => location.hash === ROTA;
  const esperar = ms => new Promise(r => setTimeout(r, ms));
  const formatar = c => (c && c.length === 6 ? c.slice(0, 3) + ' ' + c.slice(3) : c || '');
  const hora = t => { try { return new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
  const limite = (v, min, max, pad) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : pad; };
  const dialogoAberto = () => !!document.querySelector('dialog[open]');

  const ERROS = {
    fora: 'Este navegador não consegue abrir a mesa ao vivo (falta a ligação direta entre navegadores, o WebRTC). Use o Chrome, o Edge, o Firefox ou o Safari atualizados. O resto do app funciona normalmente: fichas, código da ficha e Painel do Mestre.',
    inseguro: 'Neste endereço o navegador bloqueia a criptografia que a mesa ao vivo usa. Abra a Forja por um endereço https:// (como o do GitHub Pages), por localhost ou pelo arquivo index.html no computador.',
    'sem-rede': 'Não consegui falar com os servidores que ajudam os navegadores a se achar. Confira a internet e tente de novo (redes de empresa ou de escola às vezes bloqueiam).',
    'sem-sala': 'Não consegui ligar a mesa ao vivo nesta página. Confira se você entrou na sua conta do Claude e se abriu o app pelo convite (quem abre por link público não entra na sala).',
    not_permitted: 'Sua conta não pode usar a mesa ao vivo neste app. Peça para quem compartilhou o app convidar você pelo e-mail.',
    limit_reached: 'O Claude não abriu outra sala agora. Tente de novo em alguns instantes.',
    upstream_error: 'A conexão falhou. Tente de novo em alguns instantes.',
    revoked: 'O acesso a este app mudou e a mesa ao vivo foi desligada.',
    not_granted: 'Esta página não pode se conectar à mesa ao vivo.',
    'mestre-ocupado': 'Essa mesa já tem um mestre conectado. Confira o código com quem está mestrando.',
    'sem-codigos': 'Não consegui achar um código livre para a mesa. Tente de novo.'
  };
  const msgErro = e => ERROS[(e && e.code) || e] || ERROS.upstream_error;

  /* ---------- estado ---------- */
  const C = { fonte: '', room: null, user: null, db: null, uid: null, pode: null };   /* conexão com a sala (uma por página) */
  let S = novo();                                                          /* a sessão na mesa */
  function novo() {
    return {
      fase: 'fora', papel: '', codigo: '', nome: '', desde: 0, aviso: '',
      mesaId: '', ligacao: '', tela: { ini: false, txt: null, img: null, mapa: null }, encerrada: false, imagem: null, imgOcupada: false,
      fichaId: '', solta: null, soltaCod: '', fichaCod: '', cortes: [], personagem: '', classe: '', vezFicha: 0,
      sala: null, desligar: [], conectado: true, tentativas: 0,
      pares: [], log: [], vistos: new Map(), minhas: [], aplicando: new Map(), avisados: new Set(),
      mestreVisto: false, semMestre: false, outroMestre: false, encerradaVista: false,
      imgPara: '', imgDesligar: null, imagemRemota: null, ultimaPub: '', cortesPub: [],
      /* o mapa: o mestre publica (mapaPub); o jogador acompanha (mapaPara...) e pede para mover a ficha (mov) */
      mapaPub: novoPub(), mapaPara: '', mapaDesligar: [], mapaBase: null, mapaEstado: null, mapaVista: null,
      mov: null, movN: 0, ping: null, vistosMov: new Map(), vistosPing: new Map()
    };
  }
  /* rascunhos dos formulários (sobrevivem aos redesenhos) */
  const U = {
    criar: { mesa: '', nova: '', nome: null, ligacao: '' },
    entrar: { codigo: '', nome: null, modo: 'colar', texto: '', lida: null, erro: '', fichaId: '', guardar: true },
    txt: { t: '', c: '' }, legenda: '', link: null, mapa: '',
    dado: { qtd: 1, mod: 0, modo: 'normal', expr: '', rot: '', secreta: false, per: 'perc', tr: 'des' }
  };
  let erroLobby = '';

  /* ---------- conexão ---------- */
  /* De onde vem a sala: 'claude' (a sala ao vivo do Claude), 'rede' (os navegadores ligados direto,
     js/rede.js) ou '' (este navegador ou endereço não consegue). */
  const naPaginaDoClaude = () => !!(window.claude && typeof window.claude.use === 'function');
  const motivoRede = () => (A.rede ? A.rede.motivo() : 'navegador');
  const modo = () => (naPaginaDoClaude() ? 'claude' : !motivoRede() ? 'rede' : '');
  async function capacidades() {
    const m = modo();
    if (!m) throw { code: motivoRede() === 'inseguro' ? 'inseguro' : 'fora' };
    if (C.fonte !== m) Object.assign(C, { fonte: m, room: null, user: null, db: null, uid: null, pode: null });
    const c = m === 'claude' ? window.claude : A.rede;
    if (!C.room) C.room = await Promise.resolve(c.use('room')).catch(() => null);
    if (!C.room) throw { code: 'sem-sala' };
    if (!C.user) C.user = await Promise.resolve(c.use('user')).catch(() => null);
    if (C.user && !C.uid) { try { C.uid = await C.user.id(); } catch (e) { C.uid = null; } }
    if (!C.db) C.db = await Promise.resolve(c.use('db')).catch(() => null);
  }
  async function entrarNaSala(codigo) {
    await capacidades();
    return C.room.join(V.nomeSala(codigo));            /* rejeita com { code } */
  }
  function ligar(sala) {
    S.sala = sala;
    S.conectado = true;
    S.desligar.push(sala.onPeers(ch => { if (S.sala === sala) aoMudar(ch.peers); }, e => { if (S.sala === sala) caiu(e); }));
    S.desligar.push(sala.onConnection(ok => { if (S.sala === sala) aoConexao(ok); }, () => {}));
    if (sala.midia) {                                    /* fora do Claude: a voz (de novo, se a sala voltou) */
      S.desligar.push(sala.midia.aoMudar(() => { if (S.sala === sala) midiaMudou(); }));
      aplicarVoz();
      ritmoFala();
    }
  }
  function soltarSala() {
    S.desligar.forEach(f => { try { f(); } catch (e) { /* já desligado */ } });
    S.desligar = [];
    const s = S.sala;
    S.sala = null;
    if (s) Promise.resolve().then(() => s.leave()).catch(() => {});
    if (sons.size) sincronizarSons();                  /* sem sala, sem as vozes dela */
  }
  /* Queda curta é normal: só avisa se continuar desconectado por 2 s. */
  let tConexao = 0;
  function aoConexao(ok) {
    clearTimeout(tConexao);
    if (ok) { if (!S.conectado) { S.conectado = true; pedir('topo', 'avisos'); } return; }
    const sala = S.sala;
    tConexao = setTimeout(() => { if (S.sala === sala && sala && !sala.connected()) { S.conectado = false; pedir('topo', 'avisos'); } }, 2000);
  }
  /* A sala caiu de vez (o Claude avisa uma vez): tenta entrar de novo algumas vezes. */
  function caiu(e) {
    const code = e && e.code;
    soltarSala();
    S.conectado = false;
    if (S.fase !== 'dentro') return;
    if (!TERMINAIS.has(code) && S.tentativas < 6) {
      S.tentativas++;
      S.aviso = 'A conexão com a mesa caiu. Tentando voltar…';
      pedir('topo', 'avisos');
      const minha = S;
      setTimeout(() => { if (S === minha) voltarParaSala(); }, 1200 * S.tentativas);
      return;
    }
    terminar(msgErro(e));
  }
  async function voltarParaSala() {
    if (S.fase !== 'dentro' || S.sala) return;
    const minha = S;
    let sala;
    try { sala = await entrarNaSala(S.codigo); } catch (e) { if (S === minha) caiu(e); return; }
    if (S !== minha || S.sala) { Promise.resolve().then(() => sala.leave()).catch(() => {}); return; }
    S.tentativas = 0;
    S.aviso = '';
    ligar(sala);
    S.ultimaPub = '';
    publicar();
    pedir();
  }
  function terminar(msg) {
    soltarSala();
    pararImagem();
    pararMapa();
    fecharVista();
    pararMidia();
    S = novo();
    erroLobby = msg || '';
    pedir();
  }

  /* ---------- quem está na sala ---------- */
  function aoMudar(lista) {
    const agora = Date.now(), pares = [];
    lista.forEach(par => {
      if (par.kind === 'agent') return;
      const p = V.limparPresenca(par.presence);
      if (!p) return;
      const eu = !!(par.isMe && par.sameTab);
      const chave = par.by ? 'u:' + par.by : 'n:' + (p.nome + '|' + (p.personagem || '')).toLowerCase().slice(0, 110);
      pares.push({ peer: par.peer, by: par.by || null, eu, outraAba: !!(par.isMe && !par.sameTab), p, chave });
      if (eu) return;
      /* rolagens: as que já estavam lá quando a pessoa apareceu entram no histórico sem alarde */
      const primeira = !S.vistos.has(par.peer);
      const vistos = S.vistos.get(par.peer) || new Set();
      S.vistos.set(par.peer, vistos);
      sinaisDoMapa(par.peer, p, chave, primeira);
      const novas = p.rolagens.filter(r => !vistos.has(r.id));
      if (!novas.length) return;
      novas.forEach(r => vistos.add(r.id));
      S.log = V.juntarLog(S.log, novas.map(r => Object.assign({}, r, {
        k: par.peer + ':' + r.id, t: primeira ? Math.min(r.t || agora, agora) : agora,
        quem: p.nome, personagem: p.personagem || '', papel: p.papel, nova: !primeira
      })));
      if (!primeira) novas.slice().reverse().forEach(r => chegou(p, chave, r));
    });
    S.pares = pares;
    const m = mestre();
    if (S.papel === 'jogador') {
      if (m) { S.mestreVisto = true; S.semMestre = false; }
      /* o mestre encerrou: o aviso fica mesmo depois que o mestre sai da sala (até alguém abrir a mesa de novo) */
      if (m && m.p.encerrada && !S.encerradaVista) { S.encerradaVista = true; A.ls.del(GUARDA); }
      else if (m && !m.p.encerrada) S.encerradaVista = false;
      seguirImagem();
      seguirMapa();
    } else if (S.papel === 'mestre') {
      S.outroMestre = !!m;
      pares.forEach(x => { if (!x.eu && x.p.papel === 'jogador' && x.p.ficha) aplicarFicha(x.chave, x.p.ficha, x.p.nome); });
    }
    if (midia()) sincronizarSons();                    /* o volume de cada um segue a pessoa (chave) */
    pedir('topo', 'avisos', 'tela', 'ligacao', 'pessoas', 'log');
    if (MV && MV.dica) MV.dica.textContent = dicaMapa();
  }
  /* O mestre da mesa: se houver dois (código repetido, outra aba), vale quem chegou primeiro. */
  function mestre() {
    const ms = S.pares.filter(x => !x.eu && x.p.papel === 'mestre');
    return ms.length ? ms.reduce((a, b) => ((b.p.desde || 0) < (a.p.desde || 0) ? b : a)) : null;
  }
  function chegou(p, chave, r) {
    if (S.papel === 'mestre' && r.tipo === 'ini' && p.papel === 'jogador') iniciativaDoJogador(chave, r.total);
    else if (!naRota()) A.aviso((p.personagem || p.nome || 'Alguém') + ': ' + (r.rot || r.expr) + ' = ' + r.total + (r.d20 === 20 ? ' (20 natural)' : r.d20 === 1 ? ' (1 natural)' : ''));
  }

  /* ---------- mestre: fichas e iniciativa que chegam ---------- */
  const lidas = new Map();     /* código da ficha -> Promise<ficha | null> */
  function decodificar(cod) {
    if (!cod) return Promise.resolve(null);
    if (!lidas.has(cod)) {
      if (lidas.size >= 60) lidas.delete(lidas.keys().next().value);
      lidas.set(cod, D.codigo.ler(cod).catch(() => null));
    }
    return lidas.get(cod);
  }
  function aplicarFicha(chave, cod, apelido) {
    if (S.aplicando.get(chave) === cod) return;
    S.aplicando.set(chave, cod);
    const m0 = A.mesas.obter(S.mesaId);
    const j0 = m0 && m0.jogadores.find(x => x.vivo === chave);
    if (j0 && j0.codigo === cod) return;                    /* a mesa já tem esta ficha (a página recarregou) */
    const minha = S;
    Promise.all([decodificar(cod), j0 && j0.codigo ? decodificar(j0.codigo) : null]).then(([nova, antiga]) => {
      if (S !== minha || S.aplicando.get(chave) !== cod) return;
      const m = A.mesas.obter(S.mesaId);
      if (!m) return;
      if (!nova) {
        if (!S.avisados.has('ler:' + chave)) { S.avisados.add('ler:' + chave); A.aviso('Não consegui ler a ficha de ' + (apelido || 'um jogador') + '. Peça para entrar de novo.', 'erro'); }
        return;
      }
      const r = V.jogadorVivo(m, chave, nova, antiga, cod, apelido);
      if (!r) return;
      if (r.cheio) {
        if (!S.avisados.has('cheio')) { S.avisados.add('cheio'); A.aviso('A campanha já tem o máximo de jogadores: ' + (apelido || 'alguém') + ' não entrou na lista.', 'erro'); }
        return;
      }
      A.mesas.salvar(m);
      mesaMudou(m, r.j);
      if (r.criado) A.aviso((apelido || 'Alguém') + ' entrou na mesa com ' + (nova.nome || 'um personagem sem nome') + '.');
      pedir('pessoas');
    });
  }
  function iniciativaDoJogador(chave, total) {
    const m = A.mesas.obter(S.mesaId);
    const r = m && V.iniciativaDeRolagem(m, chave, total);
    if (!r) return;
    const nome = r.j.nome || 'Jogador';
    if (r.cheio) { A.aviso('Iniciativa de ' + nome + ': ' + total + '. O combate está cheio e não coube na lista.', 'erro'); return; }
    A.mesas.salvar(m);
    mesaMudou(m, r.j);
    A.aviso('Iniciativa de ' + nome + ': ' + total + (r.novo ? '. Entrou no combate.' : '. A ordem do combate foi atualizada.'));
  }
  /* A campanha mudou por causa da mesa ao vivo: redesenha o Painel do Mestre ou a ficha abertos. */
  function mesaMudou(m, j) {
    const rota = location.hash;
    if ((rota === '#mesa-' + m.id || (j && rota === '#ver-' + j.id)) && !dialogoAberto()) A.quandoLivre(A.render);
  }

  /* ---------- jogador: a ficha na mesa ---------- */
  const fichaAtual = () => (S.fichaId ? A.armazem.obter(S.fichaId) : S.solta);
  let tFicha = 0;
  function agendarFicha() { clearTimeout(tFicha); tFicha = setTimeout(prepararFicha, 600); }
  async function prepararFicha() {
    if (S.papel !== 'jogador') return;
    const f = fichaAtual(), vez = ++S.vezFicha, minha = S;
    if (!f) { S.fichaCod = ''; S.cortes = []; publicar(); pedir('avisos', 'dados'); return; }
    let r;
    try { r = await V.codigoMesa(f); } catch (e) { console.error(e); r = { codigo: '', cortes: ['ficha'] }; }
    if (S !== minha || vez !== S.vezFicha) return;
    const res = V.resumoFicha(f);
    S.fichaCod = r.codigo;
    S.cortes = r.cortes;
    S.personagem = res.personagem;
    S.classe = res.classe;
    publicar();
    pedir('topo', 'avisos', 'pessoas', 'dados');
  }

  /* ---------- presença ---------- */
  function presenca() {
    const p = { v: 1, app: 'forja', papel: S.papel, nome: S.nome, desde: S.desde, rolagens: S.minhas.slice(0, V.LIM.rolagens) };
    if (S.papel === 'jogador') {
      p.ficha = V.pedacos(S.fichaCod);
      p.cortes = S.cortes.slice();
      p.personagem = S.personagem;
      p.classe = S.classe;
      if (S.mov) p.mov = S.mov;
    } else {
      const m = A.mesas.obter(S.mesaId);
      p.mesa = V.linha(m ? m.nome : '', V.LIM.mesa);
      p.ligacao = S.ligacao;
      p.tela = { ini: S.tela.ini && m ? V.telaIniciativa(m) : null, txt: S.tela.txt, img: S.tela.img, mapa: S.tela.mapa && S.mapaPub.base ? { k: S.mapaPub.base } : null };
      p.encerrada = S.encerrada;
    }
    if (S.ping) p.ping = S.ping;
    return p;
  }
  /* Só manda quando muda; a sala junta as mudanças e entrega a todos. */
  function publicar() {
    if (!S.sala) return;
    const r = V.caber(presenca());
    const json = JSON.stringify(r.obj);
    if (json === S.ultimaPub) return;
    S.ultimaPub = json;
    if (S.cortesPub.join() !== r.cortes.join()) { S.cortesPub = r.cortes; pedir('avisos'); }
    S.sala.presence(r.obj).catch(e => {
      if (S.ultimaPub === json) S.ultimaPub = '';
      if (e && e.code === 'invalid_argument') console.warn('A sala recusou a presença:', e.message);
    });
  }
  function guardarSessao() {
    if (S.fase !== 'dentro' || S.encerradaVista) return;
    A.ls.set(GUARDA, JSON.stringify({
      papel: S.papel, codigo: S.codigo, nome: S.nome, mesaId: S.mesaId, ligacao: S.ligacao,
      tela: S.papel === 'mestre' ? S.tela : null, fichaId: S.fichaId, soltaCod: S.fichaId ? '' : S.soltaCod, t: Date.now()
    }));
  }
  function sessaoGuardada() {
    try {
      const o = JSON.parse(A.ls.get(GUARDA) || 'null');
      if (o && typeof o === 'object' && Date.now() - (+o.t || 0) < VALIDADE && V.lerCodigo(o.codigo) && (o.papel === 'mestre' || o.papel === 'jogador')) return o;
    } catch (e) { /* guardado estragado */ }
    return null;
  }

  /* ---------- entrar, criar, voltar e sair ---------- */
  async function comecar(o) {
    if (S.fase !== 'fora') return;
    erroLobby = '';
    S = novo();
    S.fase = 'entrando';
    const minha = S;
    pedir();
    try {
      if (o.papel === 'mestre') await abrirComoMestre(o, minha);
      else await abrirComoJogador(o, minha);
    } catch (e) {
      if (S !== minha) return;
      if (!(e && e.code)) console.error(e);
      soltarSala();
      S = novo();
      erroLobby = msgErro(e);
      pedir();
    }
  }
  async function abrirComoMestre(o, minha) {
    Object.assign(S, { papel: 'mestre', nome: o.nome, mesaId: o.mesaId, ligacao: o.ligacao || '', desde: Date.now() });
    if (o.tela) {
      const mp = o.tela.mapa && typeof o.tela.mapa.id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(o.tela.mapa.id) ? { id: o.tela.mapa.id } : null;
      S.tela = { ini: o.tela.ini === true, txt: V.limparTela({ txt: o.tela.txt }).txt, img: V.limparTela({ img: o.tela.img }).img, mapa: mp };
      /* de volta à mesa (a página recarregou): os campos mostram o que está na tela, para dar para atualizar */
      if (S.tela.txt && !U.txt.t && !U.txt.c) U.txt = { t: S.tela.txt.t || '', c: S.tela.txt.c || '' };
      if (S.tela.img && !U.legenda) U.legenda = S.tela.img.n || '';
    }
    U.link = null;
    const codigos = o.codigo ? [o.codigo] : [V.novoCodigo(), V.novoCodigo(), V.novoCodigo()];
    for (const codigo of codigos) {
      const sala = await entrarNaSala(codigo);
      if (S !== minha) { Promise.resolve().then(() => sala.leave()).catch(() => {}); return; }
      S.codigo = codigo;
      ligar(sala);
      publicar();
      await esperar(C.fonte === 'rede' ? CHECA_COLISAO_REDE : CHECA_COLISAO);   /* dá tempo de quem já está na sala aparecer */
      if (S !== minha) return;
      if (S.sala !== sala) throw { code: 'upstream_error' };
      const outro = mestre();
      if (!outro || (o.codigo && outro.outraAba)) break;
      soltarSala();
      S.pares = []; S.vistos = new Map(); S.log = []; S.codigo = '';
      if (o.codigo) throw { code: 'mestre-ocupado' };
    }
    if (!S.sala) throw { code: 'sem-codigos' };
    S.fase = 'dentro';
    if (S.tela.img) await recuperarImagem(minha);
    if (S !== minha) return;
    guardarSessao();
    publicar();
    if (S.tela.mapa) agendarMapa(true);           /* de volta à mesa: o mapa volta para os jogadores */
    pedir();
  }
  async function abrirComoJogador(o, minha) {
    Object.assign(S, { papel: 'jogador', nome: o.nome, codigo: o.codigo, fichaId: o.fichaId || '', solta: o.solta || null, soltaCod: o.soltaCod || '', desde: Date.now() });
    const res = V.resumoFicha(fichaAtual() || {});
    S.personagem = res.personagem;
    S.classe = res.classe;
    const sala = await entrarNaSala(o.codigo);
    if (S !== minha) { Promise.resolve().then(() => sala.leave()).catch(() => {}); return; }
    ligar(sala);
    S.fase = 'dentro';
    guardarSessao();
    publicar();
    pedir();
    prepararFicha();
    setTimeout(() => { if (S === minha && S.fase === 'dentro' && !S.mestreVisto) { S.semMestre = true; pedir('avisos'); } }, C.fonte === 'rede' ? ESPERA_MESTRE_REDE : ESPERA_MESTRE);
  }
  function falhaForm(msg, fk) {
    erroLobby = msg;
    pedir();
    setTimeout(() => { const el = [...document.querySelectorAll('[data-fk]')].find(x => x.dataset.fk === fk); if (el) el.focus(); }, 60);
  }
  async function criar() {
    const c = U.criar;
    const nome = V.linha(c.nome || '', V.LIM.nome) || 'Mestre';
    let ligacao = '';
    if (c.ligacao.trim()) {
      ligacao = V.link(c.ligacao);
      if (!ligacao) { falhaForm('O link da ligação precisa começar com https:// (copie o convite do Discord, Meet ou Zoom).', 'vc-link'); return; }
    }
    let m = c.mesa !== '__nova' ? A.mesas.obter(c.mesa) : null;
    if (!m) {
      m = D.mesa.nova(V.linha(c.nova, 80) || 'Mesa ao vivo');
      A.mesas.salvar(m);
      c.mesa = m.id;
      c.nova = '';
    }
    if (V.linha(c.nome || '', V.LIM.nome)) A.ls.set(GUARDA_NOME, nome);
    await comecar({ papel: 'mestre', nome, mesaId: m.id, ligacao });
  }
  async function entrar() {
    const e = U.entrar;
    const codigo = V.lerCodigo(e.codigo);
    if (!codigo) { falhaForm('O código da mesa tem 6 letras e números, como K7Q2PX. Peça para quem vai mestrar.', 've-cod'); return; }
    const nome = V.linha(e.nome || '', V.LIM.nome);
    if (!nome) { falhaForm('Escreva um apelido para a mesa saber quem você é.', 've-nome'); return; }
    let fichaId = '', solta = null, soltaCod = '';
    if (e.modo === 'salva') {
      const f = A.armazem.obter(e.fichaId);
      if (!f) { falhaForm('Escolha uma das suas fichas.', 've-sel'); return; }
      fichaId = f.id;
    } else {
      clearTimeout(tLer);
      let f = null;
      try { f = e.texto.trim() ? await D.codigo.ler(e.texto) : null; } catch (x) { e.erro = x && x.motivo ? x.message : 'Não consegui ler esse código.'; }
      if (!f) { falhaForm(e.erro || 'Cole o código da sua ficha (começa com FORJA1). Na sua ficha, use o botão "Código da ficha".', 've-ficha'); return; }
      e.lida = f;
      e.erro = '';
      if (e.guardar) {
        const a = D.codigo.assinatura(f);
        const ja = A.armazem.lista().find(x => D.codigo.assinatura(x) === a);
        if (ja) fichaId = ja.id; else { A.armazem.salvar(f); fichaId = f.id; }
      } else { solta = f; soltaCod = e.texto.trim().slice(0, 9000); }
    }
    A.ls.set(GUARDA_NOME, nome);
    await comecar({ papel: 'jogador', codigo, nome, fichaId, solta, soltaCod });
  }
  async function voltar(u) {
    if (u.papel === 'mestre') {
      if (!A.mesas.obter(u.mesaId)) { A.ls.del(GUARDA); erroLobby = 'A campanha dessa mesa não está mais no Painel do Mestre.'; pedir(); return; }
      await comecar({ papel: 'mestre', codigo: u.codigo, nome: V.linha(u.nome, V.LIM.nome) || 'Mestre', mesaId: u.mesaId, ligacao: V.link(u.ligacao), tela: u.tela });
      return;
    }
    let solta = null;
    if (!u.fichaId && u.soltaCod) { try { solta = await D.codigo.ler(u.soltaCod); } catch (e) { solta = null; } }
    if (u.fichaId ? !A.armazem.obter(u.fichaId) : !solta) {
      A.ls.del(GUARDA);
      erroLobby = 'A ficha usada nessa mesa não está mais aqui. Entre de novo com o código da mesa e a ficha.';
      U.entrar.codigo = u.codigo;
      pedir();
      return;
    }
    await comecar({ papel: 'jogador', codigo: u.codigo, nome: V.linha(u.nome, V.LIM.nome) || 'Jogador', fichaId: u.fichaId || '', solta, soltaCod: u.soltaCod || '' });
  }
  function sair() {
    A.ls.del(GUARDA);
    soltarSala();
    pararImagem();
    pararMapa();
    fecharVista();
    pararMidia();
    S = novo();
    erroLobby = '';
    pedir();
  }
  function encerrar() {
    A.confirmar('Encerrar a mesa ao vivo?', 'Os jogadores recebem o aviso de que a mesa acabou, a tela do mestre se apaga e o código para de valer. A campanha continua no Painel do Mestre, com os jogadores e as fichas que chegaram.', 'Encerrar mesa', () => {
      S.encerrada = true;
      if (S.tela.mapa) { S.tela.mapa = null; apagarDocsMapa(); }
      publicar();
      apagarImagem();
      const minha = S;
      setTimeout(() => { if (S === minha) { sair(); A.aviso('Mesa encerrada.'); } }, 800);
    }, true);
  }

  /* ---------- imagem do mestre (banco: mesas-ao-vivo/<id do mestre>) ---------- */
  const docImagem = uid => C.db.doc('mesas-ao-vivo/' + uid);
  async function podeImagem() {
    if (C.pode !== null) return C.pode;
    if (!C.db || !C.uid) return (C.pode = false);
    let r = null;
    try { r = C.user && typeof C.user.can === 'function' ? await C.user.can('data.write') : null; } catch (e) { r = null; }
    C.pode = r !== false;                 /* null: o Claude não disse; tenta e trata a recusa */
    return C.pode;
  }
  function comprimir(arquivo) {
    return new Promise((ok, falha) => {
      if (!/^image\//.test(arquivo.type || '')) { falha(new Error('tipo')); return; }
      const url = URL.createObjectURL(arquivo);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const cv = document.createElement('canvas'), ctx = cv.getContext('2d');
        let lado = IMG_LADO, q = 0.82, saida = '';
        for (let i = 0; i < 10; i++) {
          const esc = Math.min(1, lado / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
          cv.width = Math.max(1, Math.round((img.naturalWidth || 1) * esc));
          cv.height = Math.max(1, Math.round((img.naturalHeight || 1) * esc));
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, cv.width, cv.height);
          ctx.drawImage(img, 0, 0, cv.width, cv.height);
          saida = cv.toDataURL('image/jpeg', q);
          if (saida.length <= IMG_MAX) break;
          if (q > 0.6) q -= 0.08; else lado = Math.round(lado * 0.78);
        }
        if (saida.length <= IMG_MAX && IMG_OK.test(saida)) ok({ url: saida, w: cv.width, h: cv.height }); else falha(new Error('grande'));
      };
      img.onerror = () => { URL.revokeObjectURL(url); falha(new Error('ler')); };
      img.src = url;
    });
  }
  const novoK = () => (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)).slice(0, 20);
  async function escolherImagem(arquivo) {
    if (!arquivo || S.imgOcupada || S.papel !== 'mestre') return;
    if (!(await podeImagem())) { A.aviso('Sua conta não pode guardar imagens neste app.', 'erro'); pedir('controles'); return; }
    if (arquivo.size > 25 * 1024 * 1024) { A.aviso('Imagem grande demais (até 25 MB).', 'erro'); return; }
    const minha = S;
    S.imgOcupada = true;
    pedir('controles');
    try {
      const r = await comprimir(arquivo);
      const k = novoK(), n = V.linha(U.legenda, V.LIM.legenda);
      await docImagem(C.uid).set({ k, url: r.url, codigo: S.codigo, w: r.w, h: r.h, t: Date.now() });
      if (S !== minha) return;
      S.imagem = { k, url: r.url };
      S.tela.img = { k, n };
      publicar();
      guardarSessao();
      A.aviso('A imagem está na tela de todo mundo.');
    } catch (e) {
      const code = e && e.code;
      if (code === 'invalid_argument') { C.pode = false; A.aviso('Sua conta não pode guardar imagens neste app (precisa de acesso de Colaborador ou Editor).', 'erro'); }
      else if (code === 'quota_exceeded') A.aviso('O espaço do app acabou: não deu para mandar a imagem.', 'erro');
      else if (e && e.message === 'tipo') A.aviso('Esse arquivo não é uma imagem.', 'erro');
      else if (e && e.message === 'grande') A.aviso('Não consegui deixar essa imagem pequena o bastante. Tente uma menor.', 'erro');
      else A.aviso('Não consegui mandar a imagem agora. Tente de novo.', 'erro');
    } finally {
      if (S === minha) { S.imgOcupada = false; pedir('controles', 'tela'); }
    }
  }
  function apagarImagem() {
    if (!S.tela.img && !S.imagem) return;
    S.tela.img = null;
    S.imagem = null;
    publicar();
    guardarSessao();
    if (C.db && C.uid) docImagem(C.uid).delete().catch(() => {});
    pedir('controles', 'tela');
  }
  /* O mestre voltou para a mesa: a imagem ainda está no banco? */
  async function recuperarImagem(minha) {
    let o = null;
    try { await capacidades(); o = C.db && C.uid ? (await docImagem(C.uid).get()).data() : null; } catch (e) { o = null; }
    if (S !== minha) return;
    const ok = o && o.k === S.tela.img.k && o.codigo === S.codigo && typeof o.url === 'string' && IMG_OK.test(o.url);
    if (ok) S.imagem = { k: o.k, url: o.url }; else S.tela.img = null;
  }
  /* Jogador: acompanha a imagem do mestre (o documento dele no banco). */
  function seguirImagem() {
    const gm = mestre();
    const alvo = gm && gm.by && gm.p.tela && gm.p.tela.img && C.db ? gm.by : '';
    if (alvo === S.imgPara) return;
    pararImagem();
    S.imgPara = alvo;
    if (!alvo) return;
    const minha = S;
    try {
      S.imgDesligar = docImagem(alvo).onSnapshot(snap => {
        if (S !== minha) return;
        const o = snap.exists ? snap.data() : null;
        S.imagemRemota = o && typeof o.k === 'string' && o.codigo === S.codigo && typeof o.url === 'string' && o.url.length < 400000 && IMG_OK.test(o.url) ? { k: o.k, url: o.url } : null;
        pedir('tela');
      }, () => { if (S === minha) { S.imagemRemota = null; pedir('tela'); } });
    } catch (e) { S.imgPara = ''; }
  }
  function pararImagem() {
    if (S.imgDesligar) { try { S.imgDesligar(); } catch (e) { /* já parou */ } }
    S.imgDesligar = null;
    S.imgPara = '';
    S.imagemRemota = null;
  }

  /* ---------- o mapa na mesa ----------
     O mestre escolhe um mapa da campanha (Painel do Mestre > Mapas) e ele aparece para todos. O mapa vai em
     dois documentos do mestre: mapas-ao-vivo/<id> (a parte fixa: terreno, objetos e imagem, sem o que só o
     mestre vê) e mapas-estado/<id> (as fichas que os jogadores podem ver e a névoa). A presença do mestre leva
     só a marca da versão (tela.mapa.k). O jogador pede para mover a ficha dele pela presença (mov) e o
     mestre confere (D.mapa.pedidoValido) e aplica; o sinal (ping) vai na presença de quem clicou. */
  const MP = D.mapa;
  const CORES_PING = ['#ffd166', '#4cc9f0', '#ff6b9a', '#7ee081', '#ff9f43', '#c084fc', '#5eead4', '#f9a8d4'];
  const OPC_VIVO = { letra: 'g', pincel: 2, objeto: 'arvore', tamObj: 0, nevoa: 'revelar', forma: 'pincel', borracha: 'objetos' };
  const LIMITE_MAPA = 236 * 1024;              /* um documento da conta guarda até 240 KB */
  const ESPERA_PEDIDO = 6000;                  /* a posição pedida pelo jogador espera a resposta do mestre até 6 s */
  const docMapa = uid => C.db.doc('mapas-ao-vivo/' + uid);
  const docEstadoMapa = uid => C.db.doc('mapas-estado/' + uid);
  function novoPub() { return { base: '', estado: '', rodando: false, denovo: false, proxBase: 0, avisou: false }; }
  const mapasDaMesa = () => A.mapas.lista().filter(x => x.mesaId === S.mesaId);
  const mapaVivo = () => (S.papel === 'mestre' && S.tela.mapa ? A.mapas.obter(S.tela.mapa.id) : null);
  const mapaNaTela = () => (S.papel === 'mestre' ? mapaVivo() : S.mapaVista);
  const minhaChave = () => { const x = S.pares.find(p => p.eu); return x ? x.chave : ''; };
  function corPessoa(chave) {
    let n = 0;
    for (let i = 0; i < chave.length; i++) n = (Math.imul(n, 31) + chave.charCodeAt(i)) >>> 0;
    return CORES_PING[1 + n % (CORES_PING.length - 1)];
  }

  /* mestre: pôr, trocar e tirar o mapa da tela */
  function mostrarMapa(id) {
    if (S.papel !== 'mestre' || S.fase !== 'dentro') return false;
    const m = A.mapas.obter(id);
    if (!m || m.mesaId !== S.mesaId) return false;
    if (!C.db || !C.uid || C.pode === false) { A.aviso('Sua conta não pode mandar mapas para a mesa neste app (precisa de acesso de Colaborador ou Editor).', 'erro'); return false; }
    if (S.tela.mapa && S.tela.mapa.id === m.id) return true;
    S.tela.mapa = { id: m.id };
    S.mapaPub = novoPub();
    guardarSessao();
    agendarMapa(true);
    pedir('mapa', 'tela', 'controles');
    return true;
  }
  function tirarMapa(calado) {
    if (!S.tela.mapa) return;
    S.tela.mapa = null;
    S.mapaPub = novoPub();
    clearTimeout(tMapa);
    tMapa = 0;
    publicar();
    guardarSessao();
    apagarDocsMapa();
    pedir('mapa', 'tela', 'controles');
    if (!calado) A.aviso('O mapa saiu da tela dos jogadores.');
  }
  function apagarDocsMapa() {
    if (!C.db || !C.uid) return;
    docMapa(C.uid).delete().catch(() => {});
    docEstadoMapa(C.uid).delete().catch(() => {});
  }
  /* manda o que mudou (um envio por vez; o que mudar no meio vai logo depois) */
  let tMapa = 0;
  function agendarMapa(rapido) {
    if (S.papel !== 'mestre' || S.fase !== 'dentro' || !S.tela.mapa) return;
    if (rapido) { clearTimeout(tMapa); tMapa = 0; enviarMapa(); return; }
    if (!tMapa) tMapa = setTimeout(() => { tMapa = 0; enviarMapa(); }, 180);
  }
  async function enviarMapa() {
    const P = S.mapaPub, minha = S;
    if (P.rodando) { P.denovo = true; return; }
    P.rodando = true;
    try { await passoMapa(minha, P); } catch (e) { if (S === minha && S.mapaPub === P) falhaMapa(e, P); }
    P.rodando = false;
    if (S === minha && S.mapaPub === P && P.denovo) { P.denovo = false; agendarMapa(); }
  }
  async function passoMapa(minha, P) {
    if (!S.tela.mapa || !C.db || !C.uid) return;
    const m = mapaVivo();
    if (!m) {
      if (A.mapas.estado() !== 'conectando') { tirarMapa(true); A.aviso('O mapa que estava na mesa não existe mais.'); }
      return;
    }
    const base = MP.paraJogadores(m), bj = JSON.stringify(base);
    if (bj.length > LIMITE_MAPA) { tirarMapa(true); A.aviso('Este mapa ficou grande demais para a mesa ao vivo. Use uma imagem de fundo menor (Configurar, no editor do mapa).', 'erro'); return; }
    const k = MP.resumo(bj);
    if (k !== P.base) {
      const falta = P.proxBase - Date.now();
      if (falta > 0) setTimeout(() => { if (S === minha && S.mapaPub === P) agendarMapa(); }, falta + 30);
      else {
        await docMapa(C.uid).set({ k, codigo: S.codigo, t: Date.now(), b: base });
        if (S !== minha || S.mapaPub !== P) return;
        const primeira = !P.base;
        P.base = k;
        P.proxBase = Date.now() + (bj.length > 60000 ? 2500 : 500);   /* com imagem, no máximo a cada 2,5 s */
        publicar();
        if (primeira) A.aviso('O mapa está na tela de todo mundo.');
      }
    }
    if (!P.base) return;                       /* a parte fixa vai primeiro */
    const e = MP.estadoVivo(m, A.mesas.obter(S.mesaId)), ej = P.base + '|' + JSON.stringify(e);
    if (ej === P.estado) return;
    await docEstadoMapa(C.uid).set({ k: P.base, codigo: S.codigo, t: Date.now(), e });
    if (S === minha && S.mapaPub === P) P.estado = ej;
  }
  function falhaMapa(e, P) {
    const code = e && e.code;
    if (code === 'invalid_argument' || code === 'permission_denied' || code === 'not_permitted') {
      C.pode = false;
      tirarMapa(true);
      A.aviso('Sua conta não pode mandar mapas para a mesa neste app (precisa de acesso de Colaborador ou Editor).', 'erro');
    } else if (code === 'quota_exceeded') {
      tirarMapa(true);
      A.aviso('O espaço do app acabou: não deu para mandar o mapa.', 'erro');
    } else {
      if (!P.avisou) { P.avisou = true; A.aviso('Não consegui atualizar o mapa dos jogadores agora. Tentando de novo…', 'erro'); }
      const minha = S;
      setTimeout(() => { if (S === minha && S.mapaPub === P) agendarMapa(); }, 4000);
    }
  }

  /* jogador: acompanha os dois documentos do mestre */
  function seguirMapa() {
    const gm = mestre();
    const alvo = gm && gm.by && gm.p.tela && gm.p.tela.mapa && C.db ? gm.by : '';
    if (alvo === S.mapaPara) return;
    pararMapa();
    S.mapaPara = alvo;
    if (alvo) {
      const minha = S;
      const ouvir = (d, fn) => {
        try { S.mapaDesligar.push(d.onSnapshot(snap => { if (S === minha) fn(snap.exists ? snap.data() : null); }, () => { if (S === minha) fn(null); })); }
        catch (e) { /* esta página não lê o banco */ }
      };
      ouvir(docMapa(alvo), o => {
        S.mapaBase = o && o.codigo === S.codigo && typeof o.k === 'string' ? MP.limparBase(o.b) : null;
        montarMapaJogador();
      });
      ouvir(docEstadoMapa(alvo), o => {
        S.mapaEstado = o && o.codigo === S.codigo && o.e && typeof o.e === 'object' ? o.e : null;
        montarMapaJogador();
      });
    }
    pedir('mapa', 'tela');
  }
  function pararMapa() {
    S.mapaDesligar.forEach(f => { try { f(); } catch (e) { /* já parou */ } });
    S.mapaDesligar = [];
    S.mapaPara = '';
    S.mapaBase = null;
    S.mapaEstado = null;
    S.mapaVista = null;
  }
  function montarMapaJogador() {
    const b = S.mapaBase, antes = S.mapaVista;
    S.mapaVista = b ? MP.montarVista(b, S.mapaEstado ? MP.limparEstado(S.mapaEstado, b.cols, b.lins) : null) : null;
    if (!antes !== !S.mapaVista || (antes && S.mapaVista && antes.id !== S.mapaVista.id)) { pedir('mapa'); return; }
    if (MV) { MV.vista.chegou(); if (MV.dica) MV.dica.textContent = dicaMapa(); }
  }
  function pedirMovimento(id, x, y) {
    S.mov = { id, x, y, n: ++S.movN };
    publicar();
    setTimeout(() => { if (MV) MV.vista.chegou(); }, ESPERA_PEDIDO + 100);   /* sem resposta: a ficha volta */
  }
  function mandarPing(x, y) {
    S.ping = { x, y, t: Date.now() };
    publicar();
  }
  /* O que chegou na presença de alguém: sinal no mapa e (para o mestre) pedido de movimento.
     O que já estava lá quando a pessoa apareceu não vale de novo. */
  function sinaisDoMapa(peer, p, chave, primeira) {
    if (p.ping) {
      const t0 = S.vistosPing.get(peer);
      S.vistosPing.set(peer, p.ping.t);
      if (!primeira && t0 !== p.ping.t && MV && mapaNaTela()) {
        const gm = p.papel === 'mestre';
        MV.vista.ping(p.ping.x, p.ping.y, gm ? CORES_PING[0] : corPessoa(chave), gm ? (p.nome || 'Mestre') : (p.personagem || p.nome));
      }
    }
    if (S.papel === 'mestre' && p.papel === 'jogador' && p.mov) {
      const n0 = S.vistosMov.get(peer);
      S.vistosMov.set(peer, p.mov.n);
      if (!primeira && n0 !== p.mov.n) aplicarMovimento(chave, p.mov);
    }
  }
  /* pedido recusado (ficha de outra pessoa, mapa travado): nada muda, e a ficha do jogador volta sozinha */
  function aplicarMovimento(chave, mov) {
    const m = mapaVivo();
    const f = m && MP.pedidoValido(m, A.mesas.obter(S.mesaId), chave, mov);
    if (!f || (f.x === mov.x && f.y === mov.y)) return;
    MP.moverFicha(m, f.id, mov.x, mov.y);
    A.mapas.salvar(m, true);                   /* A.mapas.aoSalvar (lá embaixo) manda para os jogadores */
  }

  /* A vista do mapa na mesa: uma por página, guardada entre os redesenhos (câmera, seleção e animações). */
  let MV = null;
  function vistaDoMapa() {
    const gm = S.papel === 'mestre', chave = S.codigo + '|' + S.papel + '|' + S.desde;
    if (MV && MV.chave === chave) return MV;
    fecharVista();
    let antes = null;
    const op = gm ? {
      modo: 'mestre', mapa: mapaVivo, mesa: () => A.mesas.obter(S.mesaId), opc: OPC_VIVO, ferramenta: 'mover',
      barra: ['mover', 'regua', 'ping', 'revelar', 'esconder'], corPing: CORES_PING[0], cls: 'vivo-vista',
      antes: () => { const m = mapaVivo(); antes = m ? JSON.stringify({ fichas: m.fichas, nevoa: m.nevoa }) : null; },
      depois: () => { const m = mapaVivo(); if (m) A.mapas.salvar(m, true); pintarLadoMapa(); },
      desfazer: () => { const m = mapaVivo(); if (m && antes) { Object.assign(m, JSON.parse(antes)); A.mapas.salvar(m, true); } },
      aoSelecionar: () => pintarLadoMapa(),
      aoSoltar: (dado, x, y) => {
        const m = mapaVivo();
        if (!m) return;
        const r = A.mapaPorNoMapa(m, dado, x, y);
        if (!r) { A.aviso('Este mapa já tem o máximo de ' + MP.LIM.fichas + ' fichas.'); return; }
        if (r.f) A.mapas.salvar(m, true); else A.aviso(dado.nome + ' já está no mapa.');
        MV.vista.selecionar({ tipo: 'ficha', id: (r.f || r.ja).id });
      },
      aoPing: mandarPing
    } : {
      modo: 'jogador', mapa: () => S.mapaVista, eu: minhaChave, opc: OPC_VIVO, ferramenta: 'mover',
      barra: ['mover', 'regua', 'ping'], cls: 'vivo-vista',
      get corPing() { return corPessoa(minhaChave()); },
      aoMoverFicha: pedirMovimento, aoPing: mandarPing
    };
    MV = { chave, vista: A.mapaVista(op), mapaId: '', dica: null, lado: gm ? h('aside.vivo-mapa-lado', { 'aria-label': 'Fichas do mapa' }) : null };
    return MV;
  }
  function fecharVista() {
    if (!MV) return;
    MV.vista.destruir();
    MV = null;
  }
  const ctxMapa = () => ({
    mapa: mapaVivo, mesa: () => A.mesas.obter(S.mesaId), vista: MV.vista,
    mexer: fn => { const m = mapaVivo(); if (!m) return; fn(m); A.mapas.salvar(m, true); pintarLadoMapa(); MV.vista.desenhar(); }
  });
  /* o painel do lado (mestre): a ficha escolhida e a lista da campanha para pôr no mapa */
  function pintarLadoMapa(seLivre) {
    if (!MV || !MV.lado || !mapaVivo()) return;
    if (seLivre && MV.lado.contains(document.activeElement)) return;    /* alguém digitando ali: depois */
    const ctx = ctxMapa();
    A.trocar(MV.lado, A.mapaPainelSelecao(ctx), h('section.mapa-lado-fichas', null, h('h3', null, A.icone('grupo'), 'Fichas'), A.mapaPainelFichas(ctx)));
  }
  function dicaMapa() {
    const m = mapaNaTela();
    if (!m) return '';
    if (S.papel === 'mestre') {
      return 'Arraste as fichas; a névoa (Revelar e Esconder) muda o que os jogadores veem na hora. ' +
        (m.livre ? 'Cada jogador também move a ficha do próprio personagem.' : 'Só você move as fichas agora.');
    }
    const eu = minhaChave(), minha = m.fichas.some(f => f.dono && f.dono === eu);
    return (!minha ? 'O mestre ainda não pôs o seu personagem no mapa. ' :
      m.livre ? 'Arraste a sua ficha (a do anel azul) para andar. ' : 'O mestre travou as fichas: só ele move agora. ') +
      'A régua mede distâncias (cada quadrado vale 1,5 m) e o sinal mostra um ponto para a mesa toda.';
  }

  /* ---------- voz (só fora do Claude: a sala de js/rede.js traz sala.midia) ---------- */
  const midia = () => (S.sala && S.sala.midia) || null;
  const novaVoz = () => ({ on: false, mudo: false, pedindo: false, stream: null, track: null, erro: '', bloqueado: false, ctx: null, an: null, buf: null });
  let VZ = novaVoz();                          /* a minha voz */
  const sons = new Map();                      /* peer -> <audio> com a voz da pessoa */
  const volumes = new Map();                   /* chave da pessoa -> volume de 0 a 1 (vale também depois de uma reconexão) */
  const FALA_REMOTA = 0.02, FALA_LOCAL = 0.03, FALA_SEGURA = 450;
  const ultimaFala = new Map();
  let falandoAgora = new Set(), tFala = 0;
  const viva = t => (t && t.readyState === 'live' ? t : null);

  function erroMic(e) {
    const n = e && e.name;
    if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError') return 'O navegador não deixou usar o microfone. Clique no cadeado (ou no ícone do microfone) ao lado do endereço, permita o microfone e tente de novo. Ou entre só para ouvir.';
    if (n === 'NotFoundError' || n === 'DevicesNotFoundError' || n === 'OverconstrainedError') return 'Não achei nenhum microfone neste aparelho. Dá para entrar só para ouvir.';
    if (n === 'NotReadableError' || n === 'TrackStartError' || n === 'AbortError') return 'O microfone está ocupado por outro programa (ou travou). Feche o outro programa e tente de novo.';
    return 'Não consegui ligar o microfone. Tente de novo ou entre só para ouvir.';
  }
  /* Entra na voz com microfone (ouvinte = false) ou só para ouvir. Sempre a partir de um clique: o navegador exige. */
  async function entrarVoz(ouvinte) {
    if (VZ.pedindo || !midia()) return;
    const ja = VZ.on;
    VZ.erro = '';
    destravarSom();
    if (!ouvinte && !VZ.track) {
      const md = navigator.mediaDevices;
      if (!md || typeof md.getUserMedia !== 'function') {
        VZ.erro = 'Neste endereço o navegador não libera o microfone. Abra a Forja por https:// ou pelo arquivo no computador.';
        pedir('ligacao');
        return;
      }
      const minha = S, vz = VZ;
      vz.pedindo = true;
      pedir('ligacao', 'topo');
      let stream = null;
      try { stream = await md.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false }); }
      catch (e) { vz.erro = erroMic(e); }
      vz.pedindo = false;
      const track = stream ? stream.getAudioTracks()[0] : null;
      if (S !== minha || VZ !== vz || S.fase !== 'dentro' || !track) {      /* saiu enquanto o navegador perguntava, ou não deu */
        if (stream) stream.getTracks().forEach(t => t.stop());
        if (S === minha) pedir('ligacao', 'topo');
        return;
      }
      VZ.stream = stream;
      VZ.track = track;
      track.addEventListener('ended', () => { if (VZ.track === track) micCaiu(); });
      medirMeuSom(stream);
    }
    VZ.on = true;
    VZ.mudo = false;
    if (VZ.track) VZ.track.enabled = true;
    aplicarVoz();
    sincronizarSons();
    ritmoFala();
    pedir('ligacao', 'topo', 'pessoas');
    A.aviso(ja ? 'Microfone ligado.' : VZ.track ? 'Você entrou na voz.' : 'Você está ouvindo a mesa. Para falar, ligue o microfone.');
  }
  function micCaiu() {
    soltarMic();
    VZ.mudo = false;
    VZ.erro = 'O microfone parou (foi desconectado ou outro programa pegou). Você continua ouvindo a mesa.';
    aplicarVoz();
    pedir('ligacao', 'topo', 'pessoas');
  }
  function soltarMic() {
    if (VZ.stream) VZ.stream.getTracks().forEach(t => { try { t.stop(); } catch (e) { /* já parou */ } });
    const ctx = VZ.ctx;
    if (ctx) Promise.resolve().then(() => ctx.close()).catch(() => {});
    Object.assign(VZ, { stream: null, track: null, ctx: null, an: null, buf: null });
  }
  function sairVoz() {
    soltarMic();
    VZ = novaVoz();
    aplicarVoz();
    sincronizarSons();
    ritmoFala();
    pedir('ligacao', 'topo', 'pessoas');
  }
  function alternarMudo() {
    if (!VZ.on) return;
    if (!VZ.track) { entrarVoz(false); return; }
    VZ.mudo = !VZ.mudo;
    VZ.track.enabled = !VZ.mudo;                 /* desligado manda silêncio: a ligação continua aberta */
    aplicarVoz();
    pedir('ligacao', 'topo', 'pessoas');
  }
  /* Passa a voz para a sala (de novo, quando a sala volta de uma queda). */
  function aplicarVoz() {
    const md = midia();
    if (!md) return;
    md.definirAudio(viva(VZ.track));
    md.definirVoz({ on: VZ.on, mudo: VZ.mudo || !VZ.track, ouvinte: VZ.on && !VZ.track });
  }
  /* A voz de cada pessoa toca num <audio> fora da tela do app: redesenhar a mesa não corta o som. */
  function caixaSons() {
    let el = document.getElementById('vivo-sons');
    if (!el) { el = h('div', { id: 'vivo-sons', hidden: true }); document.body.append(el); }
    return el;
  }
  function tocar(el) {
    let p = null;
    try { p = el.play(); } catch (e) { p = null; }
    if (p && typeof p.catch === 'function') p.catch(e => { if (e && e.name === 'NotAllowedError' && VZ.on && !VZ.bloqueado) { VZ.bloqueado = true; pedir('ligacao'); } });
  }
  function destravarSom() {
    VZ.bloqueado = false;
    sons.forEach(el => { if (el.paused) tocar(el); });
  }
  const volumeDe = chave => (volumes.has(chave) ? volumes.get(chave) : 1);
  function mudarVolume(chave, v) {
    const n = Math.max(0, Math.min(100, Number(v) || 0)) / 100;
    volumes.set(chave, n);
    S.pares.forEach(x => { const el = x.chave === chave ? sons.get(x.peer) : null; if (el) el.volume = n; });
  }
  function sincronizarSons() {
    const md = midia(), vivos = new Set();
    (md ? md.remotos() : []).forEach(r => {
      if (!r.audio) return;
      vivos.add(r.peer);
      let el = sons.get(r.peer);
      if (!el) { el = document.createElement('audio'); el.autoplay = true; caixaSons().append(el); sons.set(r.peer, el); }
      if (el.srcObject !== r.audio) { el.srcObject = r.audio; tocar(el); }
      const x = S.pares.find(p => p.peer === r.peer);
      el.muted = !(VZ.on && r.voz.on);           /* só toca a voz de quem está na voz, e só se você também está */
      el.volume = x ? volumeDe(x.chave) : 1;
    });
    sons.forEach((el, peer) => { if (!vivos.has(peer)) { el.srcObject = null; el.remove(); sons.delete(peer); } });
  }
  /* Quem está falando: a bolinha da pessoa acende (medido umas 4 vezes por segundo, só com você na voz). */
  function ritmoFala() {
    const precisa = VZ.on && !!midia();
    if (precisa && !tFala) tFala = setInterval(medirFala, 220);
    else if (!precisa && tFala) { clearInterval(tFala); tFala = 0; ultimaFala.clear(); marcarFala(new Set()); }
  }
  function medirMeuSom(stream) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx(), an = ctx.createAnalyser();
      an.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(an);
      if (ctx.state === 'suspended' && ctx.resume) ctx.resume().catch(() => {});
      Object.assign(VZ, { ctx, an, buf: new Uint8Array(an.fftSize) });
    } catch (e) { /* sem medidor: a sua bolinha não acende, o resto funciona */ }
  }
  function meuNivel() {
    if (!VZ.an) return 0;
    VZ.an.getByteTimeDomainData(VZ.buf);
    let s = 0;
    for (let i = 0; i < VZ.buf.length; i++) { const x = (VZ.buf[i] - 128) / 128; s += x * x; }
    return Math.sqrt(s / VZ.buf.length);
  }
  function medirFala() {
    const md = midia();
    if (!md || !VZ.on) { ritmoFala(); return; }
    const agora = Date.now();
    md.remotos().forEach(r => { if (r.voz.on && !r.voz.mudo && md.nivel(r.peer) > FALA_REMOTA) ultimaFala.set(r.peer, agora); });
    if (VZ.track && !VZ.mudo && meuNivel() > FALA_LOCAL) ultimaFala.set(md.eu(), agora);
    const l = new Set();
    ultimaFala.forEach((t, peer) => { if (agora - t < FALA_SEGURA) l.add(peer); else ultimaFala.delete(peer); });
    marcarFala(l);
  }
  function marcarFala(l) {
    const mudou = l.size !== falandoAgora.size || [...l].some(p => !falandoAgora.has(p));
    falandoAgora = l;
    if (!mudou || !naRota()) return;
    document.querySelectorAll('[data-voz]').forEach(el => el.classList.toggle('falando', l.has(el.dataset.voz)));
  }
  /* Mudou a voz de alguém (entrou na voz, ligou o microfone, a ligação direta abriu...). */
  function midiaMudou() {
    sincronizarSons();
    pedir('ligacao', 'pessoas');
  }
  /* A voz de uma pessoa da lista: null (fora da voz) ou { mudo, ouvinte, ligacao }. */
  function vozDe(md, x) {
    if (!md) return null;
    if (x.eu) return VZ.on ? { mudo: VZ.mudo || !VZ.track, ouvinte: !VZ.track, ligacao: 'direta' } : null;
    const r = md.remoto(x.peer);
    return r && r.voz.on ? { mudo: r.voz.mudo, ouvinte: !!r.voz.ouvinte, ligacao: r.ligacao } : null;
  }
  const icoVoz = v => (v.ouvinte ? 'fone' : v.mudo ? 'mudo' : 'microfone');
  const rotuloVoz = v => (v.ouvinte ? 'Na voz, só ouvindo' : v.mudo ? 'Na voz, com o microfone desligado' : 'Na voz');

  /* Saiu da mesa: desliga o microfone e as vozes dos outros. */
  function pararMidia() {
    soltarMic();
    VZ = novaVoz();
    ritmoFala();
    sincronizarSons();
  }

  /* ---------- dados ---------- */
  /* Junta o modo escolhido com o que a ficha manda: vantagem e desvantagem juntas se anulam (regra do livro). */
  function modoFinal(escolhido, vant, desv) {
    const v = escolhido === 'vantagem' || vant.length > 0, dv = escolhido === 'desvantagem' || desv.length > 0;
    return { modo: v && dv ? 'normal' : v ? 'vantagem' : dv ? 'desvantagem' : 'normal',
      nota: vant.map(x => 'vantagem: ' + x).concat(desv.map(x => 'desvantagem: ' + x)).join('; ') };
  }
  function rolarTeste(tipo, d) {
    const u = U.dado, vant = [], desv = [];
    let mod, rot, atr;
    if (tipo === 'ini') { mod = d.iniciativa; rot = 'Iniciativa'; atr = 'des'; d.iniVant.forEach(x => vant.push(x)); }
    else if (tipo === 'per') {
      const x = d.per[u.per] || d.pericias[0];
      mod = x.v; rot = x.n; atr = x.atr;
      if (x.id === 'furt' && d.furtDesv) desv.push('armadura');
    } else { mod = d.salv[u.tr].v; rot = 'TR de ' + D.ATRN[u.tr].n; atr = u.tr; }
    if (d.armSemTreino && (atr === 'for' || atr === 'des')) desv.push('armadura sem treino');
    const mf = modoFinal(u.modo, vant, desv);
    registrar(V.rolarD20(mod, mf.modo), { rot, tipo: tipo === 'ini' ? 'ini' : '', nota: mf.nota });
  }
  function rolarAtaque(a, d) {
    const mf = modoFinal(U.dado.modo, [], d.armSemTreino && (a.atr === 'for' || a.atr === 'des') ? ['armadura sem treino'] : []);
    registrar(V.rolarD20(a.atq, mf.modo), { rot: 'Ataque: ' + a.n, tipo: 'atq', nota: mf.nota });
  }
  const temDados = s => /\d*d\d+/i.test(String(s));
  /* Acerto crítico (2024): os dados de dano rolam duas vezes; o modificador entra uma vez só. */
  const dobrar = s => String(s).replace(/(\d*)d(\d+)/gi, (_, n, f) => 2 * parseInt(n || '1', 10) + 'd' + f);
  function rolarDano(a, critico) {
    const res = V.rolar(critico ? dobrar(a.dano) : a.dano);
    if (!res) { A.aviso('Não consegui rolar ' + a.dano + '.', 'erro'); return; }
    registrar(res, { rot: (critico ? 'Dano crítico: ' : 'Dano: ') + a.n });
  }
  function rolarDado(lados) {
    const u = U.dado;
    const res = lados === 20 && u.qtd === 1 ? V.rolarD20(u.mod, u.modo) :
      V.rolar(u.qtd + 'd' + lados + (u.mod ? (u.mod > 0 ? '+' : '') + u.mod : ''));
    if (res) registrar(res, { rot: V.linha(u.rot, V.LIM.rot) });
  }
  function rolarLivre() {
    const u = U.dado;
    const res = V.rolar(u.expr);
    if (!res) { A.aviso('Não entendi essa rolagem. Use algo como 1d20+5, 2d6+3 ou 4d6kh3.', 'erro'); return; }
    registrar(res, { rot: V.linha(u.rot, V.LIM.rot) });
  }
  function registrar(res, op) {
    const r = V.novaRolagem(Object.assign({}, res, { detalhe: res.detalhe + (op.nota ? ' · ' + op.nota : '') }), op);
    if (!r) return;
    const secreta = S.papel === 'mestre' && U.dado.secreta;
    const e = Object.assign({}, r, { k: 'eu:' + r.id, quem: S.nome, personagem: S.papel === 'jogador' ? S.personagem : '', papel: S.papel, eu: true, secreta, nova: true });
    S.log = V.juntarLog(S.log, [e]);
    if (!secreta) { S.minhas = [r].concat(S.minhas).slice(0, V.LIM.rolagens); publicar(); }
    mostrarResultado(e, res);
    pedir('log');
  }
  function mostrarResultado(e, res) {
    if (!R || !R.resultado) return;
    const x = /d(\d+)/.exec(e.expr || '');
    const lados = e.d20 != null ? 20 : x ? +x[1] : 20;
    const svg = A.dadoSvg(lados);
    R.resultado.replaceChildren(h('div.vr-dado', null, svg), h('div.vr-txt', null,
      h('span.vr-rot', null, (e.rot || e.expr || 'Rolagem') + (e.secreta ? ' (só você vê)' : '')),
      h('strong.vr-total', null, String(e.total)),
      h('span.vr-det', null, e.detalhe),
      selo(e)));
    A.animarDado(svg, lados, e.d20 != null ? e.d20 : res.total);
    /* O quadro do resultado fica no fim do cartão de dados: se ele está fora da tela (rolou lá de cima), o número vem num aviso. */
    const alvo = R.resultado.querySelector('.vr-total'), topo = document.querySelector('.topo');
    const caixa = alvo ? alvo.getBoundingClientRect() : null, min = topo ? topo.getBoundingClientRect().bottom : 0;
    if (caixa && (caixa.top < min || caixa.bottom > window.innerHeight)) {
      const s = e.d20 === 20 ? (e.tipo === 'atq' ? ' · acerto crítico' : ' · 20 natural') : e.d20 === 1 ? (e.tipo === 'atq' ? ' · erro automático' : ' · 1 natural') : '';
      A.aviso((e.rot || e.expr || 'Rolagem') + ' = ' + e.total + s + (e.secreta ? ' (só você vê)' : ''));
    }
  }
  /* 20 e 1 naturais: no ataque, acerto crítico e erro automático; nos testes, só um destaque. */
  const selo = e => (e.d20 === 20 ? A.chip(e.tipo === 'atq' ? 'Acerto crítico' : '20 natural', 'ok') :
    e.d20 === 1 ? A.chip(e.tipo === 'atq' ? 'Erro automático' : '1 natural', 'perigo') : null);

  /* ---------- desenho ---------- */
  let R = null;                 /* partes da tela da mesa montada */
  const pendentes = new Set();
  let quadro = 0;
  function pedir(...partes) {
    (partes.length ? partes : ['tudo']).forEach(p => pendentes.add(p));
    if (quadro) return;
    quadro = requestAnimationFrame(() => { quadro = 0; A.quandoLivre(executar); });
  }
  function executar() {
    barra();
    if (!naRota()) { pendentes.clear(); return; }
    const montada = R && R.raiz.isConnected && R.fase === S.fase && R.papel === S.papel;
    const quais = [...pendentes];
    pendentes.clear();
    if (!montada || quais.includes('tudo')) { A.render(); return; }
    quais.forEach(n => {
      if (!R[n] || !PARTES[n]) return;
      A.trocar(R[n], PARTES[n]());
    });
  }

  A.telaVivo = function (raiz) {
    if (S.fase === 'dentro') telaMesa(raiz); else telaEntrada(raiz);
  };
  function telaMesa(raiz) {
    const sec = cls => h('section.cartao.' + cls);
    R = { raiz, fase: S.fase, papel: S.papel, topo: h('header.vivo-topo'), avisos: h('div.vivo-avisos'), mapa: sec('vivo-mapa'),
      tela: sec('vivo-tela'), controles: S.papel === 'mestre' ? sec('vivo-controles') : null, dados: sec('vivo-dados'),
      ligacao: sec('vivo-ligacao'), pessoas: sec('vivo-pessoas'), log: sec('vivo-log'),
      resultado: (R && R.resultado) || h('div.vivo-resultado', { 'aria-live': 'polite' }) };
    Object.keys(PARTES).forEach(n => { if (R[n]) R[n].replaceChildren(...[PARTES[n]()].flat(Infinity).filter(Boolean)); });
    A.trocar(raiz, h('div.vivo', null, R.topo, R.avisos, R.mapa, h('div.vivo-grade', null,
      h('div.vivo-col', null, R.tela, R.controles, R.dados),
      h('div.vivo-col', null, R.ligacao, R.pessoas, R.log))));
  }

  function parteTopo() {
    const gm = S.papel === 'jogador' ? mestre() : null;
    const m = S.papel === 'mestre' ? A.mesas.obter(S.mesaId) : null;
    const titulo = S.papel === 'mestre' ? (m && m.nome) || 'Mesa ao vivo' : (gm && gm.p.mesa) || 'Mesa ao vivo';
    const lig = gm && gm.p.ligacao;
    const n = Math.max(1, S.pares.length);
    return [
      h('div.vivo-titulo', null, A.icone('aovivo'), h('div', null,
        h('h1', null, titulo),
        h('p.sub', null, h('span.vivo-ponto' + (S.conectado ? '.on' : ''), { 'aria-hidden': 'true' }),
          (S.conectado ? 'Ao vivo' : 'Reconectando…') + ' · ' + (S.papel === 'mestre' ? 'você é o mestre' : 'você joga com ' + (S.personagem || 'sua ficha')) +
          ' · ' + A.plural(n, 'pessoa', 'pessoas') + ' na mesa'))),
      h('div.vivo-codigo', null,
        h('span.vivo-cod-rot', null, S.papel === 'mestre' ? 'Passe este código para os jogadores' : 'Código da mesa'),
        h('strong.vivo-cod', { 'aria-label': 'Código da mesa: ' + S.codigo.split('').join(' ') }, formatar(S.codigo)),
        h('button.btn.sec', { type: 'button', 'data-fk': 'v-copiar', onclick: copiarCodigo }, A.icone('copiar'), 'Copiar')),
      h('div.ficha-acoes.vivo-acoes', null,
        midia() ? botaoVoz('t') : lig ? h('a.btn.prim', { href: lig, target: '_blank', rel: 'noopener noreferrer' }, A.icone('telefone'), 'Entrar na ligação') : null,
        S.papel === 'mestre' ? h('a.btn.sec', { href: '#mesa-' + S.mesaId }, A.icone('coroa'), 'Painel do Mestre') : null,
        S.papel === 'jogador' && S.fichaId ? h('a.btn.sec', { href: '#ficha-' + S.fichaId }, A.icone('livro'), 'Minha ficha') : null,
        S.papel === 'mestre' ? h('button.btn.perigo', { type: 'button', onclick: encerrar }, A.icone('sair'), 'Encerrar mesa') :
          h('button.btn.sec', { type: 'button', onclick: () => A.confirmar('Sair da mesa?', 'Você sai da sala. Para voltar, entre de novo com o mesmo código.', 'Sair da mesa', sair) }, A.icone('sair'), 'Sair da mesa'))
    ];
  }
  /* O botão principal da voz (no topo e no cartão da voz): entrar, ligar ou desligar o microfone. */
  function botaoVoz(fk) {
    if (!VZ.on || !VZ.track) {
      return h('button.btn' + (VZ.on ? '.sec' : '.prim'), { type: 'button', 'data-fk': 'vz-' + fk, disabled: VZ.pedindo, onclick: () => entrarVoz(false) },
        A.icone('microfone'), VZ.pedindo ? 'Esperando o microfone…' : VZ.on ? 'Ligar microfone' : 'Entrar na voz');
    }
    return h('button.btn' + (VZ.mudo ? '.vivo-mudo' : '.sec'), { type: 'button', 'data-fk': 'vz-' + fk, onclick: alternarMudo },
      A.icone(VZ.mudo ? 'mudo' : 'microfone'), VZ.mudo ? 'Ligar microfone' : 'Desligar microfone');
  }
  function copiarCodigo() {
    const ok = () => A.aviso('Código ' + formatar(S.codigo) + ' copiado. Mande para quem vai jogar.');
    const nao = () => A.aviso('Não deu para copiar sozinho: o código é ' + formatar(S.codigo) + '.');
    try { navigator.clipboard.writeText(S.codigo).then(ok, nao); } catch (e) { nao(); }
  }

  function parteAvisos() {
    const l = [];
    if (S.aviso) l.push(['alerta', S.aviso]);
    else if (!S.conectado) l.push(['alerta', 'A conexão com a mesa oscilou. Tentando de novo…']);
    if (S.papel === 'jogador') {
      const gm = mestre();
      if (S.encerradaVista) l.push(['info', 'O mestre encerrou esta mesa.', h('button.btn.sec', { type: 'button', onclick: sair }, 'Sair da mesa')]);
      else if (!gm && S.mestreVisto) l.push(['info', 'O mestre saiu da mesa (ou a conexão caiu). Quando voltar, a mesa continua.']);
      else if (!gm && S.semMestre) l.push(['info', 'Ninguém abriu a mesa ' + formatar(S.codigo) + ' ainda. Confira o código com quem vai mestrar; você fica esperando aqui.']);
      if (S.cortes.includes('ficha') || S.cortesPub.includes('ficha')) l.push(['alerta', 'Sua ficha ficou grande demais para ir para a mesa: o mestre vê só o nome e a classe.']);
      else if (S.cortes.length) l.push(['info', 'Sua ficha foi para a mesa sem ' + S.cortes.map(c => (c === 'notas' ? 'as notas' : 'o inventário')).join(' e ') + ' (o código ficou grande demais).']);
    } else if (S.papel === 'mestre') {
      if (S.outroMestre) l.push(['alerta', 'Tem outro mestre conectado com este mesmo código (talvez você, em outra aba). Os jogadores seguem quem abriu primeiro.']);
      if (S.cortesPub.includes('iniciativa')) l.push(['info', 'A ordem de iniciativa é longa e foi cortada para caber: os jogadores veem só o começo.']);
      if (S.cortesPub.includes('texto')) l.push(['info', 'O texto mostrado é longo e foi encurtado para caber.']);
    }
    return l.map(([ico, txt, extra]) => h('p.vivo-aviso.' + ico, { role: 'status' }, A.icone(ico), h('span', null, txt), extra || null));
  }

  /* O que o mestre está mostrando. Para o próprio mestre, a prévia. */
  function parteTela() {
    const gm = S.papel === 'jogador' ? mestre() : null;
    const t = S.papel === 'mestre' ? telaLocal() : gm ? gm.p.tela : null;
    const vazio = !t || (!t.ini && !t.txt && !t.img);
    const comMapa = !!(t && t.mapa);
    return [h('h2', null, A.icone('tela'), 'Tela do mestre'),
      S.papel === 'mestre' && !vazio ? h('p.dica', null, 'É isto que os jogadores estão vendo agora.') : null,
      vazio && comMapa ? h('p.vazio', null, S.papel === 'mestre' ? 'Os jogadores estão vendo o mapa (acima). Texto, imagem e a ordem de iniciativa também aparecem aqui quando você mostrar.' :
        'O mestre está mostrando o mapa (acima). Textos, imagens e a ordem de iniciativa aparecem aqui.') :
      vazio ? h('p.vazio', null, S.papel === 'mestre' ? 'Nada na tela ainda. Em "O que mostrar", ponha o mapa, a ordem de iniciativa, um texto ou uma imagem.' :
        S.encerradaVista ? 'A mesa foi encerrada. O histórico de rolagens continua aqui até você sair.' :
        gm ? 'O mestre ainda não mostrou nada. Mapa, ordem de iniciativa, textos e imagens aparecem aqui.' :
        'Ninguém está mestrando agora. Quando o mestre entrar, a tela volta a aparecer aqui.') : null,
      t && t.img ? figura(t.img) : null,
      t && t.txt ? h('div.vivo-txt', null, t.txt.t ? h('h3', null, t.txt.t) : null, t.txt.c.trim() ? h('p.vivo-txt-corpo', null, t.txt.c) : null) : null,
      t && t.ini ? listaIni(t.ini) : null];
  }
  /* O mapa de batalha (em cima, largo): o mestre move as fichas e mexe na névoa; o jogador move a dele. */
  function parteMapa() {
    const gm = S.papel === 'mestre';
    const ativo = gm ? !!S.tela.mapa : !!S.mapaPara;
    R.mapa.hidden = !ativo;
    R.raiz.classList.toggle('tela-larga', ativo);
    R.raiz.classList.toggle('vivo-com-mapa', ativo);
    if (!ativo) { fecharVista(); return null; }
    const m = mapaNaTela();
    if (!m) {
      return [h('h2', null, A.icone('mapa'), 'Mapa'),
        h('p.vazio', { role: 'status' }, gm ? (A.mapas.estado() === 'conectando' ? 'Carregando o mapa…' : 'O mapa não está mais na campanha.') :
          C.db ? 'Carregando o mapa do mestre…' : 'Esta página não consegue receber o mapa.')];
    }
    const mv = vistaDoMapa();
    if (mv.mapaId !== m.id) {
      if (mv.mapaId) { mv.vista.selecionar(null); requestAnimationFrame(() => mv.vista.enquadrar()); }
      mv.mapaId = m.id;
    }
    mv.dica = h('p.dica.vivo-mapa-dica', { 'aria-live': 'polite' }, dicaMapa());
    if (gm) pintarLadoMapa();
    const travar = gm ? h('label.alternar', null, h('input', { type: 'checkbox', checked: m.livre, 'data-fk': 'vm-livre',
      onchange: ev => { const mm = mapaVivo(); if (!mm) return; mm.livre = ev.target.checked; A.mapas.salvar(mm, true); if (MV && MV.dica) MV.dica.textContent = dicaMapa(); } }),
      'Jogadores movem a própria ficha') : null;
    return [
      h('div.vivo-mapa-topo', null,
        h('h2', null, A.icone('mapa'), m.nome || 'Mapa', h('span.muted.vivo-mapa-tam', null, m.cols + ' × ' + m.lins + ' quadrados')),
        gm ? h('div.linha-botoes', null, travar,
          h('a.btn.sec.pequeno', { href: '#mapa-' + m.id }, A.icone('pincel'), 'Editar o mapa'),
          h('button.btn.sec.pequeno', { type: 'button', 'data-fk': 'vm-tirar', onclick: () => tirarMapa() }, A.icone('oculto'), 'Tirar da tela')) : null),
      mv.dica,
      h('div.vivo-mapa-corpo' + (gm ? '' : '.so-vista'), null, mv.vista.el, mv.lado)];
  }
  /* "O que mostrar" > Mapa: escolher um mapa da campanha e pôr na tela de todos */
  function controleMapa(pode) {
    const lista = mapasDaMesa();
    const linkMapas = txt => h('a', { href: '#mesa-' + S.mesaId, onclick: () => { A.ui.mesa = { id: S.mesaId, aba: 'mapas', qtd: {} }; } }, txt);
    if (!lista.length) {
      return h('div.vivo-ctl', null, h('h3', null, 'Mapa'),
        h('p.dica', null, 'A campanha ainda não tem mapas de batalha. ', linkMapas('Criar um mapa no Painel do Mestre'),
          ' (aba Mapas): terreno, paredes, objetos e as fichas dos personagens, NPCs e monstros.'));
    }
    if (!lista.some(x => x.id === U.mapa)) U.mapa = S.tela.mapa && lista.some(x => x.id === S.tela.mapa.id) ? S.tela.mapa.id : lista[0].id;
    const naTela = S.tela.mapa && S.tela.mapa.id === U.mapa;
    return h('div.vivo-ctl', null,
      h('h3', null, 'Mapa'),
      pode ? [
        h('label.campo-rot', null, 'Mapa da campanha', h('select.campo', { 'data-fk': 'vt-mapa', onchange: ev => { U.mapa = ev.target.value; pedir('controles'); } },
          lista.map(x => h('option', { value: x.id, selected: x.id === U.mapa }, (x.nome || 'Mapa sem nome') + (S.tela.mapa && S.tela.mapa.id === x.id ? ' (na tela)' : ''))))),
        h('div.linha-botoes', null,
          h('button.btn.prim', { type: 'button', 'data-fk': 'vt-mapa-mostrar', disabled: naTela, onclick: () => mostrarMapa(U.mapa) },
            A.icone('mapa'), naTela ? 'Na tela' : S.tela.mapa ? 'Trocar de mapa' : 'Mostrar mapa'),
          S.tela.mapa ? h('button.btn.sec', { type: 'button', 'data-fk': 'vt-mapa-tirar', onclick: () => tirarMapa() }, A.icone('oculto'), 'Tirar da tela') : null),
        h('p.dica', null, 'Os jogadores veem o mapa sem o que é só do mestre (fichas escondidas, objetos marcados e o que está embaixo da névoa). ', linkMapas('Mapas da campanha'), '.')] :
        h('p.dica', null, C.db ? 'Para mostrar mapas, sua conta precisa poder salvar dados neste app (acesso de Colaborador ou mais, dado por quem compartilhou).' :
          'Esta página não consegue mandar mapas agora.'));
  }
  function telaLocal() {
    const m = A.mesas.obter(S.mesaId);
    return { ini: S.tela.ini && m ? V.limparTela({ ini: V.telaIniciativa(m) }).ini : null, txt: S.tela.txt, img: S.tela.img, mapa: S.tela.mapa };
  }
  let imgGuardada = { url: '', el: null };     /* a mesma <img> entre redesenhos: nada de piscar */
  function figura(img) {
    const fonte = S.papel === 'mestre' ? (S.imagem && S.imagem.k === img.k ? S.imagem.url : '') :
      (S.imagemRemota && S.imagemRemota.k === img.k ? S.imagemRemota.url : '');
    let el = null;
    if (fonte) {
      if (imgGuardada.url !== fonte) imgGuardada = { url: fonte, el: h('img', { src: fonte, alt: '' }) };
      el = imgGuardada.el;
      el.alt = img.n || 'Imagem mostrada pelo mestre';
    }
    return h('figure.vivo-img', null,
      el || h('p.vazio', null, C.db ? 'Carregando a imagem…' : 'Esta página não consegue receber imagens.'),
      img.n ? h('figcaption', null, img.n) : null);
  }
  function listaIni(ini) {
    const rot = { p: 'Jogador', n: 'NPC', c: 'Inimigo' }, ico = { p: 'grupo', n: 'mascara', c: 'caveira' }, cls = { p: 'pj', n: 'npc', c: 'criatura' };
    return h('div.vivo-ini', null,
      h('h3', null, 'Combate · rodada ' + ini.r),
      ini.l.length ? h('ol.vivo-ini-lista', null, ini.l.map(([n, t, v, caido], i) => h('li' + (i === ini.v ? '.vez' : '') + (caido ? '.caido' : ''), { 'aria-current': i === ini.v ? 'step' : null },
        h('span.vivo-ini-n', { title: 'Iniciativa' }, String(v)),
        h('span.tipo.tipo-' + cls[t], { role: 'img', 'aria-label': rot[t], title: rot[t] }, A.icone(ico[t])),
        h('span.vivo-ini-nome', null, n),
        i === ini.v ? A.chip('Vez', 'forte') : null,
        caido ? A.chip('Caído', 'perigo') : null))) :
        h('p.vazio', null, 'O combate está vazio.'));
  }

  function parteControles() {
    const m = A.mesas.obter(S.mesaId), n = m ? m.combate.lista.length : 0;
    const pode = C.pode !== false && !!C.db;
    return [h('h2', null, A.icone('olho'), 'O que mostrar'),
      controleMapa(pode),
      h('div.vivo-ctl', null,
        h('h3', null, 'Ordem de iniciativa'),
        h('label.alternar', null, h('input', { type: 'checkbox', checked: S.tela.ini, 'data-fk': 'vt-ini',
          onchange: ev => { S.tela.ini = ev.target.checked; publicar(); guardarSessao(); pedir('tela'); } }), 'Mostrar a ordem do combate para todos'),
        h('p.dica', null, (n ? A.plural(n, 'combatente', 'combatentes') + ' no combate. Os PV dos inimigos não aparecem para os jogadores. ' :
          'O combate está vazio. Quando alguém rolar Iniciativa pela ficha aqui na mesa, entra na ordem sozinho. ') ,
          h('a', { href: '#mesa-' + S.mesaId }, 'Abrir o combate no Painel do Mestre'))),
      h('div.vivo-ctl', null,
        h('h3', null, 'Texto'),
        h('label.campo-rot', null, 'Título', h('input.campo', { type: 'text', maxlength: V.LIM.txtTitulo, value: U.txt.t, 'data-fk': 'vt-t',
          placeholder: 'Ex.: A taverna do Javali Dourado', oninput: ev => { U.txt.t = ev.target.value; } })),
        h('label.campo-rot', null, 'Texto', h('textarea.campo', { rows: 4, maxlength: V.LIM.txtCorpo, value: U.txt.c, 'data-fk': 'vt-c',
          placeholder: 'Descrição da cena, uma pista, a fala de um NPC…', oninput: ev => { U.txt.c = ev.target.value; } })),
        h('div.linha-botoes', null,
          h('button.btn.prim', { type: 'button', 'data-fk': 'vt-mostrar', onclick: mostrarTexto }, A.icone('tela'), S.tela.txt ? 'Atualizar texto' : 'Mostrar texto'),
          S.tela.txt ? h('button.btn.sec', { type: 'button', 'data-fk': 'vt-tirar', onclick: () => { S.tela.txt = null; publicar(); guardarSessao(); pedir('tela', 'controles'); } }, A.icone('oculto'), 'Tirar da tela') : null)),
      h('div.vivo-ctl', null,
        h('h3', null, 'Imagem'),
        pode ? [
          h('label.campo-rot', null, 'Legenda (opcional)', h('input.campo', { type: 'text', maxlength: V.LIM.legenda, value: U.legenda, 'data-fk': 'vt-leg',
            placeholder: 'Ex.: Mapa da cripta', oninput: ev => { U.legenda = ev.target.value; if (S.tela.img) { S.tela.img.n = V.linha(U.legenda, V.LIM.legenda); publicar(); pedir('tela'); } } })),
          h('div.linha-botoes', null,
            h('label.btn.sec.arquivo' + (S.imgOcupada ? '.ocupado' : ''), null,
              h('input.escondido', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', disabled: S.imgOcupada, 'data-fk': 'vt-img',
                onchange: ev => { const f = ev.target.files && ev.target.files[0]; ev.target.value = ''; escolherImagem(f); } }),
              A.icone('imagem'), S.imgOcupada ? 'Enviando…' : S.tela.img ? 'Trocar imagem' : 'Escolher imagem'),
            S.tela.img ? h('button.btn.sec', { type: 'button', 'data-fk': 'vt-img-tirar', onclick: apagarImagem }, A.icone('oculto'), 'Tirar imagem') : null),
          h('p.dica', null, 'Mapa, retrato de NPC, uma pista desenhada… A imagem é reduzida para caber (cerca de 230 KB).')] :
          h('p.dica', null, C.db ? 'Para mostrar imagens, sua conta precisa poder salvar dados neste app (acesso de Colaborador ou mais, dado por quem compartilhou).' :
            'Esta página não consegue guardar imagens agora.'))];
  }
  function mostrarTexto() {
    const t = V.linha(U.txt.t, V.LIM.txtTitulo), c = V.texto(U.txt.c, V.LIM.txtCorpo);
    if (!t && !c.trim()) { A.aviso('Escreva um título ou um texto primeiro.'); return; }
    S.tela.txt = { t, c };
    publicar();
    guardarSessao();
    pedir('tela', 'controles');
    A.aviso('O texto está na tela de todo mundo.');
  }

  function parteLigacao() {
    const md = midia();
    if (md) return [h('h2', null, A.icone('microfone'), 'Voz'), blocoVoz(md), chamadaPorFora()];
    if (S.papel === 'mestre') {
      return [h('h2', null, A.icone('telefone'), 'Ligação'),
        h('p.dica', null, 'A voz fica numa chamada por fora (Discord, Google Meet, Zoom…): a página do Claude não liga microfone nem câmera. Cole o link aqui e os jogadores ganham um botão para entrar.'),
        camposLink()];
    }
    const gm = mestre(), lig = gm && gm.p.ligacao;
    return [h('h2', null, A.icone('telefone'), 'Ligação'),
      lig ? [h('a.btn.prim.grande.vivo-ligar', { href: lig, target: '_blank', rel: 'noopener noreferrer' }, A.icone('telefone'), 'Entrar na ligação'),
        h('p.dica', null, 'Abre ' + (V.hostDe(lig) || 'a chamada') + ' fora da Forja. É lá que fica a voz da mesa.')] :
        h('p.dica', null, gm ? 'O mestre ainda não pôs o link da chamada. Combinem por onde vão conversar (Discord, Meet…).' : 'Quando o mestre entrar, o link da chamada aparece aqui.')];
  }
  /* Mestre: o link de uma chamada por fora (no Claude, é a ligação; fora dele, o plano B da voz). */
  function camposLink() {
    if (U.link === null) U.link = S.ligacao;
    return [h('label.campo-rot', null, 'Link da chamada', h('input.campo', { type: 'url', inputmode: 'url', maxlength: 300, value: U.link, placeholder: 'https://…', 'data-fk': 'vl-link',
        oninput: ev => { U.link = ev.target.value; }, onkeydown: ev => { if (ev.key === 'Enter') { ev.preventDefault(); salvarLigacao(); } } })),
      h('div.linha-botoes', null,
        h('button.btn.prim', { type: 'button', 'data-fk': 'vl-salvar', onclick: salvarLigacao }, A.icone('check'), 'Salvar link'),
        S.ligacao ? h('a.btn.sec', { href: S.ligacao, target: '_blank', rel: 'noopener noreferrer' }, A.icone('telefone'), 'Abrir a chamada') : null,
        S.ligacao ? h('button.btn.fantasma', { type: 'button', 'data-fk': 'vl-tirar', onclick: () => { S.ligacao = ''; U.link = ''; publicar(); guardarSessao(); pedir('ligacao', 'topo'); } }, 'Tirar link') : null)];
  }
  function chamadaPorFora() {
    if (S.papel === 'mestre') {
      return A.det('vivo-fora', h('span', null, 'Chamada por fora (opcional)'), () => h('div.vivo-fora', null,
        h('p.dica', null, 'Se a rede de alguém bloquear a voz direta, usem uma chamada do Discord, do Google Meet ou do Zoom: cole o link aqui e os jogadores ganham um botão para entrar.'),
        camposLink()));
    }
    const gm = mestre(), lig = gm && gm.p.ligacao;
    return lig ? h('p.dica.vivo-fora', null, A.icone('telefone'), h('span', null, 'O mestre também deixou uma chamada por fora: ',
      h('a', { href: lig, target: '_blank', rel: 'noopener noreferrer' }, 'abrir ' + (V.hostDe(lig) || 'a chamada')), '.')) : null;
  }
  /* Fora do Claude: entrar e sair da voz, microfone, quem está na voz e o volume de cada um. */
  function blocoVoz(md) {
    const remotos = md.remotos();
    const erro = VZ.erro ? h('p.codigo-erro', { role: 'alert' }, A.icone('alerta'), h('span', null, VZ.erro)) : null;
    if (!VZ.on) {
      const n = remotos.filter(r => r.voz.on).length;
      return [
        h('div.linha-botoes', null, botaoVoz('c'),
          h('button.btn.sec', { type: 'button', 'data-fk': 'vz-ouvir', disabled: VZ.pedindo, onclick: () => entrarVoz(true) }, A.icone('fone'), 'Só ouvir')),
        erro,
        h('p.dica', null, (n ? A.plural(n, 'pessoa está', 'pessoas estão') + ' na voz. ' : 'Ninguém entrou na voz ainda. ') +
          'O navegador pede para usar o microfone, e a voz vai direto de um aparelho para o outro. Com fone de ouvido não dá eco.'),
        listaVoz(md, remotos)];
    }
    const estado = !VZ.track ? 'Você está só ouvindo.' : VZ.mudo ? 'Você está na voz, com o microfone desligado.' : 'Você está na voz.';
    return [
      h('p.vivo-voz-estado', { role: 'status' }, h('span.vivo-ponto' + (VZ.track && !VZ.mudo ? '.on' : ''), { 'aria-hidden': 'true' }), estado),
      h('div.linha-botoes', null, botaoVoz('c'),
        h('button.btn.fantasma', { type: 'button', 'data-fk': 'vz-sair', onclick: sairVoz }, A.icone('sair'), 'Sair da voz')),
      VZ.bloqueado ? h('p.vivo-aviso.alerta', null, A.icone('alerta'), h('span', null, 'O navegador segurou o som da mesa.'),
        h('button.btn.prim.pequeno', { type: 'button', 'data-fk': 'vz-som', onclick: () => { destravarSom(); pedir('ligacao'); } }, 'Ativar o som')) : null,
      erro,
      listaVoz(md, remotos)];
  }
  function listaVoz(md, remotos) {
    const itens = [];
    /* você primeiro, depois o mestre, depois os jogadores na ordem em que chegaram */
    const ordem = x => (x.eu ? 0 : x.p.papel === 'mestre' ? 1 : 2);
    S.pares.slice().sort((a, b) => ordem(a) - ordem(b) || (a.p.desde || 0) - (b.p.desde || 0)).forEach(x => {
      const r = x.eu ? null : remotos.find(y => y.peer === x.peer);
      if (x.eu ? VZ.on : r && r.voz.on) itens.push([x, r]);
    });
    if (!itens.length) return null;
    return h('ul.vivo-voz-lista', { 'aria-label': 'Quem está na voz' }, itens.map(([x, r]) => {
      const nome = x.eu ? 'Você' : x.p.nome || (x.p.papel === 'mestre' ? 'Mestre' : 'Jogador');
      const v = vozDe(md, x);
      const nota = !x.eu && VZ.on && r.ligacao === 'conectando' ? 'ligando…' :
        !x.eu && VZ.on && r.ligacao === 'indireta' ? 'sem ligação direta: vocês não se ouvem' :
        v.ouvinte ? 'só ouvindo' : v.mudo ? 'microfone desligado' : '';
      return h('li' + (x.eu ? '.eu' : ''), null,
        h('span.vz-ico' + (v.mudo ? '.mudo' : '') + (falandoAgora.has(x.peer) ? '.falando' : ''), { 'data-voz': x.peer, role: 'img', 'aria-label': rotuloVoz(v) }, A.icone(icoVoz(v))),
        h('div.vz-txt', null, h('strong', null, nome, x.p.papel === 'mestre' && !x.eu ? A.chip('mestre', 'ouro') : null),
          nota ? h('span.muted', null, nota) : null),
        !x.eu && VZ.on ? h('label.vz-vol', { title: 'Volume de ' + nome }, h('span.escondido', null, 'Volume de ' + nome),
          h('input', { type: 'range', min: 0, max: 100, step: 5, value: Math.round(volumeDe(x.chave) * 100), 'data-fk': 'vz-vol-' + x.peer,
            oninput: ev => mudarVolume(x.chave, ev.target.value) })) : null);
    }));
  }
  function salvarLigacao() {
    const v = String(U.link || '').trim();
    if (!v) { S.ligacao = ''; publicar(); guardarSessao(); pedir('ligacao'); return; }
    const l = V.link(v);
    if (!l) { A.aviso('O link precisa começar com https:// (copie o convite da chamada).', 'erro'); return; }
    S.ligacao = l;
    U.link = l;
    publicar();
    guardarSessao();
    pedir('ligacao');
    A.aviso('Link salvo: os jogadores já veem o botão da ligação.');
  }

  function partePessoas() {
    const m = S.papel === 'mestre' ? A.mesas.obter(S.mesaId) : null;
    const lista = S.pares.slice().sort((a, b) => (a.p.papel === 'mestre' ? 0 : 1) - (b.p.papel === 'mestre' ? 0 : 1) || (a.p.desde || 0) - (b.p.desde || 0));
    const md = midia();
    return [h('h2', null, A.icone('grupo'), 'Na mesa ', h('span.contagem', null, String(lista.length))),
      lista.length ? h('ul.vivo-pessoas-lista', null, lista.map(x => {
        const j = m && x.p.papel === 'jogador' ? m.jogadores.find(y => y.vivo === x.chave) : null;
        const mestreAqui = x.p.papel === 'mestre';
        const vz = vozDe(md, x), rotVoz = vz ? rotuloVoz(vz) : '';
        return h('li' + (x.eu ? '.eu' : ''), null,
          h('span.vp-ico' + (mestreAqui ? '.mestre' : '') + (vz && falandoAgora.has(x.peer) ? '.falando' : ''), md ? { 'data-voz': x.peer } : null, A.icone(mestreAqui ? 'coroa' : 'pessoa')),
          h('div.vp-txt', null,
            h('strong', null, x.p.nome || (mestreAqui ? 'Mestre' : 'Jogador'), x.eu ? A.chip('você', 'forte') : null, x.outraAba ? A.chip('sua outra aba') : null,
              vz ? h('span.vp-voz' + (vz.mudo ? '.mudo' : ''), { role: 'img', 'aria-label': rotVoz, title: rotVoz }, A.icone(icoVoz(vz))) : null),
            h('span.muted', null, mestreAqui ? 'Mestre' : [x.p.personagem, x.p.classe].filter(Boolean).join(' · ') || 'sem ficha ainda')),
          S.papel === 'mestre' && !mestreAqui ? (j && j.codigo ?
            h('a.btn.sec.pequeno', { href: '#ver-' + j.id, 'aria-label': 'Ver a ficha de ' + (x.p.personagem || x.p.nome) }, A.icone('livro'), 'Ver ficha') :
            h('span.muted.vp-estado', null, x.p.ficha ? 'Lendo a ficha…' : 'Sem ficha')) : null);
      })) : h('p.vazio', null, 'Conectando…'),
      S.papel === 'mestre' ? h('p.dica', null, 'Quem entra vira jogador da campanha no Painel do Mestre, com CA, PV e Iniciativa da ficha. Quando a ficha muda, a campanha acompanha.') : null];
  }

  function parteLog() {
    return [h('h2', null, A.icone('dado'), 'Rolagens'),
      S.log.length ? h('ol.vivo-log-lista', { 'aria-label': 'Rolagens da mesa' }, S.log.slice(0, 60).map(itemLog)) :
        h('p.vazio', null, 'Ninguém rolou nada ainda. As rolagens de todo mundo aparecem aqui.')];
  }
  function itemLog(e) {
    const cls = (e.d20 === 20 ? '.crit' : e.d20 === 1 ? '.falha' : '') + (e.secreta ? '.secreta' : '') + (e.eu ? '.eu' : '') + (e.nova ? '.nova' : '');
    e.nova = false;
    const quem = e.eu ? 'Você' : e.personagem ? e.personagem + ' (' + (e.quem || 'jogador') + ')' : (e.quem || 'Alguém') + (e.papel === 'mestre' ? ' (mestre)' : '');
    return h('li' + cls, null,
      h('div.vl-topo', null, h('span.vl-quem', null, quem), h('time.vl-hora', null, hora(e.t))),
      h('div.vl-meio', null, h('span.vl-rot', null, e.rot || e.expr || 'Rolagem'), h('strong.vl-total', null, String(e.total))),
      h('div.vl-det', null, h('span', null, e.detalhe), selo(e), e.secreta ? A.chip('só você vê', 'nota') : null));
  }

  function parteDados() {
    const u = U.dado;
    const f = S.papel === 'jogador' ? fichaAtual() : null;
    let d = null;
    if (f) { try { d = D.derivar(f); } catch (e) { d = null; } }
    const desenhoDado = l => { const s = A.dadoSvg(l === 100 ? 10 : l); s.querySelector('text').textContent = l === 100 ? '%' : String(l); s.setAttribute('aria-hidden', 'true'); s.removeAttribute('role'); s.removeAttribute('aria-label'); return s; };
    const sufixo = () => (u.mod ? ' ' + A.sinal(u.mod) : '');
    return [h('h2', null, A.icone('dado'), 'Dados'),
      h('p.dica', null, 'Toda rolagem aparece na tela de todo mundo' + (S.papel === 'mestre' ? ', menos as marcadas como secretas.' : '.')),
      h('div.vivo-modo', null,
        h('div.seg', { role: 'group', 'aria-label': 'Modo do d20' }, [['normal', 'Normal'], ['vantagem', 'Vantagem'], ['desvantagem', 'Desvantagem']].map(([v, n]) =>
          h('button.seg-btn' + (u.modo === v ? '.on' : ''), { type: 'button', 'aria-pressed': u.modo === v ? 'true' : 'false', 'data-fk': 'vd-m-' + v, onclick: () => { u.modo = v; pedir('dados'); } }, n)))),
      h('div.vivo-qtd', null,
        h('label.campo-rot', null, 'Quantidade', h('input.campo.mini', { type: 'number', min: 1, max: 20, step: 1, inputmode: 'numeric', value: u.qtd, 'data-fk': 'vd-qtd',
          onchange: ev => { u.qtd = limite(ev.target.value, 1, 20, 1); pedir('dados'); } })),
        h('label.campo-rot', null, 'Modificador', h('input.campo.mini', { type: 'number', min: -30, max: 30, step: 1, inputmode: 'numeric', value: u.mod, 'data-fk': 'vd-mod',
          onchange: ev => { u.mod = limite(ev.target.value, -30, 30, 0); pedir('dados'); } })),
        h('label.campo-rot.vivo-rot', null, 'Para quê (opcional)', h('input.campo', { type: 'text', maxlength: V.LIM.rot, value: u.rot, 'data-fk': 'vd-rot',
          placeholder: 'Ex.: Dano da Bola de Fogo', oninput: ev => { u.rot = ev.target.value; } }))),
      h('div.vivo-dados-btns', null, DADOS.map(l => h('button.btn.sec.vivo-dado', { type: 'button', 'data-fk': 'vd-d' + l,
        'aria-label': 'Rolar ' + (u.qtd > 1 ? u.qtd : '') + 'd' + l + sufixo() + (l === 20 && u.qtd === 1 && u.modo !== 'normal' ? ' com ' + u.modo : ''),
        onclick: () => rolarDado(l) }, desenhoDado(l), h('span', null, (u.qtd > 1 ? u.qtd : '') + 'd' + l)))),
      h('div.vivo-expr', null,
        h('label.campo-rot', null, 'Ou escreva a rolagem', h('input.campo.mono', { type: 'text', maxlength: V.LIM.expr, value: u.expr, 'data-fk': 'vd-expr', spellcheck: 'false', autocomplete: 'off',
          placeholder: 'Ex.: 2d6+3 ou 4d6kh3', oninput: ev => { u.expr = ev.target.value; }, onkeydown: ev => { if (ev.key === 'Enter') { ev.preventDefault(); rolarLivre(); } } })),
        h('button.btn.prim', { type: 'button', 'data-fk': 'vd-livre', onclick: rolarLivre }, A.icone('dado'), 'Rolar')),
      S.papel === 'mestre' ? h('label.alternar', null, h('input', { type: 'checkbox', checked: u.secreta, 'data-fk': 'vd-sec', onchange: ev => { u.secreta = ev.target.checked; } }),
        'Rolagem secreta (só você vê)') : null,
      d ? rapidas(f, d) : null,
      R ? R.resultado : null];
  }
  function rapidas(f, d) {
    const u = U.dado;
    if (!d.per[u.per]) u.per = 'perc';
    if (!d.salv[u.tr]) u.tr = 'des';
    return h('div.vivo-rapidas', null,
      h('h3', null, 'Da ficha de ' + (f.nome || 'seu personagem')),
      h('p.dica', null, 'A ficha já soma os bônus. Vantagem e desvantagem da ficha (como armadura sem treino) entram sozinhas.'),
      h('div.linha-botoes', null,
        h('button.btn.prim', { type: 'button', 'data-fk': 'vr-ini', onclick: () => rolarTeste('ini', d) }, A.icone('raio'), 'Iniciativa ' + A.sinal(d.iniciativa))),
      h('div.vivo-sel', null,
        h('label.campo-rot', null, 'Perícia', h('select.campo', { 'data-fk': 'vr-per', onchange: ev => { u.per = ev.target.value; } },
          d.pericias.map(x => h('option', { value: x.id, selected: x.id === u.per }, x.n + ' ' + A.sinal(x.v) + (x.esp ? ' ◆' : x.prof ? ' ●' : ''))))),
        h('button.btn.sec', { type: 'button', 'data-fk': 'vr-per-b', onclick: () => rolarTeste('per', d) }, A.icone('dado'), 'Rolar')),
      h('div.vivo-sel', null,
        h('label.campo-rot', null, 'Teste de resistência', h('select.campo', { 'data-fk': 'vr-tr', onchange: ev => { u.tr = ev.target.value; } },
          D.ATR.map(a => h('option', { value: a.id, selected: a.id === u.tr }, a.n + ' ' + A.sinal(d.salv[a.id].v) + (d.salv[a.id].prof ? ' ●' : ''))))),
        h('button.btn.sec', { type: 'button', 'data-fk': 'vr-tr-b', onclick: () => rolarTeste('tr', d) }, A.icone('dado'), 'Rolar')),
      d.ataques.length ? h('ul.vivo-ataques', null, d.ataques.map((a, i) => h('li', null,
        h('span.va-n', null, a.n),
        h('span.va-btns', null,
          h('button.btn.sec.pequeno', { type: 'button', 'data-fk': 'va-a' + i, 'aria-label': 'Ataque com ' + a.n + ', ' + A.sinal(a.atq), onclick: () => rolarAtaque(a, d) }, 'Ataque ' + A.sinal(a.atq)),
          h('button.btn.sec.pequeno', { type: 'button', 'data-fk': 'va-d' + i, 'aria-label': 'Dano de ' + a.n + ', ' + a.dano, onclick: () => rolarDano(a, false) }, 'Dano ' + a.dano),
          temDados(a.dano) ? h('button.btn.fantasma.pequeno', { type: 'button', 'data-fk': 'va-c' + i, 'aria-label': 'Dano de acerto crítico de ' + a.n, title: 'Acerto crítico: o dobro de dados de dano', onclick: () => rolarDano(a, true) }, 'Crítico') : null)))) : null);
  }

  /* ---------- entrada (antes de estar numa mesa) ---------- */
  function telaEntrada(raiz) {
    R = null;
    const ult = S.fase === 'fora' ? sessaoGuardada() : null;
    const m = modo();
    const ocupado = S.fase === 'entrando';
    A.trocar(raiz, h('section.vivo-entrada', null,
      h('div.vivo-cabeca', null, A.icone('aovivo'), h('div', null,
        h('h1', null, 'Mesa ao vivo'),
        h('p.lead', null, 'Joguem juntos, cada um no seu aparelho: quem cria a mesa é o mestre, e quem entra usa o código da mesa e o código da ficha. As rolagens aparecem na tela de todo mundo, e o mestre vê a ficha de quem entrou.'))),
      m === 'rede' ? h('p.vivo-aviso.info', null, A.icone('info'), h('span', null, 'Fora do Claude, a mesa liga os navegadores direto, com voz. Todo mundo da mesa precisa abrir a Forja fora do Claude também (pelo site ou pelo arquivo no computador): quem estiver dentro do Claude não encontra esta mesa.')) :
        !m ? h('p.vivo-aviso.alerta', null, A.icone('alerta'), h('span', null, ERROS[motivoRede() === 'inseguro' ? 'inseguro' : 'fora'])) : null,
      erroLobby ? h('p.codigo-erro', { role: 'alert' }, A.icone('alerta'), h('span', null, erroLobby)) : null,
      ult ? h('div.vivo-voltar', null, A.icone('relogio'),
        h('span', null, 'Você estava na mesa ', h('strong.vivo-cod.pequeno', null, formatar(ult.codigo)), ' como ' + (ult.papel === 'mestre' ? 'mestre' : 'jogador') + '.'),
        h('span.vivo-voltar-btns', null,
          h('button.btn.prim', { type: 'button', 'data-fk': 'vv-voltar', disabled: ocupado, onclick: () => voltar(ult) }, A.icone('seta'), 'Voltar para a mesa'),
          h('button.btn.fantasma', { type: 'button', 'data-fk': 'vv-esquecer', onclick: () => { A.ls.del(GUARDA); pedir(); } }, 'Esquecer'))) : null,
      ocupado ? h('p.vivo-conectando', { role: 'status' }, h('span.vivo-ponto.on', { 'aria-hidden': 'true' }), 'Conectando à mesa…') : null,
      h('div.vivo-entrada-grade', null, cartaoCriar(ocupado), cartaoEntrar(ocupado)),
      A.det('vivo-ajuda', h('span', null, A.icone('info'), ' Como funciona'), () => ajuda(m), 'explica-det')));
  }
  /* "Como funciona": dentro do Claude a sala é do Claude; fora dele, os navegadores se ligam direto. */
  function ajuda(m) {
    const b = (t, p) => [h('h4', null, t), h('p', null, p)];
    const mostra = b('O que o mestre mostra', 'A ordem de iniciativa, textos, imagens e o mapa de batalha da campanha (feito no Painel do Mestre, aba Mapas). No mapa, cada jogador arrasta a própria ficha quando o mestre deixa, e todo mundo usa a régua (cada quadrado vale 1,5 m) e o sinal, que mostra um ponto para a mesa toda.');
    const fichas = b('Fichas', 'Na sua ficha, o botão "Código da ficha" gera um código que começa com FORJA1. Cole esse código ao entrar. O mestre recebe a ficha completa para ler, e os números (CA, PV, Iniciativa) entram na campanha do Painel do Mestre. Se você mudar a ficha durante o jogo, a mesa recebe a versão nova.');
    if (m === 'claude') {
      return h('div.explica', null,
        b('Quem pode entrar', 'Todo mundo precisa abrir este app pelo Claude, com a conta conectada. Quem é dono do app convida os amigos pelo e-mail no menu de compartilhar do Claude. Quem abre por um link público não consegue entrar na sala.'),
        b('Voz', 'A página do Claude não liga microfone nem câmera. Façam a chamada no Discord, Google Meet ou Zoom: o mestre cola o link na mesa e todo mundo ganha um botão para entrar. Com a Forja aberta direto no navegador (fora do Claude, pelo site no GitHub Pages ou pelo arquivo no computador), a mesa tem voz própria; aí todo mundo abre fora do Claude.'),
        mostra,
        fichas,
        b('O que fica guardado', 'A sala ao vivo não guarda nada: quando todo mundo sai, ela some. O que fica é a campanha no Painel do Mestre (com os jogadores que entraram) e as fichas de cada um.'));
    }
    return h('div.explica', null,
      b('Quem pode entrar', 'Quem tiver o código da mesa e abrir a Forja fora do Claude, pelo site ou pelo arquivo index.html no computador. Não precisa de conta. Passe o código só para quem vai jogar.'),
      b('Voz', 'Clique em "Entrar na voz" e permita o microfone quando o navegador pedir. Use fone de ouvido para não dar eco. Quem não quiser falar entra em "Só ouvir". Na lista da voz, cada pessoa tem o próprio volume.'),
      mostra,
      b('Se a voz não chegar', 'A voz vai direto de um aparelho para o outro. Algumas redes (de empresa, de escola e alguns 4G) bloqueiam essa ligação direta: aí as rolagens, as fichas, os textos, as imagens e o mapa continuam chegando, mas a voz não. Para esses casos, o mestre pode pôr na mesa o link de uma chamada por fora (Discord, Meet, Zoom).'),
      fichas,
      b('Privacidade', 'Para os aparelhos se acharem, a mesa troca recados por servidores públicos e gratuitos de mensagens (EMQX, HiveMQ, Mosquitto e shiftr.io). Os recados vão criptografados com uma chave que sai do código da mesa: sem o código, ninguém lê o que passa por lá. Na ligação direta, cada aparelho fica sabendo o endereço de internet (IP) dos outros, como em qualquer chamada direta.'),
      b('O que fica guardado', 'Nada fica nos servidores: quando todo mundo sai, a mesa some. A imagem e o mapa que o mestre mostra ficam só no navegador do mestre. O que fica é a campanha no Painel do Mestre (com os jogadores que entraram) e as fichas de cada um.'));
  }
  function cartaoCriar(ocupado) {
    const c = U.criar;
    const mesas = A.mesas.lista();
    if (c.nome === null) c.nome = A.ls.get(GUARDA_NOME) || '';
    if (c.mesa !== '__nova' && !mesas.some(m => m.id === c.mesa)) c.mesa = mesas.length ? mesas[0].id : '__nova';
    return h('section.cartao.vivo-op', null,
      h('h2', null, A.icone('coroa'), 'Criar mesa'),
      h('p.dica', null, 'Você será o mestre. A mesa usa uma campanha do Painel do Mestre: quem entrar vira jogador dela, com a ficha.'),
      h('label.campo-rot', null, 'Campanha', h('select.campo', { 'data-fk': 'vc-mesa', disabled: ocupado, onchange: e => { c.mesa = e.target.value; pedir(); } },
        mesas.map(m => h('option', { value: m.id, selected: c.mesa === m.id }, m.nome || 'Sem nome')),
        h('option', { value: '__nova', selected: c.mesa === '__nova' }, '+ Nova campanha'))),
      c.mesa === '__nova' ? h('label.campo-rot', null, 'Nome da nova campanha', h('input.campo', { type: 'text', maxlength: 80, value: c.nova, 'data-fk': 'vc-nova',
        placeholder: 'Ex.: A Maldição do Pântano', oninput: e => { c.nova = e.target.value; } })) : null,
      h('label.campo-rot', null, 'Seu apelido na mesa', h('input.campo', { type: 'text', maxlength: V.LIM.nome, value: c.nome, 'data-fk': 'vc-nome', autocomplete: 'nickname',
        placeholder: 'Como a mesa vai chamar você', oninput: e => { c.nome = e.target.value; } })),
      /* fora do Claude a mesa tem voz própria: o link de chamada por fora fica dentro da mesa, como plano B */
      modo() === 'claude' ? h('label.campo-rot', null, h('span', null, 'Link da ligação ', h('span.muted', null, '(opcional)')), h('input.campo', { type: 'url', inputmode: 'url', maxlength: 300, value: c.ligacao, 'data-fk': 'vc-link',
        placeholder: 'https://discord.gg/… ou https://meet.google.com/…', oninput: e => { c.ligacao = e.target.value; } })) : null,
      h('button.btn.prim.grande', { type: 'button', 'data-fk': 'vc-criar', disabled: ocupado, onclick: criar }, A.icone('aovivo'), 'Abrir mesa ao vivo'));
  }
  let tLer = 0, vezLer = 0;
  function lerColada(alvo) {
    clearTimeout(tLer);
    tLer = setTimeout(async () => {
      const e = U.entrar, minha = ++vezLer, txt = e.texto;
      if (!txt.trim()) { e.lida = null; e.erro = ''; alvo.replaceChildren(); return; }
      try { const f = await D.codigo.ler(txt); if (minha !== vezLer) return; e.lida = f; e.erro = ''; }
      catch (x) { if (minha !== vezLer) return; e.lida = null; e.erro = x && x.motivo ? x.message : 'Não consegui ler esse código.'; }
      alvo.replaceChildren(...previaColada());
    }, 250);
  }
  function previaColada() {
    const e = U.entrar;
    if (e.lida) {
      let d = null;
      try { d = D.derivar(e.lida); } catch (x) { d = null; }
      const classes = d && d.classes.length ? d.classes.map(x => x.c.n + ' ' + x.n).join(' / ') : '';
      return [h('div.codigo-ficha', null, d && d.primeira ? A.emblema(d.primeira.id) : A.icone('pessoa'),
        h('div.fc-txt', null, h('strong.fc-n', null, e.lida.nome || 'Sem nome'),
          d ? h('span.fc-sub', null, 'Nível ' + d.nivel + (classes ? ' · ' + classes : '')) : null,
          h('span.codigo-ok', null, A.icone('check'), 'Ficha lida. É com ela que você entra.')))];
    }
    return e.erro ? [h('p.codigo-erro', null, A.icone('alerta'), h('span', null, e.erro))] : [];
  }
  function cartaoEntrar(ocupado) {
    const e = U.entrar;
    if (e.nome === null) e.nome = A.ls.get(GUARDA_NOME) || '';
    const fichas = A.armazem.lista();
    if (e.modo === 'salva' && !fichas.length) e.modo = 'colar';
    if (!fichas.some(f => f.id === e.fichaId)) e.fichaId = fichas.length ? fichas[0].id : '';
    const previa = h('div.codigo-previa', { 'aria-live': 'polite' }, previaColada());
    const area = h('textarea.campo.mono.codigo-caixa', { rows: 4, placeholder: 'FORJA1…', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off',
      'aria-label': 'Código da ficha', 'data-fk': 've-ficha', disabled: ocupado });
    area.value = e.texto;
    area.addEventListener('input', () => { e.texto = area.value; lerColada(previa); });
    const resumo = f => { try { const d = D.derivar(f); return 'nível ' + d.nivel + (d.classes.length ? ' · ' + d.classes.map(x => x.c.n).join('/') : ''); } catch (x) { return ''; } };
    return h('section.cartao.vivo-op', null,
      h('h2', null, A.icone('grupo'), 'Entrar numa mesa'),
      h('p.dica', null, 'Peça o código da mesa para quem vai mestrar. Seu personagem entra na mesa com a ficha.'),
      h('label.campo-rot', null, 'Código da mesa', h('input.campo.vivo-cod-campo', { type: 'text', maxlength: 9, value: e.codigo, 'data-fk': 've-cod', disabled: ocupado,
        placeholder: 'Ex.: K7Q2PX', autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', oninput: ev => { e.codigo = ev.target.value; } })),
      h('label.campo-rot', null, 'Seu apelido na mesa', h('input.campo', { type: 'text', maxlength: V.LIM.nome, value: e.nome, 'data-fk': 've-nome', autocomplete: 'nickname', disabled: ocupado,
        placeholder: 'Como a mesa vai chamar você', oninput: ev => { e.nome = ev.target.value; } })),
      h('fieldset.vivo-ficha', null, h('legend', null, 'Seu personagem'),
        fichas.length ? h('div.seg', { role: 'group', 'aria-label': 'Como trazer a ficha' },
          h('button.seg-btn' + (e.modo === 'colar' ? '.on' : ''), { type: 'button', 'aria-pressed': e.modo === 'colar' ? 'true' : 'false', 'data-fk': 've-m-colar', onclick: () => { e.modo = 'colar'; pedir(); } }, 'Colar código da ficha'),
          h('button.seg-btn' + (e.modo === 'salva' ? '.on' : ''), { type: 'button', 'aria-pressed': e.modo === 'salva' ? 'true' : 'false', 'data-fk': 've-m-salva', onclick: () => { e.modo = 'salva'; pedir(); } }, 'Uma das minhas fichas')) : null,
        e.modo === 'colar' ? [area, previa,
          h('label.alternar.pequeno', null, h('input', { type: 'checkbox', checked: e.guardar, 'data-fk': 've-guardar', onchange: ev => { e.guardar = ev.target.checked; } }),
            'Guardar também nas minhas fichas (para marcar PV e magias durante o jogo)')] :
          h('label.campo-rot', null, 'Ficha', h('select.campo', { 'data-fk': 've-sel', disabled: ocupado, onchange: ev => { e.fichaId = ev.target.value; } },
            fichas.map(f => h('option', { value: f.id, selected: f.id === e.fichaId }, (f.nome || 'Sem nome') + (resumo(f) ? ' · ' + resumo(f) : '')))))),
      h('button.btn.prim.grande', { type: 'button', 'data-fk': 've-entrar', disabled: ocupado, onclick: entrar }, A.icone('seta'), 'Entrar na mesa'));
  }

  /* ---------- ficha de quem entrou (só o mestre abre: #ver-<id do jogador>) ---------- */
  A.telaVerFicha = function (raiz, jid) {
    let alvo = null;
    for (const m of [A.mesas.obter(S.mesaId)].concat(A.mesas.lista())) {
      const j = m && m.jogadores.find(x => x.id === jid);
      if (j) { alvo = { m, j }; break; }
    }
    if (!alvo || !alvo.j.codigo) {
      A.trocar(raiz, h('section.vazio-tela', null, h('h1', null, 'Ficha não encontrada'),
        h('p', null, 'Essa ficha não está em nenhuma campanha do Painel do Mestre.'), h('a.btn.prim', { href: S.fase === 'dentro' ? ROTA : '#mesas' }, 'Voltar')));
      return;
    }
    const { m, j } = alvo, rota = location.hash;
    A.trocar(raiz, h('p.vazio', { role: 'status' }, 'Abrindo a ficha…'));
    decodificar(j.codigo).then(f => {
      if (location.hash !== rota) return;
      if (!f) {
        A.trocar(raiz, h('section.vazio-tela', null, h('h1', null, 'Não consegui abrir esta ficha'),
          h('p', null, 'O código guardado parece estragado. Peça para o jogador entrar de novo na mesa.'), h('a.btn.prim', { href: '#mesa-' + m.id }, 'Voltar para a campanha')));
        return;
      }
      const aoVivo = S.fase === 'dentro' && S.papel === 'mestre' && S.mesaId === m.id;
      const par = S.pares.find(x => x.chave === j.vivo);
      const cortes = par ? par.p.cortes.filter(c => c !== 'ficha') : [];
      A.telaFicha(raiz, 'ver-' + jid, {
        ficha: f,
        voltar: aoVivo ? { href: ROTA, txt: 'Voltar para a mesa ao vivo' } : { href: '#mesa-' + m.id, txt: 'Voltar para a campanha' },
        nota: 'Ficha de ' + (j.jogador || 'um jogador') + ', recebida pela mesa ao vivo. Só leitura: quem muda a ficha é o jogador.' +
          (cortes.length ? ' Veio sem ' + cortes.map(c => (c === 'notas' ? 'as notas' : 'o inventário')).join(' e ') + ' (o código ficou grande demais).' : '') +
          ' Na campanha: ' + j.pv + '/' + j.pvMax + ' PV.',
        rodape: 'Esta é a ficha como o jogador mandou' + (par ? '; ela se atualiza quando o jogador muda algo.' : ' na última vez que esteve na mesa.')
      });
    });
  };

  /* ---------- barra da mesa nas outras telas ---------- */
  function barra() {
    const el = document.getElementById('vivo-barra');
    if (!el) return;
    const mostra = S.fase === 'dentro' && !naRota();
    el.hidden = !mostra;
    if (!mostra) { el.replaceChildren(); return; }
    const u = S.log[0];
    const rotMic = VZ.mudo ? 'Ligar o microfone' : 'Desligar o microfone';
    el.replaceChildren(h('div.vivo-barra-dentro', null,
      h('span.vivo-ponto' + (S.conectado ? '.on' : ''), { 'aria-hidden': 'true' }),
      h('span.vb-txt', null, h('strong', null, 'Mesa ao vivo'), ' · ' + formatar(S.codigo), h('span.vb-pessoas', null, ' · ' + A.plural(Math.max(1, S.pares.length), 'pessoa', 'pessoas')),
        VZ.on ? h('span.vb-voz', null, ' · na voz') : null,
        u ? h('span.vb-ult', null, ' · ' + (u.eu ? 'Você' : u.personagem || u.quem || 'Alguém') + ': ' + (u.rot || u.expr) + ' = ' + u.total) : null),
      VZ.on && VZ.track ? h('button.btn.pequeno.icone-so' + (VZ.mudo ? '.vivo-mudo' : '.sec'), { type: 'button', 'aria-label': rotMic, title: rotMic, onclick: alternarMudo },
        A.icone(VZ.mudo ? 'mudo' : 'microfone')) : null,
      h('a.btn.prim.pequeno', { href: ROTA }, A.icone('aovivo'), 'Voltar à mesa')));
  }

  const PARTES = { topo: parteTopo, avisos: parteAvisos, mapa: parteMapa, tela: parteTela, controles: parteControles, dados: parteDados, ligacao: parteLigacao, pessoas: partePessoas, log: parteLog };

  /* ---------- ligações com o resto do app ---------- */
  A.armazem.aoSalvar(p => { if (S.papel === 'jogador' && S.fase !== 'fora' && p.id === S.fichaId) agendarFicha(); });
  A.armazem.ouvir(() => {
    if (S.papel === 'jogador' && S.fase !== 'fora' && S.fichaId) agendarFicha();
    if (naRota() && S.fase === 'fora' && !dialogoAberto()) pedir();
  });
  const mesaDoMestre = m => S.papel === 'mestre' && S.fase !== 'fora' && (!m || m.id === S.mesaId);
  /* a campanha mudou (nome, PV, a vez no combate): o mapa da mesa acompanha */
  const mapaAcompanha = () => { if (!S.tela.mapa) return; agendarMapa(); if (MV) { MV.vista.desenhar(); pintarLadoMapa(true); } };
  A.mesas.aoSalvar(m => { if (mesaDoMestre(m)) { publicar(); mapaAcompanha(); pedir('tela', 'controles', 'pessoas', 'topo'); } });
  A.mesas.ouvir(() => {
    if (mesaDoMestre(null)) { publicar(); mapaAcompanha(); pedir('tela', 'controles', 'pessoas', 'topo'); }
    if (naRota() && S.fase === 'fora' && !dialogoAberto()) pedir();
  });

  /* o mapa mudou aqui (editor, mesa) ou em outro aparelho */
  const mapaDoMestreAqui = () => S.papel === 'mestre' && S.fase === 'dentro';
  A.mapas.aoSalvar(mp => {
    if (!mapaDoMestreAqui() || mp.mesaId !== S.mesaId) return;
    if (S.tela.mapa && mp.id === S.tela.mapa.id) { agendarMapa(); if (MV) MV.vista.desenhar(); return; }
    pedir('controles');                        /* um mapa novo (ou renomeado) na campanha: a lista de "O que mostrar" acompanha */
  });
  A.mapas.ouvir(() => {
    if (!mapaDoMestreAqui()) return;
    if (S.tela.mapa) { agendarMapa(); if (MV) { MV.vista.desenhar(); pintarLadoMapa(true); } }
    pedir('controles', 'mapa');
  });

  A.vivo = {
    barra,
    estado: () => S,
    /* o editor de mapas pergunta: o mestre está numa mesa ao vivo com esta campanha? qual mapa está na tela? */
    mapaDoMestre: mesaId => (mapaDoMestreAqui() && (!mesaId || mesaId === S.mesaId) ? { mapaId: S.tela.mapa ? S.tela.mapa.id : '' } : null),
    mostrarMapa: id => mostrarMapa(id),
    /* para testes no navegador (sala de mentira em testes/sala-falsa.js; voz e tela fora do Claude) */
    _teste: { C, U, mestre, presenca, voz: () => VZ, sons, midia, mapa: () => MV }
  };
})(window.APP, window.DND);
