/* Forja de Heróis — tabelas centrais das regras de D&D 5.5 (Livro do Jogador 2024).
   Todo o texto é resumo próprio, em português; mecânicas conforme a SRD 5.2 (CC-BY-4.0). */
window.DND = window.DND || {};
(function (D) {
  'use strict';

  D.ATR = [
    { id: 'for', n: 'Força', a: 'FOR', d: 'Potência física: Atletismo, ataques corpo a corpo e carregar peso.' },
    { id: 'des', n: 'Destreza', a: 'DES', d: 'Agilidade e reflexos: Acrobacia, Furtividade, ataques à distância e CA com armadura leve.' },
    { id: 'con', n: 'Constituição', a: 'CON', d: 'Saúde e fôlego: soma Pontos de Vida a cada nível e ajuda a manter a Concentração.' },
    { id: 'int', n: 'Inteligência', a: 'INT', d: 'Raciocínio e memória: Arcanismo, História, Investigação. É o atributo de conjuração do Mago.' },
    { id: 'sab', n: 'Sabedoria', a: 'SAB', d: 'Percepção e intuição: notar perigos, ler pessoas. Conjuração de Clérigo, Druida e Patrulheiro.' },
    { id: 'car', n: 'Carisma', a: 'CAR', d: 'Presença e personalidade: persuadir, enganar, intimidar. Conjuração de Bardo, Feiticeiro, Bruxo e Paladino.' }
  ];
  D.ATR_ID = ['for', 'des', 'con', 'int', 'sab', 'car'];

  D.PERICIAS = [
    { id: 'acro', n: 'Acrobacia', atr: 'des', d: 'Equilíbrio, piruetas e escapar de agarrões com agilidade.' },
    { id: 'ades', n: 'Adestrar Animais', atr: 'sab', d: 'Acalmar, treinar e conduzir animais e montarias.' },
    { id: 'arca', n: 'Arcanismo', atr: 'int', d: 'Conhecimento sobre magia, itens mágicos e planos de existência.' },
    { id: 'atle', n: 'Atletismo', atr: 'for', d: 'Escalar, nadar, saltar e agarrar.' },
    { id: 'atua', n: 'Atuação', atr: 'car', d: 'Música, dança, teatro e entretenimento.' },
    { id: 'enga', n: 'Enganação', atr: 'car', d: 'Mentir de forma convincente e disfarçar intenções.' },
    { id: 'furt', n: 'Furtividade', atr: 'des', d: 'Mover-se sem ser visto nem ouvido e se esconder.' },
    { id: 'hist', n: 'História', atr: 'int', d: 'Eventos, reinos, guerras e personagens do passado.' },
    { id: 'inti', n: 'Intimidação', atr: 'car', d: 'Influenciar pelo medo e por ameaças.' },
    { id: 'intu', n: 'Intuição', atr: 'sab', d: 'Perceber mentiras, intenções e o humor de alguém.' },
    { id: 'inve', n: 'Investigação', atr: 'int', d: 'Procurar pistas, deduzir e analisar detalhes.' },
    { id: 'medi', n: 'Medicina', atr: 'sab', d: 'Estabilizar feridos e diagnosticar doenças.' },
    { id: 'natu', n: 'Natureza', atr: 'int', d: 'Terrenos, plantas, animais e clima.' },
    { id: 'perc', n: 'Percepção', atr: 'sab', d: 'Notar o que está à sua volta com os sentidos.' },
    { id: 'pers', n: 'Persuasão', atr: 'car', d: 'Convencer com tato, diplomacia e boa-fé.' },
    { id: 'pres', n: 'Prestidigitação', atr: 'des', d: 'Truques de mão, bater carteiras e esconder objetos.' },
    { id: 'reli', n: 'Religião', atr: 'int', d: 'Deuses, ritos, símbolos sagrados e cultos.' },
    { id: 'sobr', n: 'Sobrevivência', atr: 'sab', d: 'Rastrear, caçar, orientar-se e prever o tempo.' }
  ];

  /* Compra de pontos: 27 pontos, valores de 8 a 15 antes dos bônus do antecedente. */
  D.CUSTO = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
  D.PONTOS = 27;
  D.ARRAY = [15, 14, 13, 12, 10, 8];

  /* Espaços de magia por nível de conjurador (índice = nível). */
  D.SLOTS = [null, [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1],
    [4, 3, 3, 3, 2], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1],
    [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1],
    [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1]];
  /* Magia de Pacto do Bruxo: [quantidade de espaços, nível dos espaços]. */
  D.PACTO = [null, [1, 1], [2, 1], [2, 2], [2, 2], [2, 3], [2, 3], [2, 4], [2, 4], [2, 5], [2, 5],
    [3, 5], [3, 5], [3, 5], [3, 5], [3, 5], [3, 5], [4, 5], [4, 5], [4, 5], [4, 5]];
  /* Pontos de experiência para chegar a cada nível (índice = nível), da tabela de avanço de personagem de 2024.
     Um personagem de nível 1 tem 0 XP. */
  D.XP = [null, 0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000,
    85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000];

  D.ESCOLAS = {
    abj: { n: 'Abjuração', cor: '#2f6fc0', d: 'Proteção e cura: barreiras, escudos, banimentos, dissipar magia. Nas regras de 2024 as magias de cura (Curar Ferimentos, Palavra Curativa) passaram para cá.' },
    adi: { n: 'Adivinhação', cor: '#7a55c9', d: 'Informação: detectar o oculto, ler pensamentos, enxergar à distância e vislumbrar o futuro.' },
    con: { n: 'Conjuração', cor: '#b7801c', d: 'Trazer e transportar: invocar criaturas e objetos, criar névoas e teias, teletransporte.' },
    enc: { n: 'Encantamento', cor: '#c2407f', d: 'A mente dos outros: enfeitiçar, dar ordens, adormecer, inspirar ou atormentar.' },
    evo: { n: 'Evocação', cor: '#cc4a26', d: 'Energia pura: fogo, frio, raios, trovão e luz radiante. A escola das explosões.' },
    ilu: { n: 'Ilusão', cor: '#6a4fb8', d: 'Enganar os sentidos: imagens, sons falsos, disfarces e invisibilidade.' },
    nec: { n: 'Necromancia', cor: '#3f7f4f', d: 'Vida e morte: drenar energia vital, amaldiçoar, animar mortos ou trazer alguém de volta.' },
    tra: { n: 'Transmutação', cor: '#1f8f89', d: 'Mudar a natureza das coisas: transformar corpos e matéria, acelerar, fazer voar.' }
  };

  D.TIPOS_DANO = ['ácido', 'concussão', 'cortante', 'elétrico', 'energia', 'fogo', 'frio', 'necrótico', 'perfurante', 'psíquico', 'radiante', 'trovejante', 'veneno'];

  D.ARMADURAS = {
    acolchoada: { n: 'Armadura Acolchoada', t: 'leve', ca: 11, des: 99, furt: 1, po: 5 },
    couro: { n: 'Armadura de Couro', t: 'leve', ca: 11, des: 99, po: 10 },
    'couro-batido': { n: 'Couro Batido', t: 'leve', ca: 12, des: 99, po: 45 },
    peles: { n: 'Gibão de Peles', t: 'media', ca: 12, des: 2, po: 10 },
    'camisao-malha': { n: 'Camisão de Malha', t: 'media', ca: 13, des: 2, po: 50 },
    brunea: { n: 'Brunea', t: 'media', ca: 14, des: 2, furt: 1, po: 50 },
    peitoral: { n: 'Peitoral', t: 'media', ca: 14, des: 2, po: 400 },
    'meia-armadura': { n: 'Meia-Armadura', t: 'media', ca: 15, des: 2, furt: 1, po: 750 },
    'cota-aneis': { n: 'Cota de Anéis', t: 'pesada', ca: 14, des: 0, furt: 1, po: 30 },
    'cota-malha': { n: 'Cota de Malha', t: 'pesada', ca: 16, des: 0, for: 13, furt: 1, po: 75 },
    talas: { n: 'Cota de Talas', t: 'pesada', ca: 17, des: 0, for: 15, furt: 1, po: 200 },
    placas: { n: 'Armadura de Placas', t: 'pesada', ca: 18, des: 0, for: 15, furt: 1, po: 1500 },
    escudo: { n: 'Escudo', t: 'escudo', ca: 2, po: 10 }
  };
  D.TREINO_ARMADURA = { leve: 'Leves', media: 'Médias', pesada: 'Pesadas', escudo: 'Escudos' };

  /* Armas: c = categoria, tipo cac/dist, dano, dt = tipo de dano, p = propriedades, alc = alcance, v = dano versátil, m = maestria. */
  const A = (n, c, tipo, dano, dt, p, m, extra) => Object.assign({ n, c, tipo, dano, dt, p, m }, extra || {});
  D.ARMAS = {
    clava: A('Clava', 'simples', 'cac', '1d4', 'concussão', ['leve'], 'lentidao'),
    adaga: A('Adaga', 'simples', 'cac', '1d4', 'perfurante', ['acuidade', 'leve', 'arremesso'], 'golpe-duplo', { alc: '6/18 m' }),
    'clava-grande': A('Clava Grande', 'simples', 'cac', '1d8', 'concussão', ['duas-maos'], 'empurrao'),
    machadinha: A('Machadinha', 'simples', 'cac', '1d6', 'cortante', ['leve', 'arremesso'], 'atormentar', { alc: '6/18 m' }),
    azagaia: A('Azagaia', 'simples', 'cac', '1d6', 'perfurante', ['arremesso'], 'lentidao', { alc: '9/36 m' }),
    'martelo-leve': A('Martelo Leve', 'simples', 'cac', '1d4', 'concussão', ['leve', 'arremesso'], 'golpe-duplo', { alc: '6/18 m' }),
    maca: A('Maça', 'simples', 'cac', '1d6', 'concussão', [], 'desestabilizar'),
    bordao: A('Bordão', 'simples', 'cac', '1d6', 'concussão', ['versatil'], 'derrubar', { v: '1d8' }),
    foice: A('Foice Curta', 'simples', 'cac', '1d4', 'cortante', ['leve'], 'golpe-duplo'),
    lanca: A('Lança', 'simples', 'cac', '1d6', 'perfurante', ['arremesso', 'versatil'], 'desestabilizar', { alc: '6/18 m', v: '1d8' }),
    dardo: A('Dardo', 'simples', 'dist', '1d4', 'perfurante', ['acuidade', 'arremesso'], 'atormentar', { alc: '6/18 m' }),
    'besta-leve': A('Besta Leve', 'simples', 'dist', '1d8', 'perfurante', ['municao', 'recarga', 'duas-maos'], 'lentidao', { alc: '24/96 m' }),
    'arco-curto': A('Arco Curto', 'simples', 'dist', '1d6', 'perfurante', ['municao', 'duas-maos'], 'atormentar', { alc: '24/96 m' }),
    funda: A('Funda', 'simples', 'dist', '1d4', 'concussão', ['municao'], 'lentidao', { alc: '9/36 m' }),
    'machado-batalha': A('Machado de Batalha', 'marcial', 'cac', '1d8', 'cortante', ['versatil'], 'derrubar', { v: '1d10' }),
    mangual: A('Mangual', 'marcial', 'cac', '1d8', 'concussão', [], 'desestabilizar'),
    glaive: A('Glaive', 'marcial', 'cac', '1d10', 'cortante', ['pesada', 'alcance', 'duas-maos'], 'raspao'),
    'machado-grande': A('Machado Grande', 'marcial', 'cac', '1d12', 'cortante', ['pesada', 'duas-maos'], 'trespassar'),
    'espada-grande': A('Espada Grande', 'marcial', 'cac', '2d6', 'cortante', ['pesada', 'duas-maos'], 'raspao'),
    alabarda: A('Alabarda', 'marcial', 'cac', '1d10', 'cortante', ['pesada', 'alcance', 'duas-maos'], 'trespassar'),
    'lanca-montaria': A('Lança de Montaria', 'marcial', 'cac', '1d10', 'perfurante', ['pesada', 'alcance', 'duas-maos'], 'derrubar'),
    'espada-longa': A('Espada Longa', 'marcial', 'cac', '1d8', 'cortante', ['versatil'], 'desestabilizar', { v: '1d10' }),
    malho: A('Malho', 'marcial', 'cac', '2d6', 'concussão', ['pesada', 'duas-maos'], 'derrubar'),
    'maca-estrela': A('Maça Estrela', 'marcial', 'cac', '1d8', 'perfurante', [], 'desestabilizar'),
    pique: A('Pique', 'marcial', 'cac', '1d10', 'perfurante', ['pesada', 'alcance', 'duas-maos'], 'empurrao'),
    rapieira: A('Rapieira', 'marcial', 'cac', '1d8', 'perfurante', ['acuidade'], 'atormentar'),
    cimitarra: A('Cimitarra', 'marcial', 'cac', '1d6', 'cortante', ['acuidade', 'leve'], 'golpe-duplo'),
    'espada-curta': A('Espada Curta', 'marcial', 'cac', '1d6', 'perfurante', ['acuidade', 'leve'], 'atormentar'),
    tridente: A('Tridente', 'marcial', 'cac', '1d8', 'perfurante', ['arremesso', 'versatil'], 'derrubar', { alc: '6/18 m', v: '1d10' }),
    'martelo-guerra': A('Martelo de Guerra', 'marcial', 'cac', '1d8', 'concussão', ['versatil'], 'empurrao', { v: '1d10' }),
    'picareta-guerra': A('Picareta de Guerra', 'marcial', 'cac', '1d8', 'perfurante', ['versatil'], 'desestabilizar', { v: '1d10' }),
    chicote: A('Chicote', 'marcial', 'cac', '1d4', 'cortante', ['acuidade', 'alcance'], 'lentidao'),
    zarabatana: A('Zarabatana', 'marcial', 'dist', '1', 'perfurante', ['municao', 'recarga'], 'atormentar', { alc: '7,5/30 m' }),
    'besta-mao': A('Besta de Mão', 'marcial', 'dist', '1d6', 'perfurante', ['municao', 'leve', 'recarga'], 'atormentar', { alc: '9/36 m' }),
    'besta-pesada': A('Besta Pesada', 'marcial', 'dist', '1d10', 'perfurante', ['municao', 'pesada', 'recarga', 'duas-maos'], 'empurrao', { alc: '30/120 m' }),
    'arco-longo': A('Arco Longo', 'marcial', 'dist', '1d8', 'perfurante', ['municao', 'pesada', 'duas-maos'], 'lentidao', { alc: '45/180 m' }),
    mosquete: A('Mosquete', 'marcial', 'dist', '1d12', 'perfurante', ['municao', 'recarga', 'duas-maos'], 'lentidao', { alc: '12/36 m' }),
    pistola: A('Pistola', 'marcial', 'dist', '1d10', 'perfurante', ['municao', 'recarga'], 'atormentar', { alc: '9/27 m' })
  };

  D.PROPRIEDADES = {
    acuidade: ['Acuidade', 'Use Força ou Destreza no ataque e no dano.'],
    leve: ['Leve', 'Ao atacar com ela na ação de Ataque, você pode fazer um ataque extra com outra arma Leve como ação bônus (sem somar o modificador positivo ao dano).'],
    pesada: ['Pesada', 'Desvantagem no ataque se sua Força (corpo a corpo) ou Destreza (distância) for menor que 13.'],
    'duas-maos': ['Duas Mãos', 'Exige as duas mãos para atacar.'],
    arremesso: ['Arremesso', 'Pode ser arremessada num ataque à distância usando o mesmo atributo do corpo a corpo.'],
    versatil: ['Versátil', 'Pode ser usada com uma ou duas mãos; com duas, o dado de dano aumenta.'],
    alcance: ['Alcance', 'Aumenta seu alcance corpo a corpo em 1,5 m.'],
    municao: ['Munição', 'Precisa de munição; depois da luta você recupera metade.'],
    recarga: ['Recarga', 'Só dispara uma vez por ação, ação bônus ou reação.']
  };

  D.MAESTRIAS = {
    trespassar: { n: 'Trespassar', en: 'Cleave', d: 'Ao acertar corpo a corpo, você pode atacar uma segunda criatura a até 1,5 m da primeira; se acertar, causa o dano da arma sem somar o modificador (salvo se negativo). Uma vez por turno.' },
    raspao: { n: 'Raspão', en: 'Graze', d: 'Se você errar o ataque, o alvo ainda sofre dano igual ao modificador de atributo usado no ataque.' },
    'golpe-duplo': { n: 'Golpe Duplo', en: 'Nick', d: 'O ataque extra da propriedade Leve pode ser feito como parte da ação de Ataque, sem gastar a ação bônus (uma vez por turno).' },
    empurrao: { n: 'Empurrão', en: 'Push', d: 'Ao acertar, você pode empurrar a criatura (Grande ou menor) até 3 m para longe de você.' },
    desestabilizar: { n: 'Desestabilizar', en: 'Sap', d: 'Ao acertar, o alvo tem desvantagem na próxima jogada de ataque dele antes do início do seu próximo turno.' },
    lentidao: { n: 'Lentidão', en: 'Slow', d: 'Ao acertar e causar dano, o deslocamento do alvo cai 3 m até o início do seu próximo turno.' },
    derrubar: { n: 'Derrubar', en: 'Topple', d: 'Ao acertar, o alvo faz TR de Constituição (CD 8 + modificador do ataque + bônus de proficiência) ou fica Caído.' },
    atormentar: { n: 'Atormentar', en: 'Vex', d: 'Ao acertar e causar dano, você tem vantagem no próximo ataque contra essa criatura antes do fim do seu próximo turno.' }
  };

  D.FERRAMENTAS = {
    artesao: { n: 'Ferramentas de Artesão', itens: {
      alquimista: 'Suprimentos de Alquimista', cervejeiro: 'Suprimentos de Cervejeiro', caligrafo: 'Suprimentos de Calígrafo',
      carpinteiro: 'Ferramentas de Carpinteiro', cartografo: 'Ferramentas de Cartógrafo', sapateiro: 'Ferramentas de Sapateiro',
      cozinheiro: 'Utensílios de Cozinheiro', vidreiro: 'Ferramentas de Vidreiro', joalheiro: 'Ferramentas de Joalheiro',
      coureiro: 'Ferramentas de Coureiro', pedreiro: 'Ferramentas de Pedreiro', pintor: 'Suprimentos de Pintor',
      oleiro: 'Ferramentas de Oleiro', ferreiro: 'Ferramentas de Ferreiro', funileiro: 'Ferramentas de Funileiro',
      tecelao: 'Ferramentas de Tecelão', entalhador: 'Ferramentas de Entalhador' } },
    instrumento: { n: 'Instrumentos Musicais', itens: {
      alaude: 'Alaúde', flauta: 'Flauta', 'flauta-pa': 'Flauta de Pã', gaita: 'Gaita de Foles', lira: 'Lira',
      tambor: 'Tambor', trompa: 'Trompa', charamela: 'Charamela', viola: 'Viola', salterio: 'Saltério' } },
    jogo: { n: 'Jogos', itens: { dados: 'Jogo de Dados', 'xadrez-dragao': 'Xadrez de Dragão', cartas: 'Baralho', 'tres-dragoes': 'Três Dragões' } },
    outras: { n: 'Outras Ferramentas', itens: {
      disfarce: 'Kit de Disfarce', falsificacao: 'Kit de Falsificação', herbalismo: 'Kit de Herbalismo',
      navegador: 'Ferramentas de Navegador', envenenador: 'Kit de Envenenador', ladrao: 'Ferramentas de Ladrão' } }
  };
  D.FERR = {};
  Object.keys(D.FERRAMENTAS).forEach(g => Object.entries(D.FERRAMENTAS[g].itens).forEach(([id, n]) => { D.FERR[id] = { n, g }; }));

  D.IDIOMAS = {
    padrao: ['Anão', 'Dracônico', 'Élfico', 'Gigante', 'Gnômico', 'Goblin', 'Halfling', 'Língua de Sinais Comum', 'Orc'],
    raros: ['Abissal', 'Celestial', 'Dialeto Subterrâneo', 'Fala Profunda', 'Infernal', 'Primordial', 'Silvestre']
  };

  D.PACOTES = {
    assaltante: { n: 'Pacote de Assaltante', po: 16, itens: 'Mochila, esferas de metal, sino, 10 velas, pé de cabra, lanterna coberta, 7 frascos de óleo, 5 dias de rações, corda, pederneira e odre' },
    diplomata: { n: 'Pacote de Diplomata', po: 39, itens: 'Baú, roupas finas, tinta, 5 penas, lâmpada, 2 estojos para mapas, 4 frascos de óleo, 5 folhas de papel, 5 de pergaminho, perfume e pederneira' },
    aventureiro: { n: 'Pacote de Aventureiro', po: 12, itens: 'Mochila, estrepes, pé de cabra, 2 frascos de óleo, 10 dias de rações, corda, pederneira, 10 tochas e odre' },
    artista: { n: 'Pacote de Artista', po: 40, itens: 'Mochila, saco de dormir, sino, lanterna furta-fogo, 3 fantasias, espelho, 8 frascos de óleo, 9 dias de rações, pederneira e odre' },
    explorador: { n: 'Pacote de Explorador', po: 10, itens: 'Mochila, saco de dormir, 2 frascos de óleo, 10 dias de rações, corda, pederneira, 10 tochas e odre' },
    sacerdote: { n: 'Pacote de Sacerdote', po: 33, itens: 'Mochila, cobertor, água benta, lâmpada, 7 dias de rações, manto e pederneira' },
    estudioso: { n: 'Pacote de Estudioso', po: 40, itens: 'Mochila, livro, tinta, pena, lâmpada, 10 frascos de óleo, 10 folhas de pergaminho e pederneira' }
  };

  /* Preços em PO (Livro do Jogador 2024). 1 PO = 10 PP (prata) = 100 PC (cobre). */
  D.PRECO_ARMA = {
    clava: 0.1, adaga: 2, 'clava-grande': 0.2, machadinha: 5, azagaia: 0.5, 'martelo-leve': 2, maca: 5, bordao: 0.2, foice: 1, lanca: 1,
    dardo: 0.05, 'besta-leve': 25, 'arco-curto': 25, funda: 0.1,
    'machado-batalha': 10, mangual: 10, glaive: 20, 'machado-grande': 30, 'espada-grande': 50, alabarda: 20, 'lanca-montaria': 10,
    'espada-longa': 15, malho: 10, 'maca-estrela': 15, pique: 5, rapieira: 25, cimitarra: 25, 'espada-curta': 10, tridente: 5,
    'martelo-guerra': 15, 'picareta-guerra': 5, chicote: 2,
    zarabatana: 10, 'besta-mao': 75, 'besta-pesada': 50, 'arco-longo': 50, mosquete: 500, pistola: 250
  };
  /* Itens avulsos da loja: g = grupo, d = descrição curta. */
  D.LOJA = [
    { id: 'flechas', n: 'Flechas (20)', po: 1, g: 'Munição', d: 'Para arcos.' },
    { id: 'virotes', n: 'Virotes (20)', po: 1, g: 'Munição', d: 'Para bestas.' },
    { id: 'balas-funda', n: 'Balas de funda (20)', po: 0.04, g: 'Munição', d: 'Para fundas.' },
    { id: 'balas-fogo', n: 'Balas de arma de fogo (10)', po: 3, g: 'Munição', d: 'Para pistolas e mosquetes.' },
    { id: 'agulhas', n: 'Agulhas (50)', po: 1, g: 'Munição', d: 'Para zarabatanas.' },
    { id: 'aljava', n: 'Aljava', po: 1, g: 'Munição', d: 'Guarda até 20 flechas.' },
    { id: 'estojo-virotes', n: 'Estojo de virotes', po: 1, g: 'Munição', d: 'Guarda até 20 virotes.' },
    { id: 'foco-cristal', n: 'Foco arcano: cristal', po: 10, g: 'Focos de conjuração', d: 'Foco de Feiticeiro, Bruxo ou Mago.' },
    { id: 'foco-orbe', n: 'Foco arcano: orbe', po: 20, g: 'Focos de conjuração', d: 'Foco de Feiticeiro, Bruxo ou Mago.' },
    { id: 'foco-bastao', n: 'Foco arcano: bastão', po: 10, g: 'Focos de conjuração', d: 'Foco de Feiticeiro, Bruxo ou Mago.' },
    { id: 'foco-cajado', n: 'Foco arcano: cajado', po: 5, g: 'Focos de conjuração', d: 'Foco de Feiticeiro, Bruxo ou Mago (também serve como Bordão).' },
    { id: 'foco-varinha', n: 'Foco arcano: varinha', po: 10, g: 'Focos de conjuração', d: 'Foco de Feiticeiro, Bruxo ou Mago.' },
    { id: 'druid-visco', n: 'Foco druídico: ramo de visco', po: 1, g: 'Focos de conjuração', d: 'Foco de Druida ou Patrulheiro.' },
    { id: 'druid-cajado', n: 'Foco druídico: cajado de madeira', po: 5, g: 'Focos de conjuração', d: 'Foco de Druida ou Patrulheiro (também serve como Bordão).' },
    { id: 'druid-varinha', n: 'Foco druídico: varinha de teixo', po: 10, g: 'Focos de conjuração', d: 'Foco de Druida ou Patrulheiro.' },
    { id: 'sagrado-amuleto', n: 'Símbolo sagrado: amuleto', po: 5, g: 'Focos de conjuração', d: 'Foco de Clérigo ou Paladino.' },
    { id: 'sagrado-emblema', n: 'Símbolo sagrado: emblema', po: 5, g: 'Focos de conjuração', d: 'Foco de Clérigo ou Paladino.' },
    { id: 'sagrado-relicario', n: 'Símbolo sagrado: relicário', po: 5, g: 'Focos de conjuração', d: 'Foco de Clérigo ou Paladino.' },
    { id: 'bolsa-componentes', n: 'Bolsa de componentes', po: 25, g: 'Focos de conjuração', d: 'Substitui componentes materiais sem custo indicado.' },
    { id: 'grimorio', n: 'Grimório', po: 50, g: 'Equipamento de aventura', d: 'Livro de magias do Mago.' },
    { id: 'pocao-cura', n: 'Poção de Cura', po: 50, g: 'Equipamento de aventura', d: 'Ação bônus: recupera 2d4 + 2 PV.' },
    { id: 'kit-curandeiro', n: 'Kit de Curandeiro', po: 5, g: 'Equipamento de aventura', d: '10 usos: estabiliza uma criatura a 0 PV sem teste.' },
    { id: 'antitoxina', n: 'Antitoxina', po: 50, g: 'Equipamento de aventura', d: 'Ação bônus: por 1 hora, vantagem em TR para evitar ou encerrar a condição Envenenado.' },
    { id: 'agua-benta', n: 'Água benta (frasco)', po: 25, g: 'Equipamento de aventura', d: 'Arremessada no lugar de um ataque: o alvo faz TR de Destreza ou sofre 2d8 de dano radiante, se for Corruptor ou Morto-vivo.' },
    { id: 'corda', n: 'Corda (15 m)', po: 1, g: 'Equipamento de aventura', d: '' },
    { id: 'tocha', n: 'Tocha', po: 0.01, g: 'Equipamento de aventura', d: 'Ilumina por 1 hora.' },
    { id: 'racao', n: 'Ração (1 dia)', po: 0.5, g: 'Equipamento de aventura', d: '' },
    { id: 'odre', n: 'Odre', po: 0.2, g: 'Equipamento de aventura', d: '' },
    { id: 'pederneira', n: 'Pederneira', po: 0.5, g: 'Equipamento de aventura', d: '' },
    { id: 'saco-dormir', n: 'Saco de dormir', po: 1, g: 'Equipamento de aventura', d: '' },
    { id: 'mochila', n: 'Mochila', po: 2, g: 'Equipamento de aventura', d: '' },
    { id: 'pe-cabra', n: 'Pé de cabra', po: 2, g: 'Equipamento de aventura', d: '' },
    { id: 'lanterna-coberta', n: 'Lanterna coberta', po: 5, g: 'Equipamento de aventura', d: '' },
    { id: 'oleo', n: 'Óleo (frasco)', po: 0.1, g: 'Equipamento de aventura', d: '' },
    { id: 'estrepes', n: 'Estrepes', po: 1, g: 'Equipamento de aventura', d: '' },
    { id: 'esferas', n: 'Esferas de metal', po: 1, g: 'Equipamento de aventura', d: '' },
    { id: 'algemas', n: 'Algemas', po: 2, g: 'Equipamento de aventura', d: '' },
    { id: 'espelho', n: 'Espelho', po: 5, g: 'Equipamento de aventura', d: '' },
    { id: 'gancho', n: 'Gancho de escalada', po: 2, g: 'Equipamento de aventura', d: '' },
    { id: 'kit-escalada', n: 'Kit de escalada', po: 25, g: 'Equipamento de aventura', d: '' }
  ];

  D.CONDICOES ='Agarrado, Amedrontado, Atordoado, Caído, Cego, Enfeitiçado, Envenenado, Exaustão, Impedido, Incapacitado, Inconsciente, Invisível, Paralisado, Petrificado, Surdo';

  D.bp = nivel => Math.ceil(Math.max(1, nivel) / 4) + 1;
  D.mod = v => Math.floor((v - 10) / 2);
  D.sinal = v => (v >= 0 ? '+' : '−') + Math.abs(v);
  D.metros = m => (Number.isInteger(m) ? String(m) : String(m).replace('.', ',')) + ' m';
})(window.DND);
