/* Forja de Heróis — onde as fichas e as mesas ficam guardadas.
   Sem conta: só neste navegador (localStorage).
   Dentro do Claude: no banco privado do app, numa pasta só sua (ninguém mais lê),
   com uma cópia no navegador para abrir rápido.
     fichas: data/users/<id>
     mesas do Painel do Mestre: data/users/<id>/forja.mestre/mesas
     mapas de batalha: data/users/<id>/forja.mestre/mapas
   ("forja.mestre" tem ponto, então nunca é o id de uma ficha.)
   Fora do Claude, com uma conta de e-mail e senha (js/nuvem.js, quando o site liga as contas):
   no Firebase do site, em contas/<id>/..., com a mesma cópia no navegador.
   As três coleções usam o mesmo mecanismo (criarArmazem), cada uma com sua fila de escrita. */
window.APP = window.APP || {};
(function (A, D) {
  'use strict';
  const espera = ms => new Promise(r => setTimeout(r, ms));
  /* O banco aceita até 256 KiB por documento; acima disso a mesa fica só neste navegador. */
  const LIMITE_DOC = 240 * 1024;
  const bytes = s => { try { return new TextEncoder().encode(s).length; } catch (e) { return s.length * 3; } };
  let noClaude = false, cheioAvisado = false;
  /* 'local' (só este navegador) | 'claude' (conta do Claude) | 'nuvem' (conta de e-mail e senha) */
  let modo = 'local';
  /* O navegador deixa usar o armazenamento? (se não deixa, não adianta falar em "espaço cheio") */
  const podeGuardar = () => { try { return !!window.localStorage && (window.localStorage.getItem('forja.tema'), true); } catch (e) { return false; } };

  /* Uma conexão com a conta para as três coleções. */
  let conexao = null;
  function conta() {
    if (!conexao) conexao = (async () => {
      if (modo === 'nuvem') {
        const s = A.nuvem.sessao();
        return s ? { db: A.nuvem.db(), uid: s.uid, expirada: s.expirada } : null;
      }
      const c = window.claude;
      let db = null, user = null, uid = null;
      try { [db, user] = await Promise.all([c.use('db'), c.use('user')]); } catch (e) { db = null; }
      if (db && user) { try { uid = await user.id(); } catch (e) { uid = null; } }
      return db && uid ? { db, uid: String(uid) } : null;
    })();
    return conexao;
  }

  function criarArmazem(cfg) {
    /* itens sem protótipo: um id como "__proto__" vira uma chave comum, não mexe no objeto */
    const S = { itens: Object.create(null), estado: 'local', uid: null, col: null, ouvintes: [], aoSalvar: [] };
    let sinc = new Set();
    const fila = {}, escrevendo = {}, ultimo = {}, timers = {}, adiados = {}, apagar = {}, grandes = {}, tentativas = {};
    /* confirmado: o "atualizado" que a conta tem de cada item; paraSubir: o que falhou por falta de internet;
       apagados: apagados aqui, esperando a conta confirmar (não voltam com a próxima leitura) */
    const confirmado = Object.create(null), paraSubir = new Set(), apagados = new Set();
    /* parado: a página vai recarregar (entrou ou saiu da conta); nada mais é gravado */
    let parado = false;
    const chave = nome => nome + (S.uid ? '.' + S.uid : '');
    /* mudou = algum item foi trocado ou some por causa da conta (não é só eco do que salvamos) */
    const avisar = mudou => S.ouvintes.forEach(f => { try { f(!!mudou); } catch (e) { console.error(e); } });
    const ignorar = id => !cfg.idValido.test(id);

    function carregarLocal() {
      const raw = A.ls.get(chave(cfg.base));
      if (raw) {
        try {
          const o = JSON.parse(raw);
          if (o && typeof o === 'object') Object.keys(o).forEach(k => {
            const p = cfg.normalizar(o[k]);
            const atual = S.itens[p.id];
            if (!atual || String(p.atualizado) > String(atual.atualizado)) S.itens[p.id] = p;
          });
        } catch (e) { /* cópia local corrompida: ignora */ }
      }
      try { sinc = new Set(JSON.parse(A.ls.get(chave(cfg.sinc)) || '[]')); } catch (e) { sinc = new Set(); }
    }
    function gravarLocal() {
      if (parado) return;
      const o = Object.create(null);
      Object.keys(S.itens).forEach(id => { o[id] = S.itens[id]; });
      if (!A.ls.set(chave(cfg.base), JSON.stringify(o)) && !cheioAvisado && !S.col && podeGuardar()) {
        cheioAvisado = true;
        A.aviso('O navegador não tem mais espaço para guardar. Exporte e apague fichas ou mesas antigas.', 'erro');
      }
    }
    const gravarSinc = () => { if (!parado) A.ls.set(chave(cfg.sinc), JSON.stringify([...sinc])); };

    /* Uma escrita por vez por item, e só quando algo mudou. Enquanto a pessoa digita
       (escrita adiada), o eco da conta não dispara outra escrita. */
    function agendar(id, adiar) {
      clearTimeout(timers[id]);
      delete adiados[id];
      if (adiar) { adiados[id] = true; timers[id] = setTimeout(() => agendar(id, false), 900); return; }
      if (!S.col) return;
      fila[id] = true;
      if (!escrevendo[id]) escrever(id);
    }
    async function enviar(id, json) {
      const col = S.col;
      try { await col.doc(id).set(JSON.parse(json)); }
      catch (e) {
        if (e && e.code === 'unavailable') { await espera(700 + Math.random() * 1300); await col.doc(id).set(JSON.parse(json)); }
        else throw e;
      }
    }
    async function escrever(id) {
      escrevendo[id] = true;
      try {
        while (fila[id] && S.col) {
          delete fila[id];
          const p = S.itens[id];
          if (!p) break;
          const json = JSON.stringify(p), t = String(p.atualizado);
          if (ultimo[id] === json) continue;
          if (bytes(json) > LIMITE_DOC) {
            if (!grandes[id]) { grandes[id] = true; A.aviso(cfg.msg.grande, 'erro'); avisar(); }
            continue;
          }
          if (grandes[id]) { delete grandes[id]; avisar(); }
          try {
            await enviar(id, json);
            ultimo[id] = json;
            confirmado[id] = t;
            tentativas[id] = 0;
            if (!sinc.has(id)) { sinc.add(id); gravarSinc(); }
          } catch (e) { falha(e, id); break; }
        }
        if (apagar[id] && S.col) {
          delete apagar[id];
          try { await S.col.doc(id).delete(); sinc.delete(id); apagados.delete(id); delete confirmado[id]; gravarSinc(); }
          catch (e) {
            const code = e && e.code;
            if (code === 'offline' || code === 'sessao') falha(e);      /* continua em apagados: tenta de novo quando a conta voltar */
            else { apagados.delete(id); A.aviso(cfg.msg.apagar, 'erro'); }
          }
        }
      } finally { escrevendo[id] = false; }
    }
    function falha(e, id) {
      const code = e && e.code;
      if (code === 'resource_exhausted' && id && (tentativas[id] = (tentativas[id] || 0) + 1) <= 3) {
        setTimeout(() => agendar(id), 4000 * tentativas[id]);   /* muitas escritas seguidas: espera e tenta de novo */
        return;
      }
      /* sem internet: fica guardado aqui e sobe quando a conta responder de novo (sem aviso a cada tecla) */
      if (code === 'offline') {
        if (id) paraSubir.add(id);
        if (S.estado !== 'somente-leitura' && S.estado !== 'sessao' && S.estado !== 'offline') { S.estado = 'offline'; avisar(); }
        return;
      }
      if (code === 'sessao') { S.col = null; S.estado = 'sessao'; avisar(); return; }
      if (code === 'quota_exceeded') A.aviso(cfg.msg.quota, 'erro');
      else if (code === 'invalid_argument') { S.estado = 'somente-leitura'; A.aviso(modo === 'nuvem' ? A.nuvem.msg(e) : cfg.msg.semPermissao, 'erro'); }
      else if (code === 'revoked') { S.col = null; S.estado = 'local'; }
      else A.aviso(cfg.msg.falhou, 'erro');
      avisar();
    }

    async function conectar() {
      const con = await conta();
      if (!con) { S.estado = 'local'; carregarLocal(); gravarLocal(); avisar(true); return; }
      S.uid = con.uid;
      /* a conta é desta pessoa, mas a sessão terminou: mostra a cópia daqui até entrar de novo */
      if (con.expirada) { S.estado = 'sessao'; carregarLocal(); avisar(true); return; }
      let col;
      try { col = con.db.collection(modo === 'nuvem' ? cfg.nome : cfg.caminho(S.uid)); } catch (e) { S.uid = null; S.estado = 'local'; carregarLocal(); avisar(true); return; }
      carregarLocal();
      S.col = col;
      let primeira = true;
      const timer = setTimeout(() => { if (S.estado === 'conectando') { S.estado = 'lento'; avisar(true); } }, 10000);
      col.onSnapshot(snap => {
        const definitivo = !snap.metadata.fromCache;
        if (definitivo) clearTimeout(timer);
        const remotos = new Set();
        let mudou = false;
        snap.docs.forEach(doc => {
          if (!doc.exists || ignorar(doc.id) || apagados.has(doc.id)) return;
          remotos.add(doc.id);
          const r = cfg.normalizar(Object.assign({}, doc.data(), { id: doc.id }));
          if (definitivo) confirmado[doc.id] = String(r.atualizado);
          const l = S.itens[doc.id];
          if (!l || String(r.atualizado) > String(l.atualizado)) { S.itens[doc.id] = r; ultimo[doc.id] = JSON.stringify(r); mudou = true; }
          else if (String(l.atualizado) > String(r.atualizado) && !adiados[doc.id]) agendar(doc.id);
          if (definitivo && !sinc.has(doc.id)) sinc.add(doc.id);
        });
        if (definitivo) {
          if (primeira) {
            primeira = false;
            mudou = true;
            Object.keys(S.itens).forEach(id => {
              if (remotos.has(id)) return;
              if (sinc.has(id)) { delete S.itens[id]; sinc.delete(id); } /* apagado em outro aparelho */
              else agendar(id); /* criado antes de conectar: sobe agora */
            });
          } else {
            snap.docChanges().forEach(ch => {
              const id = ch.doc.id;
              if (ch.type === 'removed' && !fila[id] && !escrevendo[id]) { if (S.itens[id]) mudou = true; delete S.itens[id]; sinc.delete(id); delete confirmado[id]; }
            });
          }
          /* a conta respondeu: sobe o que ficou parado sem internet e termina de apagar o que faltava */
          if (paraSubir.size) { const ids = [...paraSubir]; paraSubir.clear(); ids.forEach(id => { if (S.itens[id] && !adiados[id]) agendar(id); }); }
          apagados.forEach(id => { if (!apagar[id] && !escrevendo[id]) { apagar[id] = true; escrever(id); } });
          gravarSinc();
          if (S.estado !== 'somente-leitura' && S.estado !== 'sessao') S.estado = 'nuvem';
        }
        gravarLocal();
        avisar(mudou);
      }, err => {
        clearTimeout(timer);
        S.col = null;
        const code = err && err.code;
        S.estado = code === 'revoked' ? 'local' : code === 'sessao' ? 'sessao' : 'erro';
        avisar(true);
      });
    }

    return {
      S, conectar, carregarLocal, avisar,
      ouvir(f) { S.ouvintes.push(f); },
      aoSalvar(f) { S.aoSalvar.push(f); },
      lista() { return Object.values(S.itens).sort((a, b) => String(b.atualizado).localeCompare(String(a.atualizado))); },
      obter(id) { return typeof id === 'string' && Object.prototype.hasOwnProperty.call(S.itens, id) ? S.itens[id] : null; },
      salvar(p, adiar) {
        p.atualizado = new Date().toISOString();
        S.itens[p.id] = p;
        gravarLocal();
        if (S.col && S.estado !== 'somente-leitura') agendar(p.id, adiar);
        /* quem precisa saber de cada mudança feita aqui (a mesa ao vivo); ouvir() só avisa o que vem da conta */
        S.aoSalvar.forEach(f => { try { f(p); } catch (e) { console.error(e); } });
      },
      excluir(id) {
        delete S.itens[id];
        delete fila[id];
        clearTimeout(timers[id]);
        delete adiados[id];
        delete grandes[id];
        paraSubir.delete(id);
        gravarLocal();
        if (S.col && sinc.has(id)) { apagados.add(id); apagar[id] = true; if (!escrevendo[id]) escrever(id); }
        avisar(true);
      },
      estado: () => S.estado,
      naConta: () => !!S.col,
      grande: id => !!grandes[id],
      /* a conta de e-mail ficou sem internet ou a sessão terminou (js/nuvem.js avisa) */
      rede(st) {
        if (st === 'offline' && S.col && ['nuvem', 'conectando', 'lento'].includes(S.estado)) { S.estado = 'offline'; avisar(); }
        else if (st === 'sessao' && S.estado !== 'sessao') { S.col = null; S.estado = 'sessao'; avisar(); }
      },
      /* quantos itens daqui ainda não chegaram na conta (ou não cabem nela) */
      pendentes() {
        if (!S.uid) return 0;
        let n = apagados.size;
        Object.keys(S.itens).forEach(id => { if (grandes[id] || confirmado[id] !== String(S.itens[id].atualizado)) n++; });
        return n;
      },
      /* manda já o que estava esperando a pessoa parar de digitar */
      esvaziar() { Object.keys(adiados).forEach(id => agendar(id, false)); },
      parar() { parado = true; S.col = null; Object.keys(timers).forEach(id => clearTimeout(timers[id])); },
      ocupado: () => Object.keys(fila).some(id => fila[id]) || Object.keys(escrevendo).some(id => escrevendo[id]) || Object.keys(adiados).length > 0
    };
  }

  const fichas = criarArmazem({
    base: 'forja.fichas.v1', sinc: 'forja.sinc', nome: 'fichas',
    caminho: uid => 'data/users/' + uid,
    idValido: /^[A-Za-z0-9_-]{1,60}$/,
    normalizar: o => D.normalizar(o),
    msg: {
      quota: 'O espaço deste app na sua conta acabou. A ficha ficou salva só neste navegador; apague fichas antigas para liberar espaço.',
      semPermissao: 'Sua conta não tem permissão para salvar aqui. As mudanças ficam só neste navegador.',
      falhou: 'Não consegui salvar na sua conta agora. A ficha ficou salva neste navegador.',
      apagar: 'Não consegui apagar a ficha da sua conta agora. Tente de novo mais tarde.',
      grande: 'Esta ficha ficou grande demais para guardar na sua conta. Ela continua salva neste navegador; encurte as notas para voltar a sincronizar.'
    }
  });
  const mesas = criarArmazem({
    base: 'forja.mesas.v1', sinc: 'forja.sinc.mesas', nome: 'mesas',
    caminho: uid => 'data/users/' + uid + '/forja.mestre/mesas',
    idValido: /^[A-Za-z0-9_-]{1,64}$/,
    normalizar: o => D.mesa.normalizar(o),
    msg: {
      quota: 'O espaço deste app na sua conta acabou. A mesa ficou salva só neste navegador; apague mesas ou fichas antigas para liberar espaço.',
      semPermissao: 'Sua conta não tem permissão para salvar aqui. As mudanças da mesa ficam só neste navegador.',
      falhou: 'Não consegui salvar a mesa na sua conta agora. Ela ficou salva neste navegador.',
      apagar: 'Não consegui apagar a mesa da sua conta agora. Tente de novo mais tarde.',
      grande: 'Esta mesa passou do tamanho que cabe na sua conta (cerca de 240 KB). Ela continua salva neste navegador; apague sessões antigas ou textos longos para voltar a sincronizar.'
    }
  });

  const mapas = criarArmazem({
    base: 'forja.mapas.v1', sinc: 'forja.sinc.mapas', nome: 'mapas',
    caminho: uid => 'data/users/' + uid + '/forja.mestre/mapas',
    idValido: /^[A-Za-z0-9_-]{1,40}$/,
    normalizar: o => D.mapa.normalizar(o),
    msg: {
      quota: 'O espaço deste app na sua conta acabou. O mapa ficou salvo só neste navegador; apague mapas ou fichas antigas para liberar espaço.',
      semPermissao: 'Sua conta não tem permissão para salvar aqui. As mudanças do mapa ficam só neste navegador.',
      falhou: 'Não consegui salvar o mapa na sua conta agora. Ele ficou salvo neste navegador.',
      apagar: 'Não consegui apagar o mapa da sua conta agora. Tente de novo mais tarde.',
      grande: 'Este mapa passou do tamanho que cabe na sua conta (cerca de 240 KB). Ele continua salvo neste navegador; use uma imagem de fundo menor para voltar a sincronizar.'
    }
  });
  const todos = [fichas, mesas, mapas];

  /* A.store: estado das fichas (usado na lista, na ficha e no rodapé). */
  A.store = fichas.S;
  A.store.fichas = fichas.S.itens;
  A.chaveLocal = nome => nome + (fichas.S.uid ? '.' + fichas.S.uid : '');

  A.armazem = {
    iniciar() {
      noClaude = A.store.noClaude = !!(window.claude && typeof window.claude.use === 'function');
      const sess = !noClaude && A.nuvem && A.nuvem.configurada() ? A.nuvem.sessao() : null;
      modo = noClaude ? 'claude' : sess ? 'nuvem' : 'local';
      if (modo === 'local') { todos.forEach(a => { a.S.estado = 'local'; a.carregarLocal(); }); return; }
      if (modo === 'nuvem') {
        /* a cópia local desta conta já vale agora: a lista e o rascunho aparecem sem esperar a internet */
        todos.forEach(a => { a.S.uid = sess.uid; a.carregarLocal(); });
        A.nuvem.aoEstado(st => todos.forEach(a => a.rede(st)));
      }
      todos.forEach(a => {
        a.S.estado = 'conectando';
        a.conectar().catch(() => { a.S.estado = 'local'; a.carregarLocal(); a.avisar(true); });
      });
      if (noClaude) window.claude.use('downloads').then(dl => { A.dl = dl; fichas.avisar(); mesas.avisar(); mapas.avisar(); }, () => { A.dl = null; });
    },
    modo: () => modo,
    /* mudanças daqui que ainda não chegaram na conta (fichas, mesas e mapas) */
    pendentes: () => todos.reduce((n, a) => n + a.pendentes(), 0),
    /* sobe o que estava esperando e espera até ms milissegundos; devolve o que ainda ficou pendente */
    async esvaziar(ms) {
      todos.forEach(a => a.esvaziar());
      const fim = Date.now() + (ms || 0);
      while (todos.some(a => a.ocupado()) && Date.now() < fim) await espera(150);
      return A.armazem.pendentes();
    },
    /* a página vai recarregar: para de escrever (na conta e na cópia deste navegador) */
    parar() { todos.forEach(a => a.parar()); if (modo === 'nuvem') A.nuvem.parar(); },
    /* chaves deste navegador com a cópia local de uma conta (cada uma termina em "." + id da conta)
       e as que guardam o que foi feito sem conta */
    CHAVES_CONTA: ['forja.fichas.v1', 'forja.sinc', 'forja.mesas.v1', 'forja.sinc.mesas', 'forja.mapas.v1', 'forja.sinc.mapas', 'forja.rascunho'],
    CHAVES_VISITANTE: { fichas: 'forja.fichas.v1', mesas: 'forja.mesas.v1', mapas: 'forja.mapas.v1' },
    ouvir: fichas.ouvir, aoSalvar: fichas.aoSalvar, lista: fichas.lista, obter: fichas.obter, salvar: fichas.salvar, excluir: fichas.excluir, estado: fichas.estado
  };
  /* Mesas do Painel do Mestre (js/mesa.js e js/mestre.js). */
  A.mesas = { ouvir: mesas.ouvir, aoSalvar: mesas.aoSalvar, lista: mesas.lista, obter: mesas.obter, salvar: mesas.salvar, excluir: mesas.excluir, estado: mesas.estado, naConta: mesas.naConta, grande: mesas.grande };
  /* Mapas de batalha (js/mapa.js e js/mapaui.js). */
  A.mapas = { ouvir: mapas.ouvir, aoSalvar: mapas.aoSalvar, lista: mapas.lista, obter: mapas.obter, salvar: mapas.salvar, excluir: mapas.excluir, estado: mapas.estado, naConta: mapas.naConta, grande: mapas.grande };

  /* Pode oferecer download de arquivo? (fora do Claude sempre; dentro, se o app tiver permissão) */
  A.podeBaixar = () => !noClaude || !!A.dl;
  A.baixar = function (nome, texto) {
    if (!noClaude) {
      const url = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url; a.download = nome;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      return;
    }
    if (!A.dl) { A.mostrarTexto(nome, texto); return; }
    A.dl.save({ filename: nome, data: texto }).then(() => A.aviso('Arquivo salvo.'), e => {
      const code = e && e.code;
      if (code === 'declined') return;
      if (code === 'rate_limited') A.aviso('Já há um pedido de download aberto. Tente de novo em instantes.');
      else A.mostrarTexto(nome, texto);
    });
  };
  /* Alternativa ao download: mostra o texto para copiar. */
  A.mostrarTexto = function (nome, texto) {
    const area = A.h('textarea.campo.mono', { rows: 12, readonly: true, 'aria-label': 'Conteúdo de ' + nome });
    area.value = texto;
    const st = A.h('p.dica', { role: 'status' });
    const copiar = () => {
      const falhou = () => { area.focus(); area.select(); st.textContent = 'Não deu para copiar sozinho: o texto já está selecionado, use Ctrl+C (no celular, toque e segure).'; };
      try { navigator.clipboard.writeText(texto).then(() => { st.textContent = 'Copiado. Cole num arquivo de texto chamado ' + nome + ' para guardar.'; }, falhou); }
      catch (e) { falhou(); }
      return false;
    };
    A.dialogo({ titulo: 'Copie o conteúdo', largo: true, corpo: [
      A.h('p', null, 'Não deu para baixar o arquivo aqui. Copie o texto abaixo e guarde num arquivo chamado ' + nome + '.'), area, st],
    acoes: [{ txt: 'Fechar', cls: 'sec' }, { txt: 'Copiar', cls: 'prim', ico: 'copiar', fn: copiar }] });
    setTimeout(() => { area.focus(); area.select(); }, 50);
  };
})(window.APP, window.DND);
