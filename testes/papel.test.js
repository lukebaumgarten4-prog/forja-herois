/* Testes do guia da ficha de papel (js/papel.js, parte pura D.papel).
   Rodar dentro da pasta forja-herois:   node testes/papel.test.js
   Base: as fichas reais do app (testes/fichas) e personagens montados aqui. Regras conferidas nas regras gratuitas de 2024
   (tabela de avanço, moedas, Inspiração Heroica, descanso longo, alturas das espécies). */
'use strict';
const T = require('./montar-ficha');
const { igual, contem, verdade } = T;
const D = T.carregar(['papel.js']);
const P = T.placar();
const montar = r => D.papel.montar(r.p, r.d);
const da = (lista, rot) => { const c = lista.find(x => x.rot === rot); if (!c) throw new Error('campo "' + rot + '" não existe'); return c; };

const algorP = T.fixture(D, 'algor.json'), algor = D.papel.montar(algorP, D.derivar(algorP));
const barbP = T.fixture(D, 'barbaro.json'), barb = D.papel.montar(barbP, D.derivar(barbP));

console.log('\nTabelas');
P.teste('as 18 perícias da ficha de papel batem com as do app (uma vez cada, mesmo atributo)', () => {
  igual(D.papel.PERICIAS.length, 18);
  igual(D.papel.PERICIAS.map(x => x[0]).sort(), D.PERICIAS.map(x => x.id).sort());
  const AB = { For: 'for', Des: 'des', Con: 'con', Int: 'int', Sab: 'sab', Car: 'car' };
  D.papel.PERICIAS.forEach(([id, n, ab]) => igual(AB[ab], D.PER[id].atr, n));
});
P.teste('tabela de XP de 2024: 0 no nível 1, 64.000 no 10, 355.000 no 20, sempre subindo', () => {
  igual(D.XP.length, 21);
  igual([D.XP[1], D.XP[2], D.XP[5], D.XP[10], D.XP[20]], [0, 300, 6500, 64000, 355000]);
  for (let n = 2; n <= 20; n++) verdade(D.XP[n] > D.XP[n - 1], 'nível ' + n);
});
P.teste('bônus de proficiência do motor bate com a tabela de avanço (+2 a +6)', () => {
  const tabela = [2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6];
  igual(tabela.map((_, i) => D.bp(i + 1)), tabela);
});
P.teste('moedas: ouro do app separado em PO, PP e PC', () => {
  igual(D.papel.moedas(23), { pc: 0, pp: 0, pe: 0, po: 23, pl: 0 });
  igual(D.papel.moedas(15.57), { pc: 7, pp: 5, pe: 0, po: 15, pl: 0 });
  igual(D.papel.moedas(0.3), { pc: 0, pp: 3, pe: 0, po: 0, pl: 0 });
  igual(D.papel.moedas(1234.99), { pc: 9, pp: 9, pe: 0, po: 1234, pl: 0 });
  igual(D.papel.moedas(-5), { pc: 0, pp: 0, pe: 0, po: 0, pl: 0 });
  igual(D.papel.moedas(undefined), { pc: 0, pp: 0, pe: 0, po: 0, pl: 0 });
});
P.teste('altura das espécies em metros, pelo tamanho', () => {
  igual(D.papel.altura('elfo', 'Médio'), 'cerca de 1,5 a 1,8 m');
  igual(D.papel.altura('golias', 'Médio'), 'cerca de 2,1 a 2,4 m');
  igual(D.papel.altura('halfling', 'Pequeno'), 'cerca de 0,6 a 0,9 m');
  igual(D.papel.altura('humano', 'Pequeno'), 'cerca de 0,6 a 1,2 m');
  contem(D.papel.altura('tiefling', 'Médio ou Pequeno'), 'Pequeno: cerca de 0,9 a 1,2 m');
  igual(D.papel.altura('aasimar', 'Médio'), '');   /* sem altura nas regras gratuitas: não inventa */
});

console.log('\nFolha 1 · Algor (Paladino 3, aasimar)');
P.teste('cabeçalho', () => {
  const c = algor.f1.cab;
  igual(da(c, 'NOME DO PERSONAGEM').val, 'Algor');
  igual(da(c, 'CLASSE E NÍVEL').val, 'Paladino 3 (Juramento de Vingança)');
  igual(da(c, 'ANTECEDENTE').val, 'Soldado');
  contem(da(c, 'ANTECEDENTE').dica, 'Atletismo e Intimidação');
  igual(da(c, 'RAÇA').val, 'Aasimar');
  contem(da(c, 'RAÇA').dica, 'espécie');
  igual(da(c, 'TENDÊNCIA').val, '');
  contem(da(c, 'TENDÊNCIA').dica, 'Caótico e Neutro');
  igual(da(c, 'PONTOS DE EXPERIÊNCIA').val, '900');
  contem(da(c, 'PONTOS DE EXPERIÊNCIA').dica, 'o nível 4 chega com 2.700 XP');
});
P.teste('atributos: modificador no espaço grande, valor no oval', () => {
  const f = algor.f1.atributos.find(a => a.id === 'for'), i = algor.f1.atributos.find(a => a.id === 'int');
  igual([f.rot, f.mod, f.val], ['FORÇA', '+3', '17']);
  igual([i.mod, i.val], ['−1', '8']);
});
P.teste('bônus de proficiência, TR e perícias com as bolinhas certas', () => {
  igual(algor.f1.bp.val, '+2');
  igual(algor.f1.tr.linhas.filter(l => l.prof).map(l => l.rot + ' ' + l.v), ['Sabedoria +2', 'Carisma +4']);
  const per = algor.f1.pericias.linhas;
  igual(per.filter(l => l.prof).map(l => l.rot + ' ' + l.v), ['Atletismo +5', 'Intimidação +4', 'Medicina +2', 'Persuasão +4']);
  const blefar = per.find(l => l.rot === 'Blefar');
  igual([blefar.id, blefar.v, blefar.atr], ['enga', '+2', 'Car']);
  contem(blefar.nota, 'Enganação');
  contem(per.find(l => l.rot === 'Lidar com Animais').nota, 'Adestrar Animais');
  contem(per.find(l => l.rot === 'Furtividade').nota, 'desvantagem');   /* cota de malha */
});
P.teste('percepção passiva, CA, iniciativa, deslocamento e PV', () => {
  igual(algor.f1.passiva.val, '10');
  igual(algor.f1.ca.val, '18');
  contem(algor.f1.ca.dica, 'Cota de Malha (16) + Escudo (2)');
  igual(algor.f1.iniciativa.val, '+0');
  igual(algor.f1.desloc.val, '9 m');
  contem(algor.f1.desloc.dica, '6 quadrados');
  igual([algor.f1.pvTotal.val, algor.f1.pvAtual.val, algor.f1.pvTemp.val], ['28', '28', '']);
  igual(algor.f1.dv.val, '3d10');
  contem(algor.f1.dv.dica, 'devolve todos');
  contem(algor.f1.morte.dica, 'dois fracassos');
});
P.teste('ataques: nome, bônus e dano/tipo; magia com CD e ataque', () => {
  const a = algor.f1.ataques.linhas[0];
  igual([a.nome, a.bonus, a.dano], ['Espada Longa', '+5', '1d8 + 3 cortante']);
  contem(a.det, 'maestria Desestabilizar');
  igual(algor.f1.ataques.magia, ['Paladino: ataque mágico +4, CD 12 (Carisma)']);
});
P.teste('equipamento: moedas e itens (o que veste e o conteúdo dos pacotes)', () => {
  igual(algor.f1.equip.moedas, { pc: 0, pp: 0, pe: 0, po: 23, pl: 0 });
  const it = algor.f1.equip.itens;
  verdade(it.includes('Cota de Malha (vestindo)'), JSON.stringify(it));
  verdade(it.includes('Escudo (em uso)'));
  verdade(it.includes('Azagaia ×6'));
  verdade(it.some(t => t.startsWith('Pacote de Sacerdote: Mochila')));
});
P.teste('idiomas e proficiências', () => {
  const t = algor.f1.idiomas.itens.join(' / ');
  contem(t, 'Idiomas: Comum, Orc');
  contem(t, 'Armaduras: Leves, Médias, Pesadas, Escudos');
  contem(t, 'Ferramentas: Baralho');
});
P.teste('características: espécie e classe, com os usos', () => {
  const [esp, cls] = algor.f1.carac.grupos;
  igual(esp.t, 'Espécie: Aasimar');
  verdade(esp.itens.some(i => i.n === 'Resistência Celestial'));
  igual(cls.t, 'Paladino 3 · Juramento de Vingança');
  const cura = cls.itens.find(i => i.n === 'Cura pelas Mãos');
  contem(cura.uso, '15 PV');
  verdade(cls.itens.some(i => i.n === 'Subclasse: Juramento de Vingança'));
});
P.teste('personalidade: quatro caixas em branco, explicadas', () => {
  igual(algor.f1.personalidade.map(c => c.rot), ['TRAÇOS DE PERSONALIDADE', 'IDEAIS', 'LIGAÇÕES', 'DEFEITOS']);
  verdade(algor.f1.personalidade.every(c => c.val === '' && c.dica));
  contem(algor.f1.persDica, '2024');
});

console.log('\nFolha 2');
P.teste('detalhes em branco; talentos, sentidos e resistências em Outras Características', () => {
  igual(algor.f2.cab.map(c => c.rot), ['NOME DO PERSONAGEM', 'IDADE', 'ALTURA', 'PESO', 'OLHOS', 'PELE', 'CABELOS']);
  igual(algor.f2.cab[0].val, 'Algor');
  igual(algor.f2.cab[2].dica, 'À sua escolha.');   /* aasimar: sem altura inventada */
  const g = algor.f2.outras.grupos;
  igual(g[0].itens.map(i => i.n), ['Agressor Selvagem', 'Combate com Armas Grandes']);
  const sent = g.find(x => x.t.startsWith('Tamanho')).itens.map(i => i.n);
  igual(sent, ['Tamanho: Médio', 'Visão no escuro: 18 m', 'Resistência a dano: necrótico, radiante']);
  contem(algor.f2.historia.dica, 'Soldado');
});
P.teste('altura sugerida pela espécie (elfo)', () => {
  const g = montar(T.criar(D, 'clerigo', 1, { especie: 'elfo', base: { sab: 16 } }));
  contem(g.f2.cab[2].dica, 'cerca de 1,5 a 1,8 m');
});

console.log('\nFolha 3 · magias');
P.teste('Algor: números de conjuração e magias por nível', () => {
  const f = algor.f3;
  igual(f.cab.map(c => c.rot + '=' + c.val), ['CLASSE DE CONJURADOR=Paladino', 'HABILIDADE CHAVE=Carisma', 'CD DO TR=12', 'BÔNUS DE ATAQUE=+4']);
  contem(f.cab[2].dica, '8 + Carisma (+2) + bônus de proficiência (+2) = 12');
  igual(f.niveis.map(n => n.nv), [0, 1]);
  igual(f.niveis[0].magias.map(m => m.n + ':' + m.notas.join(',')), ['Luz:Aasimar']);
  igual(f.niveis[1].total, 3);
  igual(f.niveis[1].magias.length, 7);
  verdade(f.niveis[1].magias.every(m => m.prep), 'todas preparadas');
  igual(f.niveis[1].magias.filter(m => m.notas.includes('sempre preparada')).map(m => m.n), ['Destruição Divina', 'Marca do Caçador', 'Perdição']);
  igual(f.vazios, [2, 3, 4, 5, 6, 7, 8, 9]);
});
P.teste('quem não tem magia não tem folha 3', () => { igual(barb.f3, null); });
P.teste('Mago: grimório inteiro, só as preparadas com bolinha pintada', () => {
  const g = montar(T.criar(D, 'mago', 3, { base: { int: 16 }, magias: { mago: {
    truques: ['raio-de-fogo', 'mao-magica', 'luz'],
    grim: ['missil-magico', 'escudo-arcano', 'sono', 'detectar-magia', 'queda-suave', 'invisibilidade', 'teia'],
    prep: ['missil-magico', 'escudo-arcano', 'invisibilidade'] } } }));
  const n1 = g.f3.niveis.find(n => n.nv === 1), n2 = g.f3.niveis.find(n => n.nv === 2);
  igual(n1.total, 4);
  igual(n1.magias.filter(m => m.prep).map(m => m.n).sort(), ['Escudo Arcano', 'Míssil Mágico']);
  igual(n2.magias.map(m => (m.prep ? '●' : '○') + m.n), ['●Invisibilidade', '○Teia']);
  verdade(g.f3.dicas.some(t => t.includes('Mago: escreva todas as magias do grimório')));
});
P.teste('Bruxo: espaços de Magia de Pacto no nível certo', () => {
  const g = montar(T.criar(D, 'bruxo', 5, { base: { car: 16 }, magias: { bruxo: { truques: ['rajada-mistica'], prep: ['armadura-gelida'] } } }));
  const n3 = g.f3.niveis.find(n => n.nv === 3);
  igual([n3.total, n3.pacto], [0, 2]);
  verdade(g.f3.dicas.some(t => t.includes('os seus 2 espaços são todos de nível 3')));
});
P.teste('multiclasse: duas classes conjuradoras, cada magia com a sua classe', () => {
  const g = montar(T.criar(D, 'paladino', 3, { niveis: ['paladino', 'paladino', 'bruxo'], base: { for: 15, car: 15 },
    magias: { paladino: { prep: ['bencao'] }, bruxo: { truques: ['rajada-mistica'], prep: ['armadura-gelida'] } } }));
  igual(g.f3.cab[0].val, 'Paladino / Bruxo');
  igual(g.f3.cab[2].val, '12');   /* mesmo atributo: um número só */
  const n1 = g.f3.niveis.find(n => n.nv === 1);
  igual([n1.total, n1.pacto], [2, 1]);
  igual(n1.magias.find(m => m.n === 'Bênção').notas, ['Paladino']);
  igual(n1.magias.find(m => m.n === 'Armadura Gélida').notas, ['Bruxo']);
  verdade(g.f3.dicas.some(t => t.includes('o seu espaço é de nível 1')));
});
P.teste('sem classe conjuradora mas com talento de magia: folha 3 com os números do talento', () => {
  const g = montar(T.criar(D, 'guerreiro', 1, { especie: 'humano', ant: 'acolito' }));
  igual(g.f3.cab[0].val, '');
  contem(g.f3.cab[0].dica, 'Iniciado em Magia (Clérigo)');
  igual(g.f3.cab[1].val, 'Inteligência');
  verdade(g.f3.niveis.some(n => n.nv === 1 && n.magias.some(m => m.prep)), 'a magia de nível 1 do talento fica preparada');
});

console.log('\nCasos de nível e espécie');
P.teste('XP: nível 1 começa em 0; nível 20 é o máximo', () => {
  const g1 = montar(T.criar(D, 'guerreiro', 1)), g20 = montar(T.criar(D, 'guerreiro', 20));
  igual(da(g1.f1.cab, 'PONTOS DE EXPERIÊNCIA').val, '0');
  contem(da(g1.f1.cab, 'PONTOS DE EXPERIÊNCIA').dica, 'começa com 0 XP');
  igual(da(g20.f1.cab, 'PONTOS DE EXPERIÊNCIA').val, '355.000');
  contem(da(g20.f1.cab, 'PONTOS DE EXPERIÊNCIA').dica, 'máximo');
  igual(g20.f1.bp.val, '+6');
});
P.teste('humano: Inspiração Heroica a cada descanso longo (Engenhoso)', () => {
  const g = montar(T.criar(D, 'guerreiro', 1, { especie: 'humano' }));
  contem(g.f1.inspiracao.dica, 'Engenhoso');
  verdade(!algor.f1.inspiracao.dica.includes('Engenhoso'), 'aasimar não ganha');
});
P.teste('bárbaro: Defesa sem Armadura, Fúria com usos e vantagens de TR na folha 2', () => {
  contem(barb.f1.ca.dica, 'Defesa sem Armadura');
  const furia = barb.f1.carac.grupos[1].itens.find(i => i.n === 'Fúria');
  contem(furia.uso, '3 usos');
  verdade(barb.f2.outras.grupos.some(g => g.t.startsWith('Testes de resistência')));
  igual(barb.f1.tr.linhas.filter(l => l.prof).map(l => l.rot), ['Força', 'Constituição']);
});

P.fim();
