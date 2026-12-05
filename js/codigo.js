/* Forja de Heróis — código da ficha.
   Transforma uma ficha num texto para mandar a outra pessoa (WhatsApp, Discord...) e lê
   esse texto de volta. Não usa internet nem servidor: a ficha inteira vai dentro do código.

   Formato: "FORJA1" + letras( [formato][dados][soma] )
     formato 1 = JSON comprimido (deflate-raw); 0 = JSON puro (navegador sem compressão).
     soma = FNV-1a de 32 bits de [formato][dados]: diz se o código chegou inteiro.
   As letras são o alfabeto base58 (só letras e números, sem 0, O, I e l), em blocos de
   8 bytes = 11 letras. Sem "_" nem "-": o Discord não vira nada em itálico e um duplo
   clique seleciona o código inteiro. */
window.DND = window.DND || {};
(function (D) {
  'use strict';
  const PREFIXO = 'FORJA', VERSAO = '1';
  const ALFA = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  const VALOR = {}; [...ALFA].forEach((c, i) => { VALOR[c] = i; });
  const LETRAS = [0, 2, 3, 5, 6, 7, 9, 10, 11];   /* letras usadas por um bloco de 0..8 bytes */
  const MAX_TEXTO = 100000, MAX_JSON = 512 * 1024;

  const MSG = {
    vazio: 'Cole o código primeiro.',
    'nao-e-codigo': 'Isso não parece um código de ficha. O código da Forja de Heróis começa com FORJA1.',
    incompleto: 'O código chegou cortado ou com alguma letra trocada. Peça para copiarem de novo pelo botão "Copiar código" e cole tudo, do FORJA1 até o fim.',
    versao: 'Esse código veio de uma versão mais nova da Forja de Heróis. Atualize a página e tente de novo.',
    grande: 'Esse código é grande demais para ser uma ficha.',
    'sem-ficha': 'O código foi lido, mas não tem uma ficha dentro.',
    navegador: 'Este navegador não consegue abrir códigos de ficha. Atualize o navegador ou use outro.'
  };
  function falha(motivo) { const e = new Error(MSG[motivo]); e.motivo = motivo; return e; }

  /* ---------- letras (base58 em blocos) ---------- */
  function paraLetras(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 8) {
      const bloco = bytes.subarray(i, i + 8);
      let n = BigInt(0);
      for (let j = 0; j < bloco.length; j++) n = (n << BigInt(8)) | BigInt(bloco[j]);
      let parte = '';
      for (let j = 0; j < LETRAS[bloco.length]; j++) { parte = ALFA[Number(n % BigInt(58))] + parte; n /= BigInt(58); }
      s += parte;
    }
    return s;
  }
  /* null = não forma bytes (tamanho impossível ou letra fora do alfabeto) */
  function deLetras(s) {
    const out = [];
    for (let i = 0; i < s.length; i += 11) {
      const parte = s.slice(i, i + 11), k = LETRAS.indexOf(parte.length);
      if (k < 1) return null;
      let n = BigInt(0);
      for (const c of parte) { const v = VALOR[c]; if (v === undefined) return null; n = n * BigInt(58) + BigInt(v); }
      if (n >> BigInt(8 * k)) return null;
      for (let j = k - 1; j >= 0; j--) out.push(Number((n >> BigInt(8 * j)) & BigInt(255)));
    }
    return new Uint8Array(out);
  }

  function soma(bytes) {
    let h = 0x811c9dc5;
    for (let i = 0; i < bytes.length; i++) { h ^= bytes[i]; h = Math.imul(h, 0x01000193); }
    return h >>> 0;
  }
  const somaConfere = b => {
    if (!b || b.length < 6) return false;
    const n = b.length - 4;
    return (((b[n] << 24) | (b[n + 1] << 16) | (b[n + 2] << 8) | b[n + 3]) >>> 0) === soma(b.subarray(0, n));
  };

  /* ---------- compressão (do próprio navegador) ---------- */
  const podeComprimir = () => { try { new CompressionStream('deflate-raw'); return true; } catch (e) { return false; } };
  async function comprimir(bytes) {
    const s = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  /* Para no meio se passar do limite (código feito para encher a memória). */
  async function descomprimir(bytes) {
    const leitor = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const partes = [];
    let total = 0;
    for (;;) {
      const { done, value } = await leitor.read();
      if (done) break;
      total += value.length;
      if (total > MAX_JSON) { try { await leitor.cancel(); } catch (e) { /* já parou */ } throw falha('grande'); }
      partes.push(value);
    }
    const out = new Uint8Array(total);
    let i = 0;
    partes.forEach(p => { out.set(p, i); i += p.length; });
    return out;
  }

  /* ---------- ficha enxuta: só o que não dá para recalcular ---------- */
  const CATALOGO = { a: 'ARMAS', r: 'ARMADURAS', f: 'FERR', p: 'PACOTES' };
  const tem = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const doCatalogo = it => {
    const c = tem(CATALOGO, it.k) ? D[CATALOGO[it.k]] : null;
    return c && typeof it.id === 'string' && tem(c, it.id) ? c[it.id] : null;
  };
  function enxugar(ficha) {
    const o = D.clone(D.normalizar(ficha));
    delete o.id; delete o.criado; delete o.atualizado;   /* quem recebe ganha id e data próprios */
    o.inv = o.inv.map(it => {
      const r = Object.assign({}, it), cat = doCatalogo(it);
      if (r.k === 'p') delete r.d;               /* conteúdo do pacote: vem do catálogo */
      if (cat && cat.n === r.n) delete r.n;      /* nome igual ao do catálogo */
      if (r.q === 1) delete r.q;
      return r;
    });
    Object.keys(o).forEach(k => {
      const v = o[k];
      if (v == null || v === '' || (Array.isArray(v) ? !v.length : typeof v === 'object' && !Object.keys(v).length)) delete o[k];
    });
    return o;
  }
  function restaurar(o) {
    if (Array.isArray(o.inv)) o.inv.forEach(it => {
      if (it && typeof it === 'object' && it.n == null) { const cat = doCatalogo(it); if (cat) it.n = cat.n; }
    });
    return o;
  }

  /* ---------- gerar ---------- */
  async function gerar(ficha) {
    const json = new TextEncoder().encode(JSON.stringify(enxugar(ficha)));
    const z = podeComprimir();
    const dados = z ? await comprimir(json) : json;
    const tudo = new Uint8Array(dados.length + 5);
    tudo[0] = z ? 1 : 0;
    tudo.set(dados, 1);
    const s = soma(tudo.subarray(0, dados.length + 1));
    tudo.set([s >>> 24, (s >>> 16) & 255, (s >>> 8) & 255, s & 255], dados.length + 1);
    return PREFIXO + VERSAO + paraLetras(tudo);
  }

  /* ---------- ler ---------- */
  /* Acha o código no texto colado. Aceita texto antes ("olha a ficha: FORJA1...") e depois,
     e código quebrado em linhas: junta os pedaços até a soma conferir. */
  function separar(texto) {
    const t = String(texto == null ? '' : texto);
    if (!t.trim()) throw falha('vazio');
    if (t.length > MAX_TEXTO) throw falha('grande');
    const m = /FORJA(\d)/i.exec(t);   /* um dígito só: as letras do código também podem ser dígitos */
    if (!m) throw falha('nao-e-codigo');
    if (m[1] !== VERSAO) throw falha(+m[1] > +VERSAO ? 'versao' : 'nao-e-codigo');
    let resto = t.slice(m.index + m[0].length);
    const outro = resto.search(/FORJA\d/i);          /* colou duas vezes: fica com o primeiro */
    if (outro >= 0) resto = resto.slice(0, outro);
    const pedacos = resto.split(/\s+/);
    let junto = '';
    for (let i = 0; i < pedacos.length && i < 40; i++) {
      if (i === 0 && pedacos[0] === '' && pedacos.length > 1) continue;   /* espaço logo depois do FORJA1 */
      const p = pedacos[i], letras = /^[1-9A-HJ-NP-Za-km-z]*/.exec(p)[0];
      junto += letras;
      const b = junto ? deLetras(junto) : null;
      if (somaConfere(b)) return b;
      if (letras.length < p.length) break;   /* pontuação ou outra letra: o código acabou aqui */
    }
    throw falha('incompleto');
  }

  async function ler(texto) {
    const b = separar(texto);
    const formato = b[0], dados = b.subarray(1, b.length - 4);
    let json;
    if (formato === 1) {
      if (typeof DecompressionStream !== 'function') throw falha('navegador');
      try { json = await descomprimir(dados); } catch (e) { throw e.motivo ? e : falha('incompleto'); }
    } else if (formato === 0) json = dados;
    else throw falha('versao');
    let o;
    try { o = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(json)); } catch (e) { throw falha('incompleto'); }
    if (!o || typeof o !== 'object' || Array.isArray(o) || !Array.isArray(o.niveis)) throw falha('sem-ficha');
    const ficha = D.normalizar(restaurar(o));
    if (!ficha.niveis.length) throw falha('sem-ficha');
    ficha.id = D.novoId();                       /* nunca reaproveita id: não sobrescreve ficha de quem cola */
    ficha.criado = new Date().toISOString();
    ficha.atualizado = '';
    return ficha;
  }

  /* Duas fichas com a mesma assinatura têm o mesmo conteúdo (fora id e datas). */
  const assinatura = ficha => JSON.stringify(enxugar(ficha));

  D.codigo = { PREFIXO: PREFIXO + VERSAO, MSG, gerar, ler, assinatura, enxugar, _interno: { paraLetras, deLetras, soma } };
})(window.DND);
