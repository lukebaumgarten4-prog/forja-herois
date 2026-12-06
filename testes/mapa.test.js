/* Testes dos mapas de batalha (js/mapa.js): dados, terreno, névoa, fichas, régua e o que vai para a mesa ao vivo.
   Rodar dentro da pasta forja-herois:   node testes/mapa.test.js */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const RAIZ = path.join(__dirname, '..');
const ctx = { window: {}, console };
ctx.window.window = ctx.window;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(RAIZ, 'js', 'mapa.js'), 'utf8'), ctx, { filename: 'js/mapa.js' });
const M = ctx.window.DND.mapa;

const fila = [];
const grupo = nome => fila.push({ grupo: nome });
const teste = (nome, fn) => fila.push({ nome, fn });
function igual(atual, esperado, msg) {
  const a = JSON.stringify(atual), b = JSON.stringify(esperado);
  if (a !== b) throw new Error((msg ? msg + ': ' : '') + 'esperava ' + b + ', veio ' + a);
}
function certo(v, msg) { if (!v) throw new Error(msg); }
const bits = s => Uint8Array.from(s.split('').map(Number));
const mesa = () => ({
  jogadores: [{ id: 'j1', nome: 'Lia', pv: 12, pvMax: 20, vivo: 'u:abc123' }, { id: 'j2', nome: 'Bruno', pv: 0, pvMax: 15, vivo: '' }],
  npcs: [{ id: 'n1', nome: 'Taverneira' }],
  combate: { rodada: 2, turno: 1, lista: [{ id: 'c1', nome: 'Goblin 1', pv: 7, pvMax: 7, jogadorId: '' }, { id: 'c2', nome: 'Lia', pv: 12, pvMax: 20, jogadorId: 'j1' }] }
});

grupo('Regras de 2024 (SRD 5.2)');
teste('Cada quadrado vale 1,5 m e a diagonal conta 1 quadrado', () => {
  igual(M.METROS, 1.5);
  igual(M.distancia(0, 0, 4, 0), 4);
  igual(M.distancia(0, 0, 4, 4), 4, 'diagonal');
  igual(M.distancia(2, 3, 7, 1), 5);
  igual([M.metros(1), M.metros(4), M.metros(7)], ['1,5 m', '6 m', '10,5 m']);
});
teste('Espaço por tamanho: Miúdo meio quadrado, Grande 2×2, Enorme 3×3, Imenso 4×4', () => {
  igual(M.TAMANHOS.map(t => [t.id, t.lado]), [['miudo', 0.5], ['pequeno', 1], ['medio', 1], ['grande', 2], ['enorme', 3], ['imenso', 4]]);
});

grupo('Dados do mapa');
teste('Mapa novo tem o tamanho pedido e o chão escolhido', () => {
  const m = M.novo('Cripta', 'mesa1', 12, 8, 'p');
  igual([m.nome, m.mesaId, m.cols, m.lins, m.terreno.length, m.terreno[0], m.livre], ['Cripta', 'mesa1', 12, 8, 96, 'p', true]);
  igual(M.novo('', '', 2, 999).cols, M.LIM.min, 'tamanho mínimo');
  igual(M.novo('', '', 2, 999).lins, M.LIM.lins, 'tamanho máximo');
});
teste('Normalizar conserta terreno estranho, ids repetidos e coisas fora do mapa', () => {
  const m = M.normalizar({ cols: 6, lins: 5, terreno: 'gg<>!?', objetos: [{ id: 'o1', t: 'arvore', x: 99, y: 2, s: 2 }, { id: 'o1', t: 'nada', x: 1, y: 1 }],
    fichas: [{ id: 'f1', nome: 'A'.repeat(90), tam: 'grande', x: 50, y: -3 }, { id: '__proto__', tipo: 'pj', x: 1.4, y: 2 }] });
  igual(m.terreno.length, 30);
  certo(/^gg\.+$/.test(m.terreno), 'letras estranhas viraram vazio: ' + m.terreno);
  igual([m.objetos[0].x, m.objetos[0].s, m.objetos[1].t], [4, 2, 'pedra']);
  certo(m.objetos[0].id !== m.objetos[1].id, 'ids repetidos');
  igual([m.fichas[0].nome.length, m.fichas[0].x, m.fichas[0].y], [M.LIM.ficha, 4, 0]);
  certo(m.fichas[1].id !== '__proto__', 'id perigoso passou');
  igual([m.fichas[1].x, m.fichas[1].cor], [1, 0]);
});
teste('Imagem de fundo só entra se for imagem de verdade', () => {
  const ok = M.normalizar({ fundo: { img: 'data:image/jpeg;base64,AAAA', iw: 100, ih: 50 } });
  igual([ok.fundo.img.slice(0, 15), ok.fundo.iw, ok.fundo.w], ['data:image/jpeg', 100, ok.cols]);
  igual(M.normalizar({ fundo: { img: 'javascript:alert(1)' } }).fundo.img, '');
  igual(M.normalizar({ fundo: { img: 'data:image/svg+xml;base64,AAAA' } }).fundo.img, '');
});

grupo('Terreno');
teste('Pincel, retângulo, contorno e balde', () => {
  const m = M.novo('T', '', 6, 5);
  igual(M.trocarLetras(m, M.pincel(m, 0, 0, 3), 'g'), 4, 'pincel de 3 no canto');
  igual(M.trocarLetras(m, M.retangulo(m, 5, 4, 3, 2), 'p'), 9);
  igual(M.terrenoEm(m, 4, 3), 'p');
  igual(M.contorno(m, 0, 0, 3, 3).length, 12);
  igual(M.area(m, 0, 0).length, 4);
  const resto = M.area(m, 2, 0);
  igual(M.trocarLetras(m, resto, 'w'), 30 - 4 - 9);
  igual(M.trocarLetras(m, [0], 'Z'), 0, 'letra inválida');
});
teste('Mudar o tamanho mantém o desenho, a névoa e as fichas dentro', () => {
  const m = M.novo('T', '', 6, 7, 'g');
  m.terreno = 'p' + m.terreno.slice(1);
  const b = new Uint8Array(42); b[0] = 1; b[7] = 1;
  m.nevoa.rev = M.rle(b);
  m.fichas.push(M.normalizar({ cols: 6, lins: 7, fichas: [{ id: 'f', x: 5, y: 6 }] }).fichas[0]);
  M.novoObjeto(m, 'bau', 5, 0);
  certo(M.redimensionar(m, 8, 5), 'não mudou');
  igual([m.cols, m.lins, m.terreno.length, m.terreno[0], m.terreno[7]], [8, 5, 40, 'p', '.']);
  const nb = M.desRle(m.nevoa.rev, 40);
  igual([nb[0], nb[9], nb[7]], [1, 1, 0], 'névoa acompanhou');
  igual([m.fichas[0].x, m.fichas[0].y], [5, 4]);
  igual(m.objetos.length, 1);
  M.redimensionar(m, 5, 5);
  igual(m.objetos.length, 0, 'objeto que saiu da borda some');
});

grupo('Névoa');
teste('Trechos: ida e volta, tudo escondido e tudo revelado', () => {
  const casos = ['0000', '1111', '0110', '1001', '110000000011'];
  casos.forEach(s => igual(Array.from(M.desRle(M.rle(bits(s)), s.length)).join(''), s, s));
  igual(M.rle(bits('0000')), '');
  igual(M.rle(bits('1111')), '0.4');
  igual(Array.from(M.desRle('lixo!', 4)), [0, 0, 0, 0]);
  const grande = new Uint8Array(6400); grande.fill(1, 100, 4000);
  igual(M.rle(grande), '2s.30c');
});

grupo('Fichas no mapa');
teste('Pôr no mapa acha um lugar livre perto, sem cair na parede', () => {
  const m = M.novo('F', '', 6, 6, 'p');
  M.trocarLetras(m, M.retangulo(m, 2, 2, 2, 2), '#');
  const a = M.porFicha(m, { nome: 'Lia', tipo: 'pj', ref: 'j:j1' }, 2, 2);
  certo(!(a.x === 2 && a.y === 2), 'caiu na parede');
  igual(M.distancia(a.x, a.y, 2, 2), 1);
  const b = M.porFicha(m, { nome: 'Ogro', tipo: 'criatura', tam: 'grande' }, 4, 0);
  igual([b.x, b.y, b.cor], [4, 0, 9]);
  certo(M.ocupado(m, 5, 1, 1), 'o Grande ocupa 2×2');
  const d = M.porFicha(m, { nome: 'Lobo', tipo: 'criatura' }, 4, 0);
  certo(!(d.x >= 4 && d.y <= 1), 'caiu em cima do Ogro');
  const c = M.porFicha(m, { nome: 'Rato', tipo: 'criatura', tam: 'miudo' }, 5, 5);
  igual([c.x % 0.5, c.y % 0.5], [0, 0]);
  igual(M.fichaEm(m, 5, 1).id, b.id);
});
teste('Mover ajusta à grade e às bordas', () => {
  const m = M.novo('F', '', 6, 6);
  const f = M.porFicha(m, { nome: 'Ogro', tam: 'grande' }, 0, 0);
  M.moverFicha(m, f.id, 5.4, 2.6);
  igual([f.x, f.y], [4, 3]);
  const r = M.porFicha(m, { nome: 'Rato', tam: 'miudo' }, 0, 3);
  M.moverFicha(m, r.id, 2.3, 9);
  igual([r.x, r.y], [2.5, 5.5]);
  igual(M.moverFicha(m, 'nao-existe', 1, 1), null);
});

grupo('Mesa ao vivo');
teste('Os jogadores não recebem fichas escondidas nem objetos do mestre', () => {
  const m = M.novo('Vivo', '', 10, 8, 'g');
  M.porFicha(m, { nome: 'x', tipo: 'pj', ref: 'j:j1' }, 1, 1);
  M.porFicha(m, { nome: 'Emboscada', tipo: 'criatura', oculto: true }, 5, 5);
  M.novoObjeto(m, 'armadilha', 3, 3);
  M.novoObjeto(m, 'arvore', 7, 1);
  const base = M.paraJogadores(m);
  igual(base.objetos.map(o => o.t), ['arvore']);
  const e = M.estadoVivo(m, mesa());
  igual(e.f.length, 1);
  igual(e.f[0].slice(1, 3), ['Lia', 'p'], 'nome vem da campanha');
  igual(e.f[0][8], 'u:abc123', 'dono = quem entrou na mesa com a ficha');
  igual(e.f[0][7], 2, 'na vez (a Lia está no turno 1 do combate)');
});
teste('Ficha de quem caiu vai marcada', () => {
  const m = M.novo('Vivo', '', 10, 8);
  M.porFicha(m, { nome: 'x', tipo: 'pj', ref: 'j:j2' });
  igual(M.estadoVivo(m, mesa()).f[0][7], 1);
});
teste('Com névoa, monstros escondidos por ela nem vão para os jogadores (os personagens vão)', () => {
  const m = M.novo('Vivo', '', 10, 8, 'g');
  const pj = M.porFicha(m, { nome: 'x', tipo: 'pj', ref: 'j:j1' }, 8, 6);
  const lobo = M.porFicha(m, { nome: 'Lobo', tipo: 'criatura' }, 1, 1);
  const ogro = M.porFicha(m, { nome: 'Ogro', tipo: 'criatura', tam: 'grande' }, 4, 1);
  const nb = new Uint8Array(80);
  nb[1 * 10 + 5] = 1;                         /* só o quadrado (5, 1) revelado: pega um canto do ogro (4..5, 1..2) */
  m.nevoa = { on: true, rev: M.rle(nb) };
  igual([pj.x, lobo.x, ogro.x], [8, 1, 4], 'lugares pedidos');
  const ids = M.estadoVivo(m, mesa()).f.map(a => a[0]);
  certo(ids.includes(pj.id), 'personagem do jogador sumiu');
  certo(ids.includes(ogro.id), 'ogro com um canto à vista sumiu');
  certo(!ids.includes(lobo.id), 'lobo embaixo da névoa foi para os jogadores');
  m.nevoa.on = false;
  igual(M.estadoVivo(m, mesa()).f.length, 3, 'sem névoa vão todas');
});
teste('O que chega de outra pessoa é limpo antes de virar tela', () => {
  const m = M.novo('Vivo', '', 10, 8, 'g');
  M.novoObjeto(m, 'armadilha', 3, 3, { gm: true });
  const b = M.limparBase(JSON.parse(JSON.stringify(Object.assign(M.paraJogadores(m), { objetos: m.objetos }))));
  igual(b.objetos.length, 0, 'objeto do mestre não passa nem se vier');
  igual(M.limparBase({ id: '<b>' }), null);
  const e = M.limparEstado({ f: [['f1', '<img src=x>', 'p', 99, 'gigante', 100, -5, 7, 'u:a b'], ['f1', 'repetida'], 'lixo'], n: { on: true, rev: '0.3' } }, 10, 8);
  igual(e.fichas.length, 1);
  igual([e.fichas[0].nome, e.fichas[0].cor, e.fichas[0].tam, e.fichas[0].x, e.fichas[0].y, e.fichas[0].dono], ['<img src=x>', 11, 'medio', 9, 0, '']);
  igual([e.fichas[0].caido, e.fichas[0].naVez], [true, true]);
  const v = M.montarVista(b, e);
  igual([v.cols, v.fichas.length, v.nevoa.on], [10, 1, true]);
  const nb = M.desRle(v.nevoa.rev, 80);
  igual([M.revelado(v, nb, 2.5, 0), M.revelado(v, nb, 3, 0)], [true, false]);
});
teste('Pedido de movimento só vale para a ficha do próprio jogador, com o mapa liberado', () => {
  const m = M.novo('Vivo', '', 10, 8);
  const f = M.porFicha(m, { nome: 'x', tipo: 'pj', ref: 'j:j1' });
  const g = M.porFicha(m, { nome: 'Goblin', tipo: 'criatura', ref: 'c:c1' });
  const ped = M.limparPedido({ id: f.id, x: 3, y: 4, n: 1 });
  igual(M.pedidoValido(m, mesa(), 'u:abc123', ped).id, f.id);
  igual(M.pedidoValido(m, mesa(), 'u:outra', ped), null, 'ficha de outra pessoa');
  igual(M.pedidoValido(m, mesa(), 'u:abc123', M.limparPedido({ id: g.id, x: 1, y: 1, n: 2 })), null, 'goblin não é do jogador');
  m.livre = false;
  igual(M.pedidoValido(m, mesa(), 'u:abc123', ped), null, 'mapa travado pelo mestre');
  igual(M.limparPedido({ id: 'a', x: 'x', y: 1, n: 1 }), null);
  igual(M.limparPing({ x: 3.333, y: 1, t: 5 }), { x: 3.3, y: 1, t: 5 });
  igual(M.limparPing({ x: -1, y: 1, t: 5 }), null);
});
teste('Resumo muda quando o mapa muda', () => {
  const m = M.novo('R', '', 8, 8);
  const a = M.resumo(JSON.stringify(M.paraJogadores(m)));
  M.trocarLetras(m, [5], 'w');
  certo(a !== M.resumo(JSON.stringify(M.paraJogadores(m))), 'resumo igual');
});

grupo('Exportar e importar');
teste('Volta igual, com id novo e sem ligação com a campanha antiga', () => {
  const m = M.novo('Exp', 'mesaA', 9, 7, 't');
  M.porFicha(m, { nome: 'Lia', tipo: 'pj', ref: 'j:j1' });
  const r = M.importar(M.exportar(m), 'mesaB');
  igual([r.nome, r.cols, r.terreno, r.mesaId, r.fichas[0].nome, r.fichas[0].ref], ['Exp', 9, m.terreno, 'mesaB', 'Lia', '']);
  certo(r.id !== m.id, 'id repetido');
  let erro = '';
  try { M.importar('{"nada":1}'); } catch (e) { erro = e.message; }
  certo(/Não encontrei/.test(erro), erro);
});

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
