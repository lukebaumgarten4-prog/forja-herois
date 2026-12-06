/* Forja de Heróis — onde as fichas e as mesas ficam guardadas.
   Sem conta: só neste navegador (localStorage).
   Dentro do Claude: no banco privado do app, numa pasta só sua (ninguém mais lê),
   com uma cópia no navegador para abrir rápido.
     fichas: data/users/<id>
     mesas do Painel do Mestre: data/users/<id>/forja.mestre/mesas
     mapas de batalha: data/users/<id>/forja.mestre/mapas
   ("forja.mestre" tem ponto, então nunca é o id de uma ficha.)
   As três coleções usam o mesmo mecanismo (criarArmazem), cada uma com sua fila de escrita. */
window.APP = window.APP || {};
(function (A, D) {
  'use strict';
  const espera = ms => new Promise(r => setTimeout(r, ms));
  /* O banco aceita até 256 KiB por documento; acima disso a mesa fica só neste navegador. */
  const LIMITE_DOC = 240 * 1024;
  const bytes = s => { try { return new TextEncoder().encode(s).length; } catch (e) { return s.length * 3; } };
  let noClaude = false, cheioAvisado = false;
  /* O navegador deixa usar o armazenamento? (se não deixa, não adianta falar em "espaço cheio") */
  const podeGuardar = () => { try { return !!window.localStorage && (window.localStorage.getItem('forja.tema'), true); } catch (e) { return false; } };

  /* Uma conexão com a conta para as três coleções. */
  let conexao = null;
  function conta() {
    if (!conexao) conexao = (async () => {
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
    /* apagados: apagados aqui, esperando a conta confirmar (não voltam com a próxima leitura) */
    const apagados = new Set();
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
      const o = Object.create(null);
      Object.keys(S.itens).forEach(id => { o[id] = S.itens[id]; });
      if (!A.ls.set(chave(cfg.base), JSON.stringify(o)) && !cheioAvisado && !S.col && podeGuardar()) {
        cheioAvisado = true;
        A.aviso('O navegador não tem mais espaço para guardar. Exporte e apague fichas ou mesas antigas.', 'erro');
      }
    }
    const gravarSinc = () => A.ls.set(chave(cfg.sinc), JSON.stringify([...sinc]));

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
          const json = JSON.stringify(p);
          if (ultimo[id] === json) continue;
          if (bytes(json) > LIMITE_DOC) {
            if (!grandes[id]) { grandes[id] = true; A.aviso(cfg.msg.grande, 'erro'); avisar(); }
            continue;
          }
          if (grandes[id]) { delete grandes[id]; avisar(); }
          try {
            await enviar(id, json);
            ultimo[id] = json;
            tentativas[id] = 0;
            if (!sinc.has(id)) { sinc.add(id); gravarSinc(); }
          } catch (e) { falha(e, id); break; }
        }
        if (apagar[id] && S.col) {
          delete apagar[id];
          try { await S.col.doc(id).delete(); sinc.delete(id); apagados.delete(id); gravarSinc(); }
          catch (e) { apagados.delete(id); A.aviso(cfg.msg.apagar, 'erro'); }
        }
      } finally { escrevendo[id] = false; }
    }
    function falha(e, id) {
      const code = e && e.code;
      if (code === 'resource_exhausted' && id && (tentativas[id] = (tentativas[id] || 0) + 1) <= 3) {
        setTimeout(() => agendar(id), 4000 * tentativas[id]);   /* muitas escritas seguidas: espera e tenta de novo */
        return;
      }
      if (code === 'quota_exceeded') A.aviso(cfg.msg.quota, 'erro');
      else if (code === 'invalid_argument') { S.estado = 'somente-leitura'; A.aviso(cfg.msg.semPermissao, 'erro'); }
      else if (code === 'revoked') { S.col = null; S.estado = 'local'; }
      else A.aviso(cfg.msg.falhou, 'erro');
      avisar();
    }

    async function conectar() {
      const con = await conta();
      if (!con) { S.estado = 'local'; carregarLocal(); gravarLocal(); avisar(true); return; }
      S.uid = con.uid;
      let col;
      try { col = con.db.collection(cfg.caminho(S.uid)); } catch (e) { S.uid = null; S.estado = 'local'; carregarLocal(); avisar(true); return; }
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
              if (ch.type === 'removed' && !fila[id] && !escrevendo[id]) { if (S.itens[id]) mudou = true; delete S.itens[id]; sinc.delete(id); }
            });
          }
          gravarSinc();
          if (S.estado !== 'somente-leitura') S.estado = 'nuvem';
        }
        gravarLocal();
        avisar(mudou);
      }, err => {
        clearTimeout(timer);
        S.col = null;
        S.estado = err && err.code === 'revoked' ? 'local' : 'erro';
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
        gravarLocal();
        if (S.col && sinc.has(id)) { apagados.add(id); apagar[id] = true; if (!escrevendo[id]) escrever(id); }
        avisar(true);
      },
      estado: () => S.estado,
      naConta: () => !!S.col,
      grande: id => !!grandes[id]
    };
  }

  const fichas = criarArmazem({
    base: 'forja.fichas.v1', sinc: 'forja.sinc',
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
    base: 'forja.mesas.v1', sinc: 'forja.sinc.mesas',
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
    base: 'forja.mapas.v1', sinc: 'forja.sinc.mapas',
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
      if (!noClaude) { todos.forEach(a => { a.S.estado = 'local'; a.carregarLocal(); }); return; }
      todos.forEach(a => {
        a.S.estado = 'conectando';
        a.conectar().catch(() => { a.S.estado = 'local'; a.carregarLocal(); a.avisar(true); });
      });
      window.claude.use('downloads').then(dl => { A.dl = dl; fichas.avisar(); mesas.avisar(); mapas.avisar(); }, () => { A.dl = null; });
    },
    ouvir: fichas.ouvir, aoSalvar: fichas.aoSalvar, lista: fichas.lista, obter: fichas.obter, salvar: fichas.salvar, excluir: fichas.excluir, estado: fichas.estado
  };
  /* Mesas do Painel do Mestre (js/mesa.js e js/mestre.js). */
  A.mesas = { ouvir: mesas.ouvir, aoSalvar: mesas.aoSalvar, lista: mesas.lista, obter: mesas.obter, salvar: mesas.salvar, excluir: mesas.excluir, estado: mesas.estado, naConta: mesas.naConta, grande: mesas.grande };
  /* Mapas de batalha (js/mapa.js e js/mapaui.js). */
  A.mapas = { ouvir: mapas.ouvir, aoSalvar: mapas.aoSalvar, lista: mapas.lista, obter: mapas.obter, salvar: mapas.salvar, excluir: mapas.excluir, estado: mapas.estado, naConta: mapas.naConta, grande: mapas.grande };

  /* Pode oferecer download de arquivo? (fora do Claude sempre; dentro, se o app tiver permissão) */
  A.podeBaixar = () => !noClaude || !!A.dl;
  /* o = { tipo: tipo MIME fora do Claude (padrão JSON), falha: o que fazer se o download não der certo (padrão: mostrar o texto) } */
  A.baixar = function (nome, texto, o) {
    o = o || {};
    if (!noClaude) {
      const url = URL.createObjectURL(new Blob([texto], { type: o.tipo || 'application/json' }));
      const a = document.createElement('a');
      a.href = url; a.download = nome;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      return;
    }
    if (!A.dl) { if (o.falha) o.falha(); else A.mostrarTexto(nome, texto); return; }
    A.dl.save({ filename: nome, data: texto }).then(() => A.aviso('Arquivo salvo.'), e => {
      const code = e && e.code;
      if (code === 'declined') return;
      if (code === 'rate_limited') A.aviso('Já há um pedido de download aberto. Tente de novo em instantes.');
      else if (o.falha) o.falha(code);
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
