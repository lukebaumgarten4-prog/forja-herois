/* Testes do código da ficha (js/codigo.js).
   Rodar dentro da pasta forja-herois:   node testes/codigo.test.js
   Base: as duas fichas reais exportadas pelo app (testes/fichas/algor.json e barbaro.json). */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib');
const RAIZ = path.join(__dirname, '..');

/* carrega o motor + código num contexto separado, com as APIs do navegador que o código usa */
function carregar(semCompressao) {
  const ctx = { window: {}, console, TextEncoder, TextDecoder, Blob, Response };
  if (!semCompressao) { ctx.CompressionStream = CompressionStream; ctx.DecompressionStream = DecompressionStream; }
  ctx.window.window = ctx.window;
  vm.createContext(ctx);
  ['regras.js', 'origens.js', 'classes.js', 'magias.js', 'motor.js', 'avisos.js', 'codigo.js'].forEach(f =>
    vm.runInContext(fs.readFileSync(path.join(RAIZ, 'js', f), 'utf8'), ctx, { filename: 'js/' + f }));
  return ctx.window.DND;
}
const D = carregar();
const C = D.codigo;

const bruta = nome => JSON.parse(fs.readFileSync(path.join(__dirname, 'fichas', nome), 'utf8')).fichas[0];
const ficha = (nome, mudar) => { const o = bruta(nome); if (mudar) mudar(o); return D.normalizar(o); };
const ALFA = /^[1-9A-HJ-NP-Za-km-z]+$/;

/* monta um código "à mão" (para testar códigos estranhos que o app nunca geraria) */
function codigoDe(bytes, comprimido) {
  const dados = comprimido ? zlib.deflateRawSync(bytes) : bytes;
  const tudo = new Uint8Array(dados.length + 5);
  tudo[0] = comprimido ? 1 : 0;
  tudo.set(dados, 1);
  const s = C._interno.soma(tudo.subarray(0, dados.length + 1));
  tudo.set([s >>> 24, (s >>> 16) & 255, (s >>> 8) & 255, s & 255], dados.length + 1);
  return 'FORJA1' + C._interno.paraLetras(tudo);
}

const fila = [];
const grupo = nome => fila.push({ grupo: nome });
const teste = (nome, fn) => fila.push({ nome, fn });
function igual(atual, esperado, msg) {
  const a = JSON.stringify(atual), b = JSON.stringify(esperado);
  if (a !== b) throw new Error((msg ? msg + ': ' : '') + 'esperava ' + b + ', veio ' + a);
}
function certo(v, msg) { if (!v) throw new Error(msg); }
async function falhaCom(promessa, motivo) {
  try { await promessa; } catch (e) {
    if (e.motivo !== motivo) throw new Error('esperava o erro "' + motivo + '", veio "' + e.motivo + '" (' + e.message + ')');
    return e;
  }
  throw new Error('esperava o erro "' + motivo + '", mas o código foi lido');
}
/* o que importa na ficha: tudo menos id e datas, e os números que o motor calcula */
const numeros = p => { const d = D.derivar(p); return { nivel: d.nivel, ca: d.ca, pvMax: d.pvMax, ini: d.iniciativa, atr: d.atr, bp: d.bp }; };

/* ---------------------------------------------------------------- */
grupo('Gerar e ler');

for (const nome of ['algor.json', 'barbaro.json']) {
  teste(nome + ': o código volta como a mesma ficha', async () => {
    const p = ficha(nome);
    const cod = await C.gerar(p);
    certo(cod.startsWith('FORJA1'), 'não começa com FORJA1: ' + cod.slice(0, 10));
    certo(ALFA.test(cod.slice(6)), 'tem caractere fora do alfabeto');
    certo(cod.length < 1000, 'código longo demais: ' + cod.length);
    const q = await C.ler(cod);
    igual(C.assinatura(q), C.assinatura(p), 'conteúdo');
    igual(numeros(q), numeros(p), 'números da ficha');
    console.log('          (' + cod.length + ' caracteres)');
  });
}

teste('Quem cola ganha id e data novos (nunca o id de quem mandou)', async () => {
  const p = ficha('algor.json');
  const cod = await C.gerar(p);
  const a = await C.ler(cod), b = await C.ler(cod);
  certo(a.id !== p.id && b.id !== p.id && a.id !== b.id, 'id repetido: ' + [p.id, a.id, b.id]);
  igual(a.atualizado, '');
  certo(!isNaN(Date.parse(a.criado)), 'data de criação inválida: ' + a.criado);
});

teste('Guarda o que não dá para recalcular: nomes trocados, quantidades, PV 0, notas, jogador', async () => {
  const p = ficha('barbaro.json', o => {
    o.jogador = 'Ana';
    o.notas = 'Linha 1\nAcentuação: ção, é, ü — e emoji 🐉';
    o.pvAtual = 0; o.pvTemp = 5; o.po = 12.5;
    o.gastos = { n1: 1 };
    o.avisosIgnorados = ['compra:car:11'];
    o.inv[0].n = 'Machado do Vovô';   /* nome diferente do catálogo */
    o.inv.push({ k: 'x', n: 'Corda élfica', q: 3 });
  });
  const q = await C.ler(await C.gerar(p));
  igual(C.assinatura(q), C.assinatura(p));
  igual([q.jogador, q.notas, q.pvAtual, q.pvTemp, q.po], ['Ana', p.notas, 0, 5, 12.5]);
  igual(q.inv[0].n, 'Machado do Vovô');
  igual(q.inv[q.inv.length - 1], { k: 'x', n: 'Corda élfica', q: 3 });
  const pacote = q.inv.find(i => i.k === 'p');
  igual(pacote.d, D.PACOTES[pacote.id].itens, 'conteúdo do pacote');
});

teste('PV cheio (vazio na ficha) continua vazio', async () => {
  const p = ficha('algor.json', o => { o.pvAtual = null; });
  igual((await C.ler(await C.gerar(p))).pvAtual, null);
});

teste('Lê o código no meio de uma mensagem ("olha a ficha: ... valeu!")', async () => {
  const p = ficha('algor.json'), cod = await C.gerar(p);
  igual(C.assinatura(await C.ler('olha a ficha: ' + cod + ' valeu!')), C.assinatura(p));
  igual(C.assinatura(await C.ler('(' + cod + ').')), C.assinatura(p));
});

teste('Lê o código quebrado em várias linhas ou com espaços', async () => {
  const p = ficha('barbaro.json'), cod = await C.gerar(p);
  const quebrado = cod.match(/.{1,60}/g).join('\n');
  igual(C.assinatura(await C.ler(quebrado + '\nvaleu')), C.assinatura(p));
  igual(C.assinatura(await C.ler('  \n' + cod.slice(0, 6) + ' ' + cod.slice(6) + '  ')), C.assinatura(p));
});

teste('Colado duas vezes seguidas: lê o primeiro', async () => {
  const p = ficha('algor.json'), cod = await C.gerar(p);
  igual(C.assinatura(await C.ler(cod + cod)), C.assinatura(p));
});

teste('"forja1" em minúsculas no começo também vale', async () => {
  const p = ficha('algor.json'), cod = await C.gerar(p);
  igual(C.assinatura(await C.ler('forja1' + cod.slice(6))), C.assinatura(p));
});

teste('Navegador sem compressão gera código maior, que qualquer um lê', async () => {
  const D2 = carregar(true);
  const p = ficha('algor.json');
  const cod = await D2.codigo.gerar(D2.normalizar(bruta('algor.json')));
  const comprimido = await C.gerar(p);
  certo(cod.length > comprimido.length, 'deveria ser maior: ' + cod.length + ' x ' + comprimido.length);
  igual(C.assinatura(await C.ler(cod)), C.assinatura(p));
  igual(C.assinatura(await D2.codigo.ler(cod)), C.assinatura(p), 'lido no navegador sem compressão');
});

teste('Ficha grande (notas no limite de 20 mil letras) ainda vai e volta', async () => {
  const p = ficha('algor.json', o => { o.notas = 'Sessão 12: o grupo entrou na cripta de Barovia e encontrou um baú. '.repeat(400).slice(0, 20000); });
  const cod = await C.gerar(p);
  igual(C.assinatura(await C.ler(cod)), C.assinatura(p));
  console.log('          (' + cod.length + ' caracteres com 20 mil letras de notas)');
});

/* ---------------------------------------------------------------- */
grupo('Códigos com problema');

teste('Vazio', () => falhaCom(C.ler('   \n '), 'vazio'));
teste('Texto qualquer', () => falhaCom(C.ler('oi, tudo bem? me manda a ficha'), 'nao-e-codigo'));
teste('JSON exportado colado no lugar do código', () => falhaCom(C.ler(fs.readFileSync(path.join(__dirname, 'fichas', 'algor.json'), 'utf8')), 'nao-e-codigo'));

teste('Código cortado no fim, no meio ou logo depois do FORJA1', async () => {
  const cod = await C.gerar(ficha('algor.json'));
  for (const corte of [1, 5, 11, Math.floor(cod.length / 2), cod.length - 7]) await falhaCom(C.ler(cod.slice(0, cod.length - corte)), 'incompleto');
  await falhaCom(C.ler('FORJA1'), 'incompleto');
});

teste('Uma letra trocada no meio', async () => {
  const cod = await C.gerar(ficha('barbaro.json'));
  const i = Math.floor(cod.length / 2), troca = cod[i] === 'a' ? 'b' : 'a';
  await falhaCom(C.ler(cod.slice(0, i) + troca + cod.slice(i + 1)), 'incompleto');
});

teste('Código de uma versão futura (FORJA2)', () => falhaCom(C.ler('FORJA2abcdef'), 'versao'));

teste('Código que se expande demais (bomba de compressão) para antes de encher a memória', () =>
  falhaCom(C.ler(codigoDe(Buffer.alloc(3 * 1024 * 1024, 32), true)), 'grande'));

teste('Código certinho mas sem ficha dentro', async () => {
  await falhaCom(C.ler(codigoDe(Buffer.from('[1,2,3]'), true)), 'sem-ficha');
  await falhaCom(C.ler(codigoDe(Buffer.from('{"nome":"Sem níveis"}'), true)), 'sem-ficha');
  await falhaCom(C.ler(codigoDe(Buffer.from('{"niveis":[{"c":"classe-que-nao-existe"}]}'), false)), 'sem-ficha');
});

teste('Código montado de má-fé é limpo como uma importação', async () => {
  const o = bruta('algor.json');
  o.id = 'pmx7ynfzg3rfrw';                       /* id de uma ficha que já existe em quem cola */
  o.nome = '<img src=x onerror=alert(1)>' + 'x'.repeat(200);
  o.especie = 'especie-inventada';
  o.campoEstranho = { a: 1 };
  o.inv.push({ k: 'a', id: '__proto__', n: 'Arma falsa' }, { k: '__proto__', id: 'constructor' });
  const q = await C.ler(codigoDe(Buffer.from(JSON.stringify(o)), true));
  certo(q.id !== 'pmx7ynfzg3rfrw', 'reaproveitou o id');
  igual(q.nome.length, 80, 'nome cortado no limite');
  igual(q.especie, '');
  certo(!('campoEstranho' in q), 'campo desconhecido passou');
  igual(q.inv.slice(-2).map(i => [i.k, i.n, i.id]), [['x', 'Arma falsa', undefined], ['x', 'Item', undefined]]);
});

teste('Ids com nomes internos do JavaScript (__proto__, constructor...) não derrubam a ficha', () => {
  const base = bruta('algor.json'), quebras = [];
  const tentar = (rotulo, mudar) => {
    const o = JSON.parse(JSON.stringify(base));
    mudar(o);
    try { const p = D.normalizar(o), d = D.derivar(p); D.avisos.avaliar(p, D, d); }
    catch (e) { quebras.push(rotulo + ': ' + e.message); }
  };
  for (const m of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf', 'isPrototypeOf', 'id-que-nao-existe', '']) {
    tentar('especie=' + m, o => { o.especie = m; });
    tentar('antecedente=' + m, o => { o.antecedente = m; });
    tentar('nível de ' + m, o => { o.niveis.push({ c: m, pv: 5 }); });
    tentar('magias de ' + m, o => { o.magias[m] = { prep: ['comando'] }; });
    tentar('magia preparada ' + m, o => { o.magias.paladino.prep.push(m); });
    for (const k of ['a', 'r', 'f', 'p']) tentar('item ' + k + ' ' + m, o => { o.inv.push({ k, id: m, n: 'x' }); });
    tentar('veste.arm=' + m, o => { o.veste.arm = m; });
    tentar('escolha chamada ' + m, o => { o.esc[m] = 'x'; });
    for (const k of Object.keys(base.esc)) {
      tentar('esc[' + k + ']=' + m, o => { o.esc[k] = Array.isArray(o.esc[k]) ? [m] : m; });
      tentar('esc[' + k + ']={id:' + m + '}', o => { o.esc[k] = { id: m }; });
    }
  }
  igual(quebras, []);
});

/* ---------------------------------------------------------------- */
grupo('Assinatura (para não duplicar a mesma ficha)');

teste('Mesma ficha = mesma assinatura, mesmo com id e datas diferentes', async () => {
  const p = ficha('algor.json');
  igual(C.assinatura(await C.ler(await C.gerar(p))), C.assinatura(p));
});
teste('Ficha com PV diferente = outra assinatura', () => {
  certo(C.assinatura(ficha('algor.json')) !== C.assinatura(ficha('algor.json', o => { o.pvAtual = 3; })), 'assinaturas iguais');
});

/* ---------------------------------------------------------------- */
(async () => {
  let ok = 0, falhas = 0;
  for (const t of fila) {
    if (t.grupo) { console.log('\n' + t.grupo); continue; }
    try { await t.fn(); ok++; console.log('  ok      ' + t.nome); }
    catch (e) { falhas++; console.log('  FALHOU  ' + t.nome + '\n          ' + e.message); }
  }
  console.log('\n' + ok + ' ok, ' + falhas + ' falha(s).');
  process.exitCode = falhas ? 1 : 0;
})();
