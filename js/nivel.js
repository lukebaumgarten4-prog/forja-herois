/* Forja de Heróis — subir de nível (com multiclasse e rolagem de PV) e ajustar escolhas de uma ficha. */
window.APP = window.APP || {};
(function (A, D) {
  'use strict';
  const h = A.h, arr = D.arr;

  function naoEncontrada(raiz) {
    A.trocar(raiz, h('section.vazio-tela', null, h('h1', null, 'Ficha não encontrada'),
      h('p', null, A.store.estado === 'conectando' ? 'Ainda carregando suas fichas…' : 'Ela pode ter sido apagada.'),
      h('a.btn.prim', { href: '#fichas' }, 'Ver fichas')));
  }
  A.naoEncontrada = naoEncontrada;

  /* ---------- subir de nível ---------- */
  A.telaNivel = function (raiz, id) {
    const orig = A.armazem.obter(id);
    if (!orig) { naoEncontrada(raiz); return; }
    if (!A.sobe || A.sobe.id !== id) { A.sobe = { id, p: D.clone(orig), passo: 'classe', classe: null, base: orig.niveis.length }; A.ui.mag = {}; }
    const S = A.sobe, p = S.p;
    const d0 = D.derivar(orig);
    const voltar = () => { A.sobe = null; location.hash = '#ficha-' + id; };
    if (d0.nivel >= 20) {
      A.trocar(raiz, h('section.vazio-tela', null, h('h1', null, orig.nome + ' já está no nível 20'), h('p', null, 'Esse é o nível máximo do Livro do Jogador.'), h('a.btn.prim', { href: '#ficha-' + id }, 'Voltar à ficha')));
      return;
    }
    const novo = S.base + 1;
    const mudou = () => A.telaNivel(raiz, id);
    const ir = passo => { S.passo = passo; mudou(); window.scrollTo(0, 0); };
    const d = D.derivar(p);
    const cls = S.classe && D.CLS[S.classe];
    const nCls = cls ? d.cls[cls.id] : 0;
    const temMagias = () => cls && d.conj.some(e => e.cls === cls.id);
    const passos = [{ id: 'classe', n: 'Classe' }, { id: 'vida', n: 'Vida' }, { id: 'novidades', n: 'Novidades' }];
    if (temMagias()) passos.push({ id: 'magias', n: 'Magias' });
    passos.push({ id: 'confirmar', n: 'Confirmar' });
    if (!passos.some(x => x.id === S.passo)) S.passo = 'novidades';
    const idx = passos.findIndex(x => x.id === S.passo);
    const ultimo = p.niveis[novo - 1];

    const escolherClasse = cid => {
      S.classe = cid;
      p.niveis = orig.niveis.map(x => Object.assign({}, x)).concat([{ c: cid, pv: null, modo: null }]);
      p.esc = D.clone(orig.esc);
      p.magias = D.clone(orig.magias);
      S.rolado = null;
      mudou();
    };
    const podeAvancar = () => {
      if (S.passo === 'classe' && !cls) return 'Escolha a classe deste nível.';
      if (S.passo === 'vida' && !(ultimo && ultimo.modo)) return 'Role o dado de vida ou use a média.';
      return '';
    };
    let corpo;
    if (S.passo === 'classe') corpo = passoClasse();
    else if (S.passo === 'vida') corpo = passoVida();
    else if (S.passo === 'novidades') corpo = passoNovidades();
    else if (S.passo === 'magias') corpo = passoMagias();
    else corpo = passoConfirmar();

    A.trocar(raiz, h('div.assistente.nivel', null,
      h('div.assistente-topo', { id: 'topo-passo' },
        h('div.titulo-linha', null, h('h1', null, 'Subir de nível: ' + (orig.nome || 'sem nome')),
          h('p.sub', null, 'Nível ' + S.base + ' → ' + novo + (cls ? ' · ' + cls.n + ' ' + nCls : ''))),
        h('nav.passos', { 'aria-label': 'Etapas' }, h('ol', null, passos.map((x, i) => h('li', null,
          h('button.passo' + (x.id === S.passo ? '.atual' : '') + (i < idx ? '.ok' : ''), {
            type: 'button', 'aria-current': x.id === S.passo ? 'step' : null,
            onclick: () => { const f = passos.slice(0, i).map(y => { const ant = S.passo; S.passo = y.id; const r = podeAvancar(); S.passo = ant; return r; }).find(Boolean); if (f) { A.aviso(f, 'erro'); return; } ir(x.id); }
          }, h('span.passo-num', null, i < idx ? A.icone('check') : String(i + 1)), h('span.passo-n', null, x.n))))))),
      h('div.passo-corpo', null, corpo),
      h('div.passo-barra', null,
        idx === 0 ? h('button.btn.sec', { type: 'button', onclick: voltar }, A.icone('x'), 'Cancelar')
          : h('button.btn.sec', { type: 'button', onclick: () => ir(passos[idx - 1].id) }, A.icone('voltar'), 'Voltar'),
        h('span.passo-pos', null, 'Etapa ' + (idx + 1) + ' de ' + passos.length),
        S.passo === 'confirmar'
          ? h('button.btn.prim', { type: 'button', onclick: confirmar }, A.icone('check'), 'Confirmar nível ' + novo)
          : h('button.btn.prim', { type: 'button', onclick: () => { const f = podeAvancar(); if (f) { A.aviso(f, 'erro'); return; } ir(passos[idx + 1].id); } }, 'Próximo', A.icone('seta')))));

    function passoClasse() {
      const atuais = d0.classes.map(x => x.c);
      const outras = D.CLASSES.filter(c => !d0.cls[c.id]);
      const previa = (c, n) => {
        const fs = (c.niv[n] || []).map(f => (f.subf ? 'característica da subclasse' : f.n));
        return fs.length ? fs.join(', ') : 'sem característica nova (só PV e magias)';
      };
      const cartao = (c, n, falhas, extra) => h('button.cartao-op.nivel-op' + (S.classe === c.id ? '.on' : '') + (falhas.length ? '.bloq' : ''), {
        type: 'button', 'aria-pressed': S.classe === c.id ? 'true' : 'false', 'aria-disabled': falhas.length ? 'true' : null, 'data-fk': 'nc|' + c.id,
        onclick: () => { if (falhas.length) { A.aviso(falhas.join('. ') + '.', 'erro'); return; } escolherClasse(c.id); }
      }, A.emblema(c.id), h('span.co-n', null, c.n + ' ' + n), h('span.co-sub', null, 'Ganha: ' + previa(c, n)),
      falhas.length ? h('span.op-off', null, A.icone('alerta'), falhas.join('. ')) : null, extra || null);
      /* só mostra as classes que o personagem pode pegar agora; as outras ficam recolhidas, com o motivo */
      const ganhos = c => {
        const m = c.multi || {};
        return [m.armas ? 'armas ' + A.armasTxt(m.armas).toLowerCase() : '', m.treino && m.treino.length ? 'armaduras ' + m.treino.map(t => D.TREINO_ARMADURA[t].toLowerCase()).join(', ') : '',
          m.per ? m.per.qtd + ' perícia' : '', m.ferr ? 'ferramenta' : ''].filter(Boolean).join(', ');
      };
      const multis = outras.map(c => ({ c, falhas: D.podeMulticlasse(d0, c.id) }));
      const livres = multis.filter(x => !x.falhas.length), presas = multis.filter(x => x.falhas.length);
      const propria = d0.classes.map(x => D.requisitoClasse(x.c, d0)).filter(Boolean);
      return [h('h2', null, 'Em qual classe vai o nível ' + novo + '?'),
        h('p.lead', null, 'Continue na sua classe ou comece outra (multiclasse). Para multiclassear, você precisa de 13 no atributo principal da classe nova e das que já tem.'),
        h('h3', null, 'Continuar'),
        h('div.grade-cartoes.largos', null, atuais.map(c => cartao(c, d0.cls[c.id] + 1, []))),
        h('h3', null, 'Multiclasse: começar uma classe nova'),
        livres.length ? h('div.grade-cartoes.largos', null, livres.map(x => cartao(x.c, 1, [], ganhos(x.c) ? h('span.co-sub', null, 'Proficiências: ' + ganhos(x.c)) : null)))
          : h('p.vazio', null, propria.length ? 'Ainda não dá para multiclassear: ' + propria.join('; ') + '.' : 'Nenhuma classe nova disponível com os seus atributos atuais.'),
        presas.length ? A.det('mc-presas', 'Classes que você ainda não pode pegar (' + presas.length + ')', () =>
          h('ul.mini-lista', null, presas.map(x => h('li', null, x.falhas.join('; ') + '.')))) : null,
        cls ? h('section.cartao', null, h('h3', null, cls.n), A.detalheClasse(cls)) : null];
    }

    function passoVida() {
      const dv = cls.dv, media = dv / 2 + 1;
      const con = d.mod.con;
      const drac = d.ef.pvSub && cls.id === 'feiticeiro' && (d.cls.feiticeiro || 0) > 3 ? 1 : 0;   // Resiliência Dracônica: +1 por nível de Feiticeiro
      const extras = d.ef.pvNivel + ((D.ESP[p.especie] || {}).pvNivel || 0) + drac;
      const dado = A.dadoSvg(dv, ultimo.modo ? ultimo.pv : null);
      const total = ultimo.modo ? Math.max(1, ultimo.pv + con) + extras : null;
      const rolar = () => {
        if (ultimo.modo) return;
        const v = A.rolar(dv);
        ultimo.pv = v; ultimo.modo = 'rolar';
        A.animarDado(dado, dv, v, () => setTimeout(mudou, A.reduzido() ? 0 : 450));
      };
      const usarMedia = () => { if (ultimo.modo) return; ultimo.pv = media; ultimo.modo = 'media'; mudou(); };
      return [h('h2', null, 'Pontos de Vida'),
        h('p.lead', null, 'A cada nível você ganha o resultado do seu Dado de Vida (d' + dv + ' de ' + cls.n + ') + seu modificador de Constituição (' + A.sinal(con) + '). Você pode rolar ou ficar com a média garantida (' + media + ').'),
        h('div.rolagem-pv', null,
          h('div.dado-palco', null, dado),
          h('div.rolagem-acoes', null,
            h('button.btn.prim.grande', { type: 'button', disabled: !!ultimo.modo, onclick: rolar }, A.icone('dado'), 'Rolar d' + dv),
            h('button.btn.sec.grande', { type: 'button', disabled: !!ultimo.modo, onclick: usarMedia }, 'Usar a média (' + media + ')'),
            ultimo.modo ? h('p.resultado', { 'aria-live': 'polite' },
              (ultimo.modo === 'rolar' ? 'Você rolou ' + ultimo.pv : 'Média: ' + ultimo.pv) + (con < 0 ? ' − ' : ' + ') + Math.abs(con) + ' (Con)' + (extras ? ' + ' + extras + ' (bônus por nível)' : '') + ' = ',
              h('strong', null, '+' + total + ' PV')) : h('p.dica', null, 'Depois de rolar, o resultado fica valendo.'))),
        h('p', null, 'PV máximo: ', h('strong', null, String(d0.pvMax)), ' → ', h('strong', null, ultimo.modo ? String(d.pvMax) : '?'))];
    }

    function passoNovidades() {
      const nn = d.cls[cls.id];
      const sub = d.subs[cls.id];
      const fs = (cls.niv[nn] || []).filter(f => f.n && !f.sub);
      const fsSub = sub && sub.niv[nn] ? sub.niv[nn].filter(f => f.n) : [];
      const slots = d.escolhasLista.filter(s => s.nivel === novo && s.key !== cls.id + '.sub');
      const slotSub = d.escolhasLista.find(s => s.key === cls.id + '.sub' && s.nivel === novo);
      const esp = D.ESP[p.especie];
      const novasEsp = [];
      if (esp) {
        Object.keys(esp.magias || {}).forEach(lv => { if (+lv === novo) novasEsp.push(...esp.magias[lv]); });
        if (esp.magiasOp) { const m = esp.magiasOp.mapa[p.esc['esp.' + esp.magiasOp.k]]; if (m && m[novo]) novasEsp.push(...m[novo]); }
        esp.tracos.filter(t => new RegExp('\\(nível ' + novo + '\\)').test(t.n)).forEach(t => fs.push({ n: t.n, d: t.d, especie: 1 }));
      }
      const multi = nn === 1 ? cls.multi || {} : null;
      const muda = [];
      if (D.bp(novo) > D.bp(S.base)) muda.push('Seu bônus de proficiência sobe para +' + D.bp(novo) + '.');
      const e0 = d0.conj.find(e => e.cls === cls.id), e1 = d.conj.find(e => e.cls === cls.id);
      if (e1) {
        if (!e0 || e1.truques > e0.truques) muda.push('Truques: ' + (e0 ? e0.truques : 0) + ' → ' + e1.truques + '.');
        if (!e0 || e1.prep > e0.prep) muda.push('Magias preparadas: ' + (e0 ? e0.prep : 0) + ' → ' + e1.prep + '.');
        if (!e0 || e1.maxNv > e0.maxNv) muda.push('Agora você pode preparar magias de nível ' + e1.maxNv + '.');
        if (e1.grimorio) muda.push('Anote ' + (e0 ? 2 : 6) + ' magias novas no grimório.');
      }
      if (JSON.stringify(d.slots) !== JSON.stringify(d0.slots)) muda.push('Espaços de magia: ' + (d.slots.length ? d.slots.map((q, i) => q + '× nv ' + (i + 1)).join(', ') : 'nenhum') + '.');
      if (d.pacto && JSON.stringify(d.pacto) !== JSON.stringify(d0.pacto)) muda.push('Magia de Pacto: ' + d.pacto.qtd + ' espaços de nível ' + d.pacto.nv + '.');
      novasEsp.forEach(id => { if (D.MAG[id]) muda.push('Sua espécie libera a magia ' + D.MAG[id].n + '.'); });
      return [h('h2', null, 'O que muda no nível ' + novo),
        muda.length ? h('ul.beneficios', null, muda.map(x => h('li', null, x))) : null,
        multi ? h('section.cartao', null, h('h3', null, 'Ao entrar em ' + cls.n + ' você ganha'),
          h('ul.beneficios', null,
            multi.armas ? h('li', null, 'Armas: ' + A.armasTxt(multi.armas)) : null,
            multi.treino && multi.treino.length ? h('li', null, 'Armaduras: ' + multi.treino.map(t => D.TREINO_ARMADURA[t]).join(', ')) : null,
            Array.isArray(multi.ferr) ? h('li', null, 'Ferramentas: ' + multi.ferr.map(f => D.FERR[f].n).join(', ')) : null,
            h('li', null, 'Proficiência em testes de resistência (TR) e equipamento inicial não vêm na multiclasse: seus TR continuam os da classe inicial.'))) : null,
        fs.length ? [h('h3', null, cls.n + ' ' + nn), A.listaCarac(fs.map(f => ({ n: f.n, d: f.d, fonte: f.especie ? (esp && esp.n) : '' })))] : null,
        slotSub ? [h('h3', null, 'Escolha sua subclasse'), h('p.lead', null, 'No nível 3 toda classe escolhe um caminho. Leia cada opção: ela define as características dos níveis seguintes.'), A.blocoEscolha(p, slotSub, d, mudou)] : null,
        fsSub.length ? [h('h3', null, sub.n + ' (nível ' + nn + ')'), A.listaCarac(fsSub.map(f => ({ n: f.n, d: f.d })))] : null,
        slots.length ? [h('h3', null, 'Decisões deste nível'), slots.map(s => A.blocoEscolha(p, s, d, mudou))] : null,
        !fs.length && !slotSub && !fsSub.length && !slots.length ? h('p.vazio', null, 'Nenhuma característica nova neste nível: você ganha PV' + (e1 ? ' e talvez magias' : '') + '.') : null];
    }

    function passoMagias() {
      const e = d.conj.find(x => x.cls === cls.id);
      return [h('h2', null, 'Magias de ' + e.nome),
        h('p.lead', null, 'Ajuste suas magias para o novo nível. ' + (e.troca || '')),
        A.seletorMagias(p, d, e, mudou)];
    }

    function passoConfirmar() {
      const pend = d.pend.filter(x => (x.s ? x.s.nivel === novo : x.magia === cls.id));
      return [h('h2', null, 'Tudo certo?'),
        h('div.stats', null,
          stat('Nível', S.base + ' → ' + novo, 'nivel'), stat('PV máximo', d0.pvMax + ' → ' + d.pvMax, 'coracao'),
          stat('Proficiência', '+' + d.bp, 'estrela'), stat('Classe', cls.n + ' ' + d.cls[cls.id], 'escudo')),
        pend.length ? h('section.cartao.pendencias', null, h('h3', null, A.icone('alerta'), 'Ainda falta decidir'),
          h('ul', null, pend.map(x => h('li', null, x.s ? A.tituloEscolha(x.s) + (x.st.falta ? ': falta ' + x.st.falta : '') : 'Magias de ' + x.e.nome))),
          h('p.dica', null, 'Você pode confirmar assim mesmo e resolver depois pela ficha.')) : h('p.tudo-ok', null, A.icone('check'), 'Tudo escolhido.'),
        A.resumoFicha(p, d)];
    }

    function confirmar() {
      if (!ultimo || !ultimo.modo) { A.aviso('Defina os PV deste nível primeiro.', 'erro'); return; }
      const dFinal = D.derivar(p);
      const atual = orig.pvAtual == null ? d0.pvMax : orig.pvAtual;
      p.pvAtual = Math.min(dFinal.pvMax, atual + (dFinal.pvMax - d0.pvMax));
      D.podar(p);
      A.armazem.salvar(p);
      A.sobe = null;
      A.aviso((p.nome || 'Personagem') + ' chegou ao nível ' + novo + '!');
      location.hash = '#ficha-' + id;
    }
  };
  const stat = (rot, val, ico) => h('div.stat', null, A.icone(ico), h('span.stat-v', null, String(val)), h('span.stat-r', null, rot));
  A.stat = stat;

  /* ---------- ajustar escolhas (resolver pendências, trocar magias, renomear) ---------- */
  A.telaAjustar = function (raiz, id) {
    const orig = A.armazem.obter(id);
    if (!orig) { naoEncontrada(raiz); return; }
    if (!A.ajuste || A.ajuste.id !== id) { A.ajuste = { id, p: D.clone(orig), so: null }; A.ui.mag = {}; }
    const S = A.ajuste, p = S.p;
    const d = D.derivar(p);
    const mudou = () => A.telaAjustar(raiz, id);
    if (S.so == null) S.so = d.pend.length > 0;
    const pendentes = new Set(d.pend.filter(x => x.s).map(x => x.s.key));
    const slots = d.escolhasLista.filter(s => !S.so || pendentes.has(s.key));
    const grupos = [['especie', 'Espécie'], ['antecedente', 'Antecedente e origem'], ['classe', 'Classe']];
    const sair = () => { A.ajuste = null; location.hash = '#ficha-' + id; };
    const salvar = () => {
      p.nome = p.nome.trim() || orig.nome;
      D.podar(p);
      A.armazem.salvar(p);
      A.ajuste = null;
      A.aviso('Alterações salvas.');
      location.hash = '#ficha-' + id;
    };
    const conjs = d.conj.filter(e => !S.so || !(e.estado && e.estado.ok));
    A.trocar(raiz, h('div.assistente.ajustar', null,
      h('div.assistente-topo', null, h('div.titulo-linha', null, h('h1', null, 'Escolhas de ' + (orig.nome || 'sem nome')),
        h('p.sub', null, d.pend.length ? A.plural(d.pend.length, 'pendência', 'pendências') + ' para resolver' : 'Nenhuma pendência. Você pode revisar e trocar escolhas.'))),
      h('div.passo-corpo', null,
        h('section.cartao.formulario', null,
          h('label.campo-bloco', null, h('span.campo-rot', null, 'Nome do personagem'),
            h('input.campo', { type: 'text', value: p.nome, maxlength: 80, 'data-fk': 'aj-nome', oninput: e => { p.nome = e.target.value; } })),
          h('label.campo-bloco', null, h('span.campo-rot', null, 'Jogador'),
            h('input.campo', { type: 'text', value: p.jogador, maxlength: 80, 'data-fk': 'aj-jog', oninput: e => { p.jogador = e.target.value; } }))),
        h('label.alternar.grande', null, h('input', { type: 'checkbox', checked: S.so, onchange: e => { S.so = e.target.checked; mudou(); } }), 'Mostrar só o que falta escolher'),
        grupos.map(([g, t]) => { const l = slots.filter(s => s.grupo === g); return l.length ? [h('h2', null, t), l.map(s => A.blocoEscolha(p, s, d, mudou))] : null; }),
        conjs.length ? [h('h2', null, 'Magias'), conjs.map(e => A.seletorMagias(p, d, e, mudou))] : null,
        !slots.length && !conjs.length ? h('p.tudo-ok', null, A.icone('check'), 'Nada pendente.') : null),
      h('div.passo-barra', null,
        h('button.btn.sec', { type: 'button', onclick: sair }, A.icone('x'), 'Cancelar'),
        h('span.passo-pos', null, ''),
        h('button.btn.prim', { type: 'button', onclick: salvar }, A.icone('check'), 'Salvar alterações'))));
  };
})(window.APP, window.DND);
