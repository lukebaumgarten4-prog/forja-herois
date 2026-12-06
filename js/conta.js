/* Forja de Heróis — a tela "Conta" (#conta) e o botão de conta do topo.
   Fora do Claude, quando o site liga as contas (js/nuvem-config.js, passo a passo em CONTAS.md):
   entrar, criar conta, esqueci a senha, trocar a senha, sair e apagar a conta (js/nuvem.js faz a parte do Firebase).
   Dentro do Claude a conta é a do Claude, e esta tela só explica isso.
   Entrar e sair recarregam a página: assim fichas, mesas e mapas começam do zero já ligados (ou não) à conta. */
window.APP = window.APP || {};
(function (A) {
  'use strict';
  const h = A.h;
  const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  let ocupado = false;                 /* um pedido por vez */
  let aba = 'entrar';                  /* 'entrar' | 'criar' | 'esqueci' */
  const F = { email: '', msg: '', tipo: '' };   /* o que sobrevive a um redesenho da tela */

  const nuvemLigada = () => !!(A.nuvem && A.nuvem.configurada());
  const sessao = () => (A.nuvem ? A.nuvem.sessao() : null);
  const lerObj = k => { try { const o = JSON.parse(A.ls.get(k) || 'null'); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch (e) { return null; } };
  const naTela = () => location.hash === '#conta';
  /* append() escreveria "null" na tela: só entram os pedaços que existem */
  const juntarEm = (el, ...kids) => { el.append(...kids.filter(k => k != null && k !== false)); return el; };
  function recarregar(hash) {
    if (hash && location.hash !== hash) history.replaceState(null, '', hash);
    location.reload();
  }
  function juntar(partes) {
    const p = partes.filter(Boolean);
    return p.length > 1 ? p.slice(0, -1).join(', ') + ' e ' + p[p.length - 1] : p[0] || '';
  }
  const contagem = (f, m, mp) => juntar([A.plural(f, 'ficha', 'fichas'), A.plural(m, 'mesa', 'mesas'), A.plural(mp, 'mapa', 'mapas')]);

  /* ---------- botão do topo ---------- */
  function pintarBotao() {
    const b = document.getElementById('btn-conta');
    if (!b) return;
    const s = sessao(), modo = A.armazem.modo();
    let ico = 'conta', rot = 'Conta', txt = '', alerta = false;
    if (modo === 'claude') rot = 'Conta: você está na sua conta do Claude';
    else if (s && s.expirada) { ico = 'alerta'; rot = 'Conta: a sessão terminou, entre de novo'; alerta = true; }
    else if (s) {
      const fora = ['offline', 'erro', 'sessao'].includes(A.store.estado);
      ico = fora ? 'nuvem' : 'nuvemOk';
      rot = 'Conta: ' + s.email + (A.store.estado === 'offline' ? ' (sem internet)' : '');
    } else if (nuvemLigada()) { rot = 'Entrar ou criar conta'; txt = 'Entrar'; }
    b.replaceChildren(...[A.icone(ico), txt ? h('span.conta-btn-txt', null, txt) : null].filter(Boolean));
    b.setAttribute('aria-label', rot);
    b.title = rot;
    b.classList.toggle('conta-aviso', alerta);
    b.classList.toggle('com-txt', !!txt);
    if (naTela()) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    b.hidden = false;
  }

  /* ---------- pedaços da tela ---------- */
  const rotulo = (txt, campo, ajuda) => h('label.campo-rot', null, txt, campo, ajuda ? h('span.campo-ajuda', null, ajuda) : null);
  const caixaMsg = () => h('p.conta-msg' + (F.tipo ? '.' + F.tipo : ''), { role: F.tipo === 'erro' ? 'alert' : 'status' }, F.msg);
  function dizer(el, texto, tipo) {
    el.textContent = texto || '';
    el.className = 'conta-msg' + (tipo ? ' ' + tipo : '');
    el.setAttribute('role', tipo === 'erro' ? 'alert' : 'status');
  }
  const campoSenha = (fk, auto, extra) => h('input.campo', Object.assign({ type: 'password', autocomplete: auto, maxlength: 128, required: true, 'data-fk': fk, spellcheck: 'false' }, extra || {}));
  /* "Mostrar a senha": troca o tipo dos campos de senha do formulário */
  const mostrarSenha = form => h('label.alternar.conta-mostrar', null, h('input', { type: 'checkbox', onchange: ev => {
    form.querySelectorAll('input[data-senha]').forEach(i => { i.type = ev.target.checked ? 'text' : 'password'; });
  } }), 'Mostrar a senha');
  /* trava o formulário enquanto o Firebase responde */
  async function pedido(form, botao, rotOcupado, fn) {
    if (ocupado) return;
    ocupado = true;
    const antes = botao.textContent;
    botao.disabled = true;
    botao.textContent = rotOcupado;
    form.setAttribute('aria-busy', 'true');
    try { await fn(); }
    finally {
      ocupado = false;
      if (botao.isConnected) { botao.disabled = false; botao.textContent = antes; }
      form.removeAttribute('aria-busy');
    }
  }

  function parteClaude() {
    return h('div.cartao.conta-cartao', null,
      h('p.conta-quem', null, A.icone('nuvemOk'), 'Aqui no Claude você já está numa conta: a sua conta do Claude.'),
      h('p', null, 'Fichas, mesas e mapas ficam salvos nela (só você vê) e aparecem em qualquer aparelho em que você abrir este app com a mesma conta do Claude.'),
      h('p', { id: 'conta-estado', role: 'status' }, A.statusTexto('fichas')),
      h('p.dica', null, 'O login com e-mail e senha é para o site publicado fora do Claude (no GitHub Pages, por exemplo).'));
  }

  function parteSemContas() {
    return h('div.cartao.conta-cartao', null,
      h('p.conta-quem', null, A.icone('info'), 'Neste site, as contas com e-mail e senha ainda não foram ligadas.'),
      h('p', null, 'Tudo o que você faz fica salvo neste navegador, e só nele. Para levar uma ficha para outro aparelho, use "Código da ficha" (na própria ficha) ou exporte fichas, mesas e mapas.'),
      h('p.dica', null, 'Quem cuida do site liga as contas em uns 10 minutos, de graça, seguindo o arquivo CONTAS.md (que usa o Firebase, do Google).'));
  }

  function parteEntrar() {
    const criar = aba === 'criar', esqueci = aba === 'esqueci';
    const email = h('input.campo', { type: 'email', name: 'email', autocomplete: 'username', inputmode: 'email', maxlength: 200, required: true,
      spellcheck: 'false', autocapitalize: 'off', 'data-fk': 'ct-email', value: F.email, oninput: ev => { F.email = ev.target.value; } });
    const senha = esqueci ? null : campoSenha('ct-senha', criar ? 'new-password' : 'current-password', { name: 'password', 'data-senha': '', minlength: criar ? 8 : null });
    const senha2 = criar ? campoSenha('ct-senha2', 'new-password', { 'data-senha': '' }) : null;
    const msg = caixaMsg();
    const botao = h('button.btn.prim', { type: 'submit', 'data-fk': 'ct-enviar' }, criar ? 'Criar conta' : esqueci ? 'Mandar o e-mail' : 'Entrar');
    const form = h('form.conta-form', { novalidate: true });
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      const em = email.value.trim();
      F.email = em;
      if (!EMAIL_OK.test(em)) { dizer(msg, 'Esse e-mail não parece certo. Confira se não faltou nada.', 'erro'); email.focus(); return; }
      if (esqueci) {
        pedido(form, botao, 'Mandando…', async () => {
          try {
            await A.nuvem.esqueciSenha(em);
            F.msg = 'Pronto. Se existir uma conta com esse e-mail, chega lá uma mensagem com um link para criar uma senha nova (olhe também o spam). Depois, entre aqui com a senha nova.';
            F.tipo = 'ok';
            aba = 'entrar';
            A.render();
          } catch (e) { dizer(msg, A.nuvem.msg(e), 'erro'); }
        });
        return;
      }
      const s1 = senha.value;
      if (!s1) { dizer(msg, 'Escreva a senha.', 'erro'); senha.focus(); return; }
      if (criar && s1.length < 8) { dizer(msg, 'Use pelo menos 8 caracteres na senha.', 'erro'); senha.focus(); return; }
      if (criar && s1 !== senha2.value) { dizer(msg, 'As duas senhas não são iguais. Escreva de novo.', 'erro'); senha2.focus(); return; }
      pedido(form, botao, criar ? 'Criando a conta…' : 'Entrando…', async () => {
        try {
          const r = criar ? await A.nuvem.criarConta(em, s1) : await A.nuvem.entrar(em, s1);
          F.msg = ''; F.tipo = '';
          depoisDeEntrar(r, '');
        } catch (e) { dizer(msg, A.nuvem.msg(e), 'erro'); (e && e.code === 'EMAIL_EXISTS' ? email : senha).focus(); }
      });
    });
    const trocarAba = (nova, focarEmail) => () => {
      aba = nova; F.msg = ''; F.tipo = ''; A.render();
      const c = focarEmail && document.querySelector('[data-fk="ct-email"]');
      if (c) c.focus();
    };
    juntarEm(form,
      rotulo('E-mail', email),
      senha ? rotulo(criar ? 'Senha (pelo menos 8 caracteres)' : 'Senha', senha) : null,
      senha2 ? rotulo('Repita a senha', senha2) : null,
      senha ? mostrarSenha(form) : null,
      msg,
      h('div.conta-botoes', null, botao,
        aba === 'entrar' ? h('button.link', { type: 'button', onclick: trocarAba('esqueci', true) }, 'Esqueci a senha') : null,
        esqueci ? h('button.link', { type: 'button', onclick: trocarAba('entrar', true) }, 'Voltar para entrar') : null));
    return [
      h('p.lead', null, 'Com uma conta, suas fichas, mesas e mapas ficam guardados na nuvem: entre no celular, no computador de casa ou no da escola e continue de onde parou.'),
      h('div.cartao.conta-cartao', null,
        esqueci ? null : h('div.conta-abas', { role: 'group', 'aria-label': 'Entrar ou criar conta' },
          h('button.btn' + (criar ? '.fantasma' : '.sec'), { type: 'button', 'aria-pressed': String(!criar), 'data-fk': 'ct-aba-entrar', onclick: trocarAba('entrar') }, 'Entrar'),
          h('button.btn' + (criar ? '.sec' : '.fantasma'), { type: 'button', 'aria-pressed': String(criar), 'data-fk': 'ct-aba-criar', onclick: trocarAba('criar') }, 'Criar conta')),
        esqueci ? h('p.dica', null, 'Escreva o e-mail da conta. Mandamos para ele um link para criar uma senha nova.') : null,
        form),
      h('p.dica', null, 'Sem conta, tudo continua funcionando: fica salvo só neste navegador. ' + (criar ? 'O que você já fez aqui sem conta pode ir junto para a conta nova.' : ''))
    ];
  }

  function parteLogada(s) {
    return [
      h('div.cartao.conta-cartao', null,
        h('p.conta-quem', null, A.icone('nuvemOk'), h('span', null, 'Você entrou como ', h('strong.conta-email', null, s.email))),
        h('p', { id: 'conta-estado', role: 'status' }, A.statusTexto('fichas')),
        h('p', { id: 'conta-contagem' }, textoContagem()),
        h('div.conta-botoes', null,
          h('button.btn.sec', { type: 'button', 'data-fk': 'ct-sinc', onclick: sincronizar }, A.icone('sincronizar'), 'Sincronizar agora'),
          h('button.btn.sec', { type: 'button', 'data-fk': 'ct-sair', onclick: () => sair(false) }, A.icone('sair'), 'Sair da conta')),
        h('p.dica', null, 'O que você muda em outro aparelho chega aqui sozinho em até meio minuto (ou na hora, com "Sincronizar agora"). Ao sair, as fichas da conta saem deste aparelho, mas continuam guardadas na conta.')),
      h('details.cartao.conta-mais', null, h('summary', null, 'Trocar a senha'), formTrocarSenha(s)),
      h('details.cartao.conta-mais.perigo', null, h('summary', null, 'Apagar a conta'), formApagar(s))
    ];
  }
  const textoContagem = () => 'Nesta conta: ' + contagem(A.armazem.lista().length, A.mesas.lista().length, A.mapas.lista().length) + '.';

  function parteExpirada(s) {
    const senha = campoSenha('ct-senha', 'current-password', { name: 'password', 'data-senha': '' });
    const msg = caixaMsg();
    const botao = h('button.btn.prim', { type: 'submit', 'data-fk': 'ct-enviar' }, 'Entrar de novo');
    const form = h('form.conta-form', { novalidate: true });
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      if (!senha.value) { dizer(msg, 'Escreva a senha.', 'erro'); senha.focus(); return; }
      pedido(form, botao, 'Entrando…', async () => {
        try { const r = await A.nuvem.entrar(s.email, senha.value); F.msg = ''; F.tipo = ''; depoisDeEntrar(r, s.uid); }
        catch (e) { dizer(msg, A.nuvem.msg(e), 'erro'); senha.focus(); }
      });
    });
    juntarEm(form,
      rotulo('E-mail', h('input.campo', { type: 'email', name: 'email', autocomplete: 'username', value: s.email, readonly: true })),
      rotulo('Senha', senha), mostrarSenha(form), msg,
      h('div.conta-botoes', null, botao,
        h('button.link', { type: 'button', onclick: ev => esqueciDireto(ev.currentTarget, s.email, msg) }, 'Esqueci a senha')));
    return [
      h('div.cartao.conta-cartao.conta-alerta', null,
        h('p.conta-quem', null, A.icone('alerta'), 'Sua sessão terminou'),
        h('p', null, 'Isso acontece quando a senha é trocada em outro aparelho (ou depois de muito tempo). Entre de novo para voltar a sincronizar. Até lá, o que você muda aqui fica só neste aparelho e sobe para a conta quando você entrar.'),
        form),
      h('p', null, h('button.link', { type: 'button', onclick: () => sair(true) }, 'Sair desta conta'))
    ];
  }

  function formTrocarSenha(s) {
    const atual = campoSenha('ct-atual', 'current-password', { 'data-senha': '' });
    const nova = campoSenha('ct-nova', 'new-password', { 'data-senha': '', minlength: 8 });
    const nova2 = campoSenha('ct-nova2', 'new-password', { 'data-senha': '' });
    const msg = h('p.conta-msg', { role: 'status' });
    const botao = h('button.btn.prim', { type: 'submit' }, 'Trocar a senha');
    const form = h('form.conta-form', { novalidate: true },
      /* o e-mail escondido ajuda o gerenciador de senhas a saber de que conta é a senha nova */
      h('input', { type: 'email', name: 'email', autocomplete: 'username', value: s.email, readonly: true, hidden: true, tabindex: '-1' }),
      rotulo('Senha atual', atual), rotulo('Senha nova (pelo menos 8 caracteres)', nova), rotulo('Repita a senha nova', nova2));
    juntarEm(form, mostrarSenha(form), msg, h('div.conta-botoes', null, botao,
      h('button.link', { type: 'button', onclick: ev => esqueciDireto(ev.currentTarget, s.email, msg) }, 'Não lembro a senha atual')));
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      if (!atual.value) { dizer(msg, 'Escreva a senha atual.', 'erro'); atual.focus(); return; }
      if (nova.value.length < 8) { dizer(msg, 'Use pelo menos 8 caracteres na senha nova.', 'erro'); nova.focus(); return; }
      if (nova.value !== nova2.value) { dizer(msg, 'As duas senhas novas não são iguais.', 'erro'); nova2.focus(); return; }
      pedido(form, botao, 'Trocando…', async () => {
        try {
          await A.nuvem.trocarSenha(atual.value, nova.value);
          [atual, nova, nova2].forEach(i => { i.value = ''; });
          dizer(msg, 'Senha trocada. Nos outros aparelhos, a conta vai pedir para entrar de novo com a senha nova.', 'ok');
        } catch (e) { dizer(msg, A.nuvem.msg(e), 'erro'); atual.focus(); }
      });
    });
    return form;
  }

  function formApagar(s) {
    const senha = campoSenha('ct-apagar', 'current-password', { 'data-senha': '' });
    const certeza = h('input', { type: 'checkbox', 'data-fk': 'ct-certeza' });
    const msg = h('p.conta-msg', { role: 'status' });
    const botao = h('button.btn.perigo', { type: 'submit' }, A.icone('lixo'), 'Apagar minha conta');
    const form = h('form.conta-form', { novalidate: true },
      h('p', null, 'Apaga a conta e tudo o que está guardado nela: fichas, mesas e mapas, em todos os aparelhos. Não dá para desfazer. Se quiser guardar alguma coisa, exporte antes.'),
      h('input', { type: 'email', name: 'email', autocomplete: 'username', value: s.email, readonly: true, hidden: true, tabindex: '-1' }),
      rotulo('Sua senha', senha),
      h('label.alternar', null, certeza, 'Entendi: a conta e tudo o que está nela vão ser apagados para sempre.'),
      msg, h('div.conta-botoes', null, botao));
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      if (!senha.value) { dizer(msg, 'Escreva a sua senha.', 'erro'); senha.focus(); return; }
      if (!certeza.checked) { dizer(msg, 'Marque a caixa para confirmar.', 'erro'); certeza.focus(); return; }
      pedido(form, botao, 'Apagando…', async () => {
        try {
          const uid = await A.nuvem.apagarConta(senha.value);
          A.armazem.parar();
          limparCopia(uid);
          A.aviso('Conta apagada.');
          recarregar('#inicio');
        } catch (e) { dizer(msg, A.nuvem.msg(e), 'erro'); senha.focus(); }
      });
    });
    return form;
  }

  /* ---------- entrar, sair ---------- */
  function limparCopia(uid) { if (uid) A.armazem.CHAVES_CONTA.forEach(k => A.ls.del(k + '.' + uid)); }
  function contarVisitante() {
    const C = A.armazem.CHAVES_VISITANTE, r = { total: 0 };
    Object.keys(C).forEach(n => { const o = lerObj(C[n]); r[n] = o ? Object.keys(o).length : 0; r.total += r[n]; });
    return r;
  }
  /* O que foi feito neste navegador sem conta vai para a cópia local da conta; ao recarregar, sobe para ela. */
  function levar(uid) {
    const C = A.armazem.CHAVES_VISITANTE;
    let tudo = true;
    Object.keys(C).forEach(n => {
      const base = C[n], visit = lerObj(base);
      if (!visit) return;
      const junto = Object.assign(Object.create(null), lerObj(base + '.' + uid) || {});
      Object.keys(visit).forEach(id => {
        const v = visit[id], d = junto[id];
        if (v && typeof v === 'object' && (!d || String(v.atualizado) > String(d.atualizado))) junto[id] = v;
      });
      if (A.ls.set(base + '.' + uid, JSON.stringify(junto))) A.ls.del(base); else tudo = false;
    });
    const r = A.ls.get('forja.rascunho');
    if (r && !A.ls.get('forja.rascunho.' + uid) && A.ls.set('forja.rascunho.' + uid, r)) A.ls.del('forja.rascunho');
    if (!tudo) A.aviso('Não coube tudo no armazenamento deste navegador: parte ficou aqui, sem conta.', 'erro');
  }
  function depoisDeEntrar(r, antigo) {
    if (antigo && antigo !== r.uid) limparCopia(antigo);   /* entrou em outra conta: a cópia da anterior sai daqui */
    A.armazem.parar();
    const v = contarVisitante();
    if (!v.total) { recarregar('#conta'); return; }
    /* só o que existe: "1 ficha feita", "2 fichas e 1 mapa feitos" */
    const partes = [v.fichas && A.plural(v.fichas, 'ficha', 'fichas'), v.mesas && A.plural(v.mesas, 'mesa', 'mesas'), v.mapas && A.plural(v.mapas, 'mapa', 'mapas')];
    const feito = (v.total > 1 ? (v.mapas ? 'feitos' : 'feitas') : (v.mapas ? 'feito' : 'feita'));
    A.dialogo({
      titulo: 'Levar o que está neste navegador para a conta?',
      corpo: [
        h('p', null, 'Neste navegador há ' + juntar(partes) + ' ' + feito + ' sem conta.'),
        h('p', null, 'Levando, tudo isso passa a aparecer em todos os aparelhos em que você entrar. Se não levar, fica aqui, para quem usar este navegador sem conta.')],
      acoes: [{ txt: 'Agora não', cls: 'sec' }, { txt: 'Levar para a conta', cls: 'prim', ico: 'enviar', fn: () => levar(r.uid) }],
      aoFechar: () => recarregar('#conta')
    });
  }

  async function sincronizar(ev) {
    const b = ev && ev.currentTarget;
    if (b) b.disabled = true;
    try {
      await A.armazem.esvaziar(4000);
      await A.nuvem.sincronizar();
      if (A.nuvem.estado() === 'offline') A.aviso('Sem internet agora. Assim que a conexão voltar, a conta sincroniza sozinha.', 'erro');
      else if (A.nuvem.estado() === 'sessao') A.aviso('Sua sessão terminou. Entre de novo para sincronizar.', 'erro');
      else A.aviso('Tudo conferido com a sua conta.');
    } finally { if (b && b.isConnected) b.disabled = false; }
  }
  /* "Esqueci a senha" de quem já está na conta (ou com a sessão vencida): o link vai para o e-mail da conta,
     e depois é só entrar aqui com a senha nova, sem precisar sair */
  async function esqueciDireto(b, email, msg) {
    if (ocupado) return;
    ocupado = true;
    b.disabled = true;
    try {
      await A.nuvem.esqueciSenha(email);
      dizer(msg, 'Mandamos para ' + email + ' um link para criar uma senha nova (olhe também o spam). Depois, use a senha nova aqui.', 'ok');
    } catch (e) { dizer(msg, A.nuvem.msg(e), 'erro'); }
    finally { ocupado = false; b.disabled = false; }
  }

  async function sair(expirada) {
    if (ocupado) return;
    ocupado = true;
    let pend = 0;
    try { pend = expirada ? 0 : await A.armazem.esvaziar(5000); } finally { ocupado = false; }
    const est = [A.store.estado, A.mesas.estado(), A.mapas.estado()];
    const emDia = !expirada && pend === 0 && est.every(e => e === 'nuvem');
    const vivo = A.vivo && A.vivo.estado && A.vivo.estado().fase === 'dentro';
    const corpo = [];
    if (expirada) corpo.push(h('p.conta-perigo', null, A.icone('alerta'), 'O que você mudou neste aparelho depois que a sessão terminou ainda não chegou na conta. Se sair agora, essas mudanças se perdem. Para não perder, entre de novo em vez de sair.'));
    else if (!emDia) corpo.push(h('p.conta-perigo', null, A.icone('alerta'), pend && est.every(e => e === 'nuvem')
      ? 'Ainda ' + (pend === 1 ? 'há 1 mudança' : 'há ' + pend + ' mudanças') + ' deste aparelho que não chegou na conta (uma ficha, mesa ou mapa grande demais, por exemplo). Se sair agora, ' + (pend === 1 ? 'ela se perde' : 'elas se perdem') + '.'
      : 'A conta não está respondendo agora (sem internet?), então não dá para garantir que tudo deste aparelho chegou lá. Se sair agora, o que não chegou se perde.'));
    if (vivo) corpo.push(h('p', null, 'Você está numa mesa ao vivo: sair da conta recarrega a página e tira você da mesa (dá para entrar de novo depois).'));
    corpo.push(h('p', null, 'Ao sair, as fichas, mesas e mapas da conta saem deste aparelho. Continuam guardados na conta: é só entrar de novo.'));
    A.dialogo({
      titulo: 'Sair da conta?', corpo,
      acoes: [{ txt: 'Ficar', cls: 'sec' }, { txt: emDia ? 'Sair' : 'Sair mesmo assim', cls: emDia ? 'prim' : 'perigo', ico: 'sair', fn: () => {
        A.armazem.parar();
        limparCopia(A.nuvem.sair());
        recarregar('#inicio');
      } }]
    });
  }

  /* ---------- a tela ---------- */
  A.telaConta = function (raiz) {
    const s = sessao(), modo = A.armazem.modo();
    let corpo, titulo = 'Sua conta';
    if (modo === 'claude') corpo = parteClaude();
    else if (!nuvemLigada()) corpo = parteSemContas();
    else if (s && s.expirada) corpo = parteExpirada(s);
    else if (s) corpo = parteLogada(s);
    else { corpo = parteEntrar(); titulo = aba === 'criar' ? 'Criar conta' : aba === 'esqueci' ? 'Senha nova' : 'Entrar'; }
    A.trocar(raiz, h('section.conta-tela', null, h('h1', null, titulo), corpo));
    pintarBotao();
  };

  /* atualiza o estado e as contagens sem redesenhar (não fecha nada que a pessoa abriu nem apaga o que digitou) */
  function aoMudar() {
    pintarBotao();
    if (!naTela()) return;
    const st = document.getElementById('conta-estado');
    if (st) st.textContent = A.statusTexto('fichas');
    const ct = document.getElementById('conta-contagem');
    if (ct) ct.textContent = textoContagem();
  }
  const assinatura = v => { try { const o = JSON.parse(v || 'null'); return o && o.uid ? o.uid + (o.expirada ? '!' : '') : ''; } catch (e) { return ''; } };

  A.conta = {
    pintar: pintarBotao,
    iniciar() {
      [A.armazem, A.mesas, A.mapas].forEach(a => a.ouvir(aoMudar));
      if (A.armazem.modo() === 'nuvem') {
        A.nuvem.aoEstado(st => {
          aoMudar();
          if (st === 'sessao') {
            A.aviso('Sua sessão terminou. Entre de novo (botão de conta, no topo) para voltar a sincronizar.', 'erro');
            if (naTela() && !document.querySelector('dialog[open]')) A.render();
          }
        });
      }
      /* outra aba entrou, saiu ou trocou de conta: esta recarrega para não misturar as cópias */
      if (nuvemLigada()) window.addEventListener('storage', e => {
        if (e.key === A.nuvem.GUARDA && assinatura(e.oldValue) !== assinatura(e.newValue)) { A.armazem.parar(); location.reload(); }
      });
      pintarBotao();
    }
  };
})(window.APP);
