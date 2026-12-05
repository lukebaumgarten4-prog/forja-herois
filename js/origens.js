/* Forja de Heróis — espécies, antecedentes, talentos e opções de classe (D&D 5.5 / 2024).
   Resumos escritos do zero; mecânicas conforme o Livro do Jogador 2024 e a SRD 5.2. */
(function (D) {
  'use strict';
  const CONJ = [{ id: 'int', n: 'Inteligência' }, { id: 'sab', n: 'Sabedoria' }, { id: 'car', n: 'Carisma' }];
  D.OPC_CONJ = CONJ;
  const TAM = [{ id: 'medio', n: 'Médio' }, { id: 'pequeno', n: 'Pequeno' }];

  /* ---------------- ESPÉCIES ---------------- */
  D.ESPECIES = [
    { id: 'aasimar', n: 'Aasimar', en: 'Aasimar', tam: 'Médio ou Pequeno', desloc: 9, visao: 18, res: ['necrótico', 'radiante'],
      d: 'Mortais tocados pelos Planos Superiores. Carregam uma centelha celestial que cura e, mais tarde, se revela em asas, luz ou sombra.',
      tracos: [
        { n: 'Resistência Celestial', d: 'Resistência a dano necrótico e radiante.' },
        { n: 'Visão no Escuro', d: 'Enxerga na penumbra a 18 m como se fosse luz plena, e no escuro como penumbra.' },
        { n: 'Mãos Curativas', d: 'Ação de Magia: toque uma criatura e role d4s iguais ao seu bônus de proficiência; ela recupera esse total em PV. Uma vez por descanso longo.' },
        { n: 'Portador da Luz', d: 'Você conhece o truque Luz (atributo: Carisma).' },
        { n: 'Revelação Celestial (nível 3)', d: 'Ação bônus, 1 minuto, uma vez por descanso longo: escolha Asas Celestiais (voo igual ao deslocamento), Radiância Interior (brilha e queima com dano radiante = BP quem estiver a 3 m no fim do seu turno) ou Mortalha Necrótica (criaturas a 3 m fazem TR de Carisma ou ficam Amedrontadas). Enquanto durar, uma vez por turno você causa dano extra = BP (necrótico ou radiante).' }
      ],
      esc: [{ k: 'tamanho', tipo: 'opcao', rot: 'Tamanho', opcoes: TAM }],
      magias: { 1: ['luz'] }, atrMagia: 'car' },
    { id: 'draconato', n: 'Draconato', en: 'Dragonborn', tam: 'Médio', desloc: 9, visao: 18,
      d: 'Descendentes de dragões, com escamas e sopro elemental. A cor da sua ancestralidade define o tipo de dano do sopro e da resistência.',
      tracos: [
        { n: 'Ancestralidade Dracônica', d: 'Escolha o dragão ancestral: ele define o tipo de dano do seu sopro e da sua resistência.' },
        { n: 'Arma de Sopro', d: 'Ao usar a ação de Ataque, troque um ataque por um sopro em cone de 4,5 m ou linha de 9 m: TR de Destreza (CD 8 + Con + BP), 1d10 de dano (2d10 no nível 5, 3d10 no 11, 4d10 no 17), metade no sucesso. Usos iguais ao BP por descanso longo.' },
        { n: 'Resistência a Dano', d: 'Resistência ao tipo de dano da sua ancestralidade.' },
        { n: 'Visão no Escuro', d: 'Enxerga no escuro a 18 m.' },
        { n: 'Voo Dracônico (nível 5)', d: 'Ação bônus: asas espectrais por 10 minutos, com voo igual ao deslocamento. Uma vez por descanso longo.' }
      ],
      esc: [{ k: 'ancestral', tipo: 'opcao', rot: 'Dragão ancestral', opcoes: [
        { id: 'negro', n: 'Negro (ácido)', dano: 'ácido' }, { id: 'azul', n: 'Azul (elétrico)', dano: 'elétrico' },
        { id: 'latao', n: 'Latão (fogo)', dano: 'fogo' }, { id: 'bronze', n: 'Bronze (elétrico)', dano: 'elétrico' },
        { id: 'cobre', n: 'Cobre (ácido)', dano: 'ácido' }, { id: 'ouro', n: 'Ouro (fogo)', dano: 'fogo' },
        { id: 'verde', n: 'Verde (veneno)', dano: 'veneno' }, { id: 'vermelho', n: 'Vermelho (fogo)', dano: 'fogo' },
        { id: 'prata', n: 'Prata (frio)', dano: 'frio' }, { id: 'branco', n: 'Branco (frio)', dano: 'frio' }] }] },
    { id: 'anao', n: 'Anão', en: 'Dwarf', tam: 'Médio', desloc: 9, visao: 36, res: ['veneno'], pvNivel: 1,
      d: 'Povo das montanhas e das forjas, resistente como a pedra. Ganham PV extras a cada nível e enxergam longe no escuro.',
      tracos: [
        { n: 'Visão no Escuro', d: 'Enxerga no escuro a 36 m.' },
        { n: 'Resiliência Anã', d: 'Resistência a dano de veneno e vantagem nos TRs para evitar ou encerrar a condição Envenenado.' },
        { n: 'Robustez Anã', d: 'Seu máximo de PV aumenta em 1, e mais 1 a cada nível que você ganhar.' },
        { n: 'Sentir Pedras', d: 'Ação bônus: sentido sísmico de 18 m por 10 minutos, enquanto estiver sobre pedra ou tocando-a. Usos iguais ao BP por descanso longo.' }
      ] },
    { id: 'elfo', n: 'Elfo', en: 'Elf', tam: 'Médio', desloc: 9, visao: 18,
      d: 'Seres longevos de origem feérica. Não dormem: meditam em transe. A linhagem (drow, alto elfo ou silvestre) traz magias que crescem com o nível.',
      tracos: [
        { n: 'Visão no Escuro', d: 'Enxerga no escuro a 18 m (Drow: 36 m).' },
        { n: 'Linhagem Élfica', d: 'Drow: truque Luzes Dançantes, Fogo das Fadas no nível 3, Escuridão no 5. Alto Elfo: truque Prestidigitação (trocável por outro truque de mago após descanso longo), Detectar Magia no 3, Passo Nebuloso no 5. Silvestre: deslocamento 10,5 m, truque Arte Druídica, Passos Longos no 3, Passos sem Pegadas no 5. As magias de nível 1+ podem ser lançadas uma vez por descanso longo sem gastar espaço.' },
        { n: 'Ancestralidade Feérica', d: 'Vantagem nos TRs para evitar ou encerrar Enfeitiçado.' },
        { n: 'Sentidos Aguçados', d: 'Proficiência em Intuição, Percepção ou Sobrevivência.' },
        { n: 'Transe', d: 'Você não precisa dormir e magia não o põe para dormir. Um descanso longo leva 4 horas de meditação.' }
      ],
      esc: [
        { k: 'linhagem', tipo: 'opcao', rot: 'Linhagem élfica', opcoes: [
          { id: 'drow', n: 'Drow', d: 'Visão no escuro de 36 m; Luzes Dançantes, depois Fogo das Fadas e Escuridão.' },
          { id: 'alto', n: 'Alto Elfo', d: 'Prestidigitação, depois Detectar Magia e Passo Nebuloso.' },
          { id: 'silvestre', n: 'Elfo Silvestre', d: 'Deslocamento 10,5 m; Arte Druídica, depois Passos Longos e Passos sem Pegadas.' }] },
        { k: 'pericia', tipo: 'pericia', rot: 'Sentidos Aguçados', qtd: 1, de: ['intu', 'perc', 'sobr'] },
        { k: 'atrConj', tipo: 'opcao', rot: 'Atributo das magias da linhagem', opcoes: CONJ }
      ],
      magiasOp: { k: 'linhagem', mapa: {
        drow: { 1: ['luzes-dancantes'], 3: ['fogo-das-fadas'], 5: ['escuridao'] },
        alto: { 1: ['prestidigitacao'], 3: ['detectar-magia'], 5: ['passo-nebuloso'] },
        silvestre: { 1: ['arte-druidica'], 3: ['passos-longos'], 5: ['passos-sem-pegadas'] } } } },
    { id: 'gnomo', n: 'Gnomo', en: 'Gnome', tam: 'Pequeno', desloc: 9, visao: 18,
      d: 'Pequenos, curiosos e espertos, com mentes difíceis de enganar. Gnomos da floresta falam com animais; gnomos das rochas constroem engenhocas.',
      tracos: [
        { n: 'Visão no Escuro', d: 'Enxerga no escuro a 18 m.' },
        { n: 'Esperteza Gnômica', d: 'Vantagem em TRs de Inteligência, Sabedoria e Carisma.' },
        { n: 'Linhagem Gnômica', d: 'Floresta: truque Ilusão Menor e Falar com Animais sempre preparada, lançável BP vezes por descanso longo sem espaço. Rochas: truques Consertar e Prestidigitação; em 10 minutos cria uma engenhoca Miúda (até três ao mesmo tempo, duram 8 horas).' }
      ],
      esc: [
        { k: 'linhagem', tipo: 'opcao', rot: 'Linhagem gnômica', opcoes: [
          { id: 'floresta', n: 'Gnomo da Floresta', d: 'Ilusão Menor e Falar com Animais.' },
          { id: 'rochas', n: 'Gnomo das Rochas', d: 'Consertar, Prestidigitação e engenhocas.' }] },
        { k: 'atrConj', tipo: 'opcao', rot: 'Atributo das magias da linhagem', opcoes: CONJ }
      ],
      magiasOp: { k: 'linhagem', mapa: { floresta: { 1: ['ilusao-menor', 'falar-com-animais'] }, rochas: { 1: ['consertar', 'prestidigitacao'] } } } },
    { id: 'golias', n: 'Golias', en: 'Goliath', tam: 'Médio', desloc: 10.5,
      d: 'Altos e fortes, descendentes distantes de gigantes. Herdaram um dom de um tipo de gigante e, no nível 5, podem crescer até o tamanho Grande.',
      tracos: [
        { n: 'Ancestralidade Gigante', d: 'Escolha um dom (usos iguais ao BP por descanso longo): Salto das Nuvens (teletransporte de 9 m com ação bônus), Queimadura do Fogo (+1d10 de fogo ao acertar), Calafrio do Gelo (+1d6 de frio e −3 m de deslocamento do alvo), Tombo da Colina (derruba alvo Grande ou menor), Resistência da Pedra (reação: reduz o dano em 1d12 + Con) ou Trovão da Tempestade (reação: 1d8 trovejante em quem te feriu a até 18 m).' },
        { n: 'Forma Grande (nível 5)', d: 'Ação bônus: fica Grande por 10 minutos, com vantagem em testes de Força e +3 m de deslocamento. Uma vez por descanso longo.' },
        { n: 'Constituição Poderosa', d: 'Vantagem para escapar de Agarrado; conta como um tamanho maior para carregar peso.' }
      ],
      esc: [{ k: 'gigante', tipo: 'opcao', rot: 'Dom gigante', opcoes: [
        { id: 'nuvens', n: 'Salto das Nuvens', d: 'Ação bônus: teletransporte de até 9 m.' },
        { id: 'fogo', n: 'Queimadura do Fogo', d: '+1d10 de fogo ao acertar um ataque.' },
        { id: 'gelo', n: 'Calafrio do Gelo', d: '+1d6 de frio e o alvo perde 3 m de deslocamento.' },
        { id: 'colina', n: 'Tombo da Colina', d: 'Ao acertar, derruba um alvo Grande ou menor.' },
        { id: 'pedra', n: 'Resistência da Pedra', d: 'Reação: reduz o dano sofrido em 1d12 + Con.' },
        { id: 'tempestade', n: 'Trovão da Tempestade', d: 'Reação: 1d8 trovejante em quem te causou dano a até 18 m.' }] }] },
    { id: 'halfling', n: 'Halfling', en: 'Halfling', tam: 'Pequeno', desloc: 9,
      d: 'Pequenos, corajosos e sortudos. A sorte deles é lendária: um 1 natural vira nova chance.',
      tracos: [
        { n: 'Bravura', d: 'Vantagem nos TRs para evitar ou encerrar Amedrontado.' },
        { n: 'Agilidade Halfling', d: 'Pode atravessar o espaço de criaturas maiores que você (sem parar nele).' },
        { n: 'Sorte', d: 'Ao tirar 1 no d20 de um teste d20, role de novo e use o novo resultado.' },
        { n: 'Furtividade Natural', d: 'Pode tentar se Esconder mesmo encoberto apenas por uma criatura maior que você.' }
      ] },
    { id: 'humano', n: 'Humano', en: 'Human', tam: 'Médio ou Pequeno', desloc: 9,
      d: 'A espécie mais comum e versátil. Ganham uma perícia extra, um talento de origem a mais e Inspiração Heroica todo dia.',
      tracos: [
        { n: 'Engenhoso', d: 'Você ganha Inspiração Heroica sempre que termina um descanso longo.' },
        { n: 'Habilidoso', d: 'Proficiência em uma perícia à sua escolha.' },
        { n: 'Versátil', d: 'Você ganha um talento de origem à sua escolha (Habilidoso é o recomendado).' }
      ],
      esc: [
        { k: 'tamanho', tipo: 'opcao', rot: 'Tamanho', opcoes: TAM },
        { k: 'pericia', tipo: 'pericia', rot: 'Habilidoso: perícia extra', qtd: 1 },
        { k: 'talento', tipo: 'talentoOrigem', rot: 'Versátil: talento de origem' }
      ] },
    { id: 'orc', n: 'Orc', en: 'Orc', tam: 'Médio', desloc: 9, visao: 36,
      d: 'Fortes e incansáveis, movidos por uma energia que os mantém de pé mesmo quando deveriam cair.',
      tracos: [
        { n: 'Explosão de Adrenalina', d: 'Ação bônus: faça a ação Disparada e ganhe PV temporários iguais ao BP. Usos iguais ao BP por descanso curto ou longo.' },
        { n: 'Visão no Escuro', d: 'Enxerga no escuro a 36 m.' },
        { n: 'Resistência Implacável', d: 'Ao cair a 0 PV sem morrer na hora, fique com 1 PV. Uma vez por descanso longo.' }
      ] },
    { id: 'tiefling', n: 'Tiefling', en: 'Tiefling', tam: 'Médio ou Pequeno', desloc: 9, visao: 18,
      d: 'Marcados por um legado dos Planos Inferiores, com chifres, caudas e magia infernal que desperta com o tempo.',
      tracos: [
        { n: 'Visão no Escuro', d: 'Enxerga no escuro a 18 m.' },
        { n: 'Legado Corruptor', d: 'Abissal: resistência a veneno, truque Spray Venenoso, Raio Nauseante no nível 3 e Imobilizar Pessoa no 5. Ctônico: resistência a necrótico, Toque Arrepiante, Vitalidade Falsa no 3 e Raio do Enfraquecimento no 5. Infernal: resistência a fogo, Raio de Fogo, Repreensão Infernal no 3 e Escuridão no 5. As magias de nível 1+ podem ser lançadas uma vez por descanso longo sem espaço.' },
        { n: 'Presença de Outro Mundo', d: 'Você conhece o truque Taumaturgia (mesmo atributo do legado).' }
      ],
      esc: [
        { k: 'tamanho', tipo: 'opcao', rot: 'Tamanho', opcoes: TAM },
        { k: 'legado', tipo: 'opcao', rot: 'Legado corruptor', opcoes: [
          { id: 'abissal', n: 'Abissal', d: 'Resistência a veneno; Spray Venenoso, Raio Nauseante, Imobilizar Pessoa.', res: 'veneno' },
          { id: 'ctonico', n: 'Ctônico', d: 'Resistência a necrótico; Toque Arrepiante, Vitalidade Falsa, Raio do Enfraquecimento.', res: 'necrótico' },
          { id: 'infernal', n: 'Infernal', d: 'Resistência a fogo; Raio de Fogo, Repreensão Infernal, Escuridão.', res: 'fogo' }] },
        { k: 'atrConj', tipo: 'opcao', rot: 'Atributo das magias do legado', opcoes: CONJ }
      ],
      magias: { 1: ['taumaturgia'] },
      magiasOp: { k: 'legado', mapa: {
        abissal: { 1: ['spray-venenoso'], 3: ['raio-nauseante'], 5: ['imobilizar-pessoa'] },
        ctonico: { 1: ['toque-arrepiante'], 3: ['vitalidade-falsa'], 5: ['raio-do-enfraquecimento'] },
        infernal: { 1: ['raio-de-fogo'], 3: ['repreensao-infernal'], 5: ['escuridao'] } } } }
  ];

  /* ---------------- ANTECEDENTES ---------------- */
  D.ANTECEDENTES = [
    { id: 'acolito', n: 'Acólito', en: 'Acolyte', atr: ['int', 'sab', 'car'], talento: 'iniciado-clerigo', pericias: ['intu', 'reli'], ferr: 'caligrafo',
      d: 'Você serviu num templo, conduzindo ritos e copiando textos sagrados. Aprendeu um pouco da magia divina.',
      equip: ['f:caligrafo', 'Livro de orações', 'Símbolo Sagrado', 'Pergaminho (10 folhas)', 'Manto'], po: 8 },
    { id: 'artesao', n: 'Artesão', en: 'Artisan', atr: ['for', 'des', 'int'], talento: 'artifice', pericias: ['inve', 'pers'], ferr: '?artesao',
      d: 'Você aprendeu um ofício numa oficina, varrendo o chão até dominar a ferramenta e negociar com clientes exigentes.',
      equip: ['f:?', 'Bolsa (2)', 'Roupas de Viajante'], po: 32 },
    { id: 'charlatao', n: 'Charlatão', en: 'Charlatan', atr: ['des', 'con', 'car'], talento: 'habilidoso', pericias: ['enga', 'pres'], ferr: 'falsificacao',
      d: 'Você vendeu curas falsas e documentos forjados nas tavernas, sempre um passo à frente de quem enganou.',
      equip: ['f:falsificacao', 'Fantasia', 'Roupas Finas'], po: 15 },
    { id: 'criminoso', n: 'Criminoso', en: 'Criminal', atr: ['des', 'con', 'int'], talento: 'alerta', pericias: ['pres', 'furt'], ferr: 'ladrao',
      d: 'Você sobreviveu nos becos batendo carteiras e arrombando portas, sempre de olho em quem se aproxima.',
      equip: ['a:adaga*2', 'f:ladrao', 'Pé de Cabra', 'Bolsa (2)', 'Roupas de Viajante'], po: 16 },
    { id: 'artista', n: 'Artista', en: 'Entertainer', atr: ['for', 'des', 'car'], talento: 'musico', pericias: ['acro', 'atua'], ferr: '?instrumento',
      d: 'Você viajou com trupes e feiras, vivendo de aplausos, acrobacias e canções.',
      equip: ['f:?', 'Fantasia (2)', 'Espelho', 'Perfume', 'Roupas de Viajante'], po: 11 },
    { id: 'fazendeiro', n: 'Fazendeiro', en: 'Farmer', atr: ['for', 'con', 'sab'], talento: 'robusto', pericias: ['ades', 'natu'], ferr: 'carpinteiro',
      d: 'Você cresceu na lida do campo, cuidando de animais e plantações. O trabalho pesado te deixou duro na queda.',
      equip: ['a:foice', 'f:carpinteiro', 'Kit de Curandeiro', 'Panela de Ferro', 'Pá', 'Roupas de Viajante'], po: 30 },
    { id: 'guarda', n: 'Guarda', en: 'Guard', atr: ['for', 'int', 'sab'], talento: 'alerta', pericias: ['atle', 'perc'], ferr: '?jogo',
      d: 'Você vigiou muralhas e portões, atento a qualquer sinal de problema, e matou o tédio com jogos de azar.',
      equip: ['a:lanca', 'a:besta-leve', 'Virotes (20)', 'f:?', 'Lanterna Coberta', 'Algemas', 'Aljava', 'Roupas de Viajante'], po: 12 },
    { id: 'guia', n: 'Guia', en: 'Guide', atr: ['des', 'con', 'sab'], talento: 'iniciado-druida', pericias: ['furt', 'sobr'], ferr: 'cartografo',
      d: 'Você conduziu viajantes por matas e montanhas e aprendeu com druidas um pouco da magia da natureza.',
      equip: ['a:arco-curto', 'Flechas (20)', 'f:cartografo', 'Saco de Dormir', 'Aljava', 'Barraca', 'Roupas de Viajante'], po: 3 },
    { id: 'eremita', n: 'Eremita', en: 'Hermit', atr: ['con', 'sab', 'car'], talento: 'curandeiro', pericias: ['medi', 'reli'], ferr: 'herbalismo',
      d: 'Você viveu isolado, meditando e cuidando de quem passava, com ervas e muita paciência.',
      equip: ['a:bordao', 'f:herbalismo', 'Saco de Dormir', 'Livro de filosofia', 'Lâmpada', 'Óleo (3 frascos)', 'Roupas de Viajante'], po: 16 },
    { id: 'mercador', n: 'Mercador', en: 'Merchant', atr: ['con', 'int', 'car'], talento: 'sortudo', pericias: ['ades', 'pers'], ferr: 'navegador',
      d: 'Você conduziu caravanas e negócios entre cidades, contando com lábia e boa sorte.',
      equip: ['f:navegador', 'Bolsa (2)', 'Roupas de Viajante'], po: 22 },
    { id: 'nobre', n: 'Nobre', en: 'Noble', atr: ['for', 'int', 'car'], talento: 'habilidoso', pericias: ['hist', 'pers'], ferr: '?jogo',
      d: 'Você cresceu num castelo, entre tutores, etiqueta e intrigas da corte.',
      equip: ['f:?', 'Roupas Finas', 'Perfume'], po: 29 },
    { id: 'sabio', n: 'Sábio', en: 'Sage', atr: ['con', 'int', 'sab'], talento: 'iniciado-mago', pericias: ['arca', 'hist'], ferr: 'caligrafo',
      d: 'Você passou anos em bibliotecas e academias, e aprendeu os rudimentos da magia arcana.',
      equip: ['a:bordao', 'f:caligrafo', 'Livro de história', 'Pergaminho (8 folhas)', 'Manto'], po: 8 },
    { id: 'marinheiro', n: 'Marinheiro', en: 'Sailor', atr: ['for', 'des', 'sab'], talento: 'brigao', pericias: ['acro', 'perc'], ferr: 'navegador',
      d: 'Você enfrentou tempestades no mar e brigas nos portos, onde punhos resolvem mais que palavras.',
      equip: ['a:adaga', 'f:navegador', 'Corda', 'Roupas de Viajante'], po: 20 },
    { id: 'escriba', n: 'Escriba', en: 'Scribe', atr: ['des', 'int', 'sab'], talento: 'habilidoso', pericias: ['inve', 'perc'], ferr: 'caligrafo',
      d: 'Você copiou livros e redigiu documentos, com olho treinado para detalhes e erros.',
      equip: ['f:caligrafo', 'Roupas Finas', 'Lâmpada', 'Óleo (3 frascos)', 'Pergaminho (12 folhas)'], po: 23 },
    { id: 'soldado', n: 'Soldado', en: 'Soldier', atr: ['for', 'des', 'con'], talento: 'agressor-selvagem', pericias: ['atle', 'inti'], ferr: '?jogo',
      d: 'Você treinou para a guerra e marchou em batalhas. Sabe bater forte e manter a linha.',
      equip: ['a:lanca', 'a:arco-curto', 'Flechas (20)', 'f:?', 'Kit de Curandeiro', 'Aljava', 'Roupas de Viajante'], po: 14 },
    { id: 'andarilho', n: 'Andarilho', en: 'Wayfarer', atr: ['des', 'sab', 'car'], talento: 'sortudo', pericias: ['intu', 'furt'], ferr: 'ladrao',
      d: 'Você cresceu nas ruas, entre mendigos e pequenos golpes, e aprendeu a confiar na sorte.',
      equip: ['a:adaga*2', 'f:ladrao', 'Jogo (à escolha)', 'Saco de Dormir', 'Bolsa (2)', 'Roupas de Viajante'], po: 16 }
  ];

  /* ---------------- TALENTOS ---------------- */
  const ALL = ['for', 'des', 'con', 'int', 'sab', 'car'];
  const FD = ['for', 'des'], MENTE = ['int', 'sab', 'car'];
  const T = (id, n, en, cat, d, x) => Object.assign({ id, n, en, cat, d }, x || {});
  const inic = (lista, nome) => T('iniciado-' + lista, 'Iniciado em Magia (' + nome + ')', 'Magic Initiate', 'origem',
    'Dois truques e uma magia de nível 1 da lista de ' + nome + '. A magia de nível 1 fica sempre preparada e pode ser lançada uma vez por descanso longo sem espaço (ou com seus espaços). Atributo de conjuração: Int, Sab ou Car, à sua escolha.',
    { rep: 1, esc: [
      { k: 'truques', tipo: 'magia', rot: 'Dois truques', qtd: 2, listas: [lista[0] === 'c' ? 'c' : lista[0] === 'd' ? 'd' : 'm'], nivel: 0 },
      { k: 'magia', tipo: 'magia', rot: 'Uma magia de nível 1', qtd: 1, listas: [lista[0] === 'c' ? 'c' : lista[0] === 'd' ? 'd' : 'm'], nivel: 1, livre: 1 },
      { k: 'atrConj', tipo: 'opcao', rot: 'Atributo de conjuração', opcoes: CONJ }] });

  D.TALENTOS = [
    /* origem */
    T('alerta', 'Alerta', 'Alert', 'origem', 'Some seu bônus de proficiência à Iniciativa. Logo após rolar Iniciativa, pode trocá-la com um aliado voluntário.', { ef: { iniciativaProf: 1 } }),
    T('artifice', 'Artífice', 'Crafter', 'origem', 'Proficiência com três Ferramentas de Artesão, 20% de desconto em itens não mágicos e, ao fim de um descanso longo, fabrica um item simples (como corda, tocha ou escudo) que dura até o próximo descanso longo.',
      { esc: [{ k: 'ferr', tipo: 'ferramenta', rot: 'Três ferramentas de artesão', grupo: 'artesao', qtd: 3 }] }),
    T('curandeiro', 'Curandeiro', 'Healer', 'origem', 'Médico de Campo: com ação Usar e um Kit de Curandeiro, uma criatura a 1,5 m gasta um Dado de Vida e recupera o resultado + seu BP. Ao rolar dados de cura, pode rerrolar resultados 1.'),
    T('sortudo', 'Sortudo', 'Lucky', 'origem', 'Você tem Pontos de Sorte iguais ao BP por descanso longo. Gaste um para ter vantagem num teste d20 seu ou impor desvantagem a um ataque contra você.'),
    inic('clerigo', 'Clérigo'), inic('druida', 'Druida'), inic('mago', 'Mago'),
    T('musico', 'Músico', 'Musician', 'origem', 'Proficiência com três instrumentos musicais. Ao fim de um descanso curto ou longo, toque uma música e dê Inspiração Heroica a aliados iguais ao seu BP.',
      { esc: [{ k: 'instr', tipo: 'ferramenta', rot: 'Três instrumentos', grupo: 'instrumento', qtd: 3 }] }),
    T('agressor-selvagem', 'Agressor Selvagem', 'Savage Attacker', 'origem', 'Uma vez por turno, ao acertar com uma arma, role os dados de dano duas vezes e use o melhor resultado.'),
    T('habilidoso', 'Habilidoso', 'Skilled', 'origem', 'Proficiência em três perícias ou ferramentas, em qualquer combinação. Pode ser escolhido mais de uma vez.',
      { rep: 1, esc: [{ k: 'prof', tipo: 'pericOuFerr', rot: 'Três perícias ou ferramentas', qtd: 3 }] }),
    T('brigao', 'Brigão de Taverna', 'Tavern Brawler', 'origem', 'Seu ataque desarmado causa 1d4 + For e você pode rerrolar 1s no dano. Proficiência com armas improvisadas. Uma vez por turno, ao acertar um ataque desarmado, pode empurrar o alvo 1,5 m.', { ef: { desarmado: '1d4' } }),
    T('robusto', 'Robusto', 'Tough', 'origem', 'Seu máximo de PV aumenta em 2 vezes o seu nível de personagem, e mais 2 a cada nível que ganhar.', { ef: { pvNivel: 2 } }),

    /* gerais (nível 4+) */
    T('asi', 'Aumento no Valor de Atributo', 'Ability Score Improvement', 'geral', '+2 em um atributo ou +1 em dois atributos (máximo 20). Pode ser escolhido várias vezes.', { rep: 1, asi: 1 }),
    T('ator', 'Ator', 'Actor', 'geral', 'Vantagem em Enganação e Atuação para se passar por outra pessoa; imita vozes e sons (Intuição contra CD 8 + Car + BP para perceber).', { atr: ['car'], pr: { atr: [['car', 13]] } }),
    T('atleta', 'Atleta', 'Athlete', 'geral', 'Deslocamento de escalada igual ao deslocamento; levantar-se de Caído custa só 1,5 m; salto com corrida após apenas 1,5 m.', { atr: FD, pr: { atr: [['for', 13], ['des', 13]] } }),
    T('investida', 'Investida', 'Charger', 'geral', '+3 m na Disparada. Se mover 3 m em linha reta antes de acertar um ataque corpo a corpo, cause +1d8 de dano ou empurre o alvo 3 m (uma vez por turno).', { atr: FD, pr: { atr: [['for', 13], ['des', 13]] } }),
    T('chef', 'Chef', 'Chef', 'geral', 'Proficiência com Utensílios de Cozinheiro. Num descanso curto, sua comida cura 1d8 extra; após um descanso longo, prepara petiscos que dão PV temporários iguais ao BP.', { atr: ['con', 'sab'], ef: { ferr: ['cozinheiro'] } }),
    T('especialista-besta', 'Especialista em Besta', 'Crossbow Expert', 'geral', 'Ignore a propriedade Recarga das bestas, não tenha desvantagem com elas a 1,5 m de inimigos e some o modificador ao dano do ataque extra de uma besta Leve.', { atr: ['des'], pr: { atr: [['des', 13]] } }),
    T('esmagador', 'Esmagador', 'Crusher', 'geral', 'Uma vez por turno, ao causar dano de concussão, empurre o alvo 1,5 m. Num crítico de concussão, ataques contra o alvo têm vantagem até o início do seu próximo turno.', { atr: ['for', 'con'], pr: { atr: [['for', 13], ['con', 13]] } }),
    T('duelista-defensivo', 'Duelista Defensivo', 'Defensive Duelist', 'geral', 'Empunhando uma arma de Acuidade, use a reação ao ser atingido corpo a corpo para somar seu BP à CA até o início do seu próximo turno.', { atr: ['des'], pr: { atr: [['des', 13]] } }),
    T('duas-armas', 'Lutador com Duas Armas', 'Dual Wielder', 'geral', 'O ataque extra de arma Leve pode usar uma arma sem Leve (desde que não seja de Duas Mãos). Saca ou guarda duas armas de uma vez.', { atr: FD, pr: { atr: [['for', 13], ['des', 13]] } }),
    T('duravel', 'Durável', 'Durable', 'geral', 'Vantagem nos TRs contra a morte. Ação bônus: gaste um Dado de Vida para recuperar PV.', { atr: ['con'] }),
    T('adepto-elemental', 'Adepto Elemental', 'Elemental Adept', 'geral', 'Escolha ácido, frio, fogo, elétrico ou trovejante: suas magias ignoram resistência a esse tipo e, nos dados de dano dele, 1 conta como 2. Pode ser escolhido mais vezes com outro tipo.',
      { atr: MENTE, rep: 1, pr: { conj: 1 }, esc: [{ k: 'tipo', tipo: 'opcao', rot: 'Tipo de dano', opcoes: ['ácido', 'frio', 'fogo', 'elétrico', 'trovejante'].map(t => ({ id: t, n: t[0].toUpperCase() + t.slice(1) })) }] }),
    T('tocado-fadas', 'Tocado pelas Fadas', 'Fey-Touched', 'geral', 'Passo Nebuloso e uma magia de nível 1 de Adivinhação ou Encantamento ficam sempre preparadas; cada uma pode ser lançada uma vez por descanso longo sem espaço.',
      { atr: MENTE, magias: ['passo-nebuloso'], esc: [{ k: 'magia', tipo: 'magia', rot: 'Magia de Adivinhação ou Encantamento', qtd: 1, nivel: 1, escolas: ['adi', 'enc'], livre: 1 }] }),
    T('agarrador', 'Agarrador', 'Grappler', 'geral', 'Ao acertar um ataque desarmado na ação de Ataque, pode causar dano e agarrar ao mesmo tempo (uma vez por turno). Vantagem nos ataques contra quem você agarra; mover quem você agarra não custa deslocamento extra.', { atr: FD, pr: { atr: [['for', 13], ['des', 13]] } }),
    T('mestre-armas-grandes', 'Mestre de Armas Grandes', 'Great Weapon Master', 'geral', 'Ao acertar com arma Pesada na ação de Ataque, some seu BP ao dano. Depois de um crítico ou de derrubar uma criatura a 0 PV com arma corpo a corpo, faça um ataque com ação bônus.', { atr: ['for'], pr: { atr: [['for', 13]] } }),
    T('fortemente-blindado', 'Fortemente Blindado', 'Heavily Armored', 'geral', 'Treinamento com armaduras pesadas.', { atr: ['con', 'for'], pr: { treino: 'media' }, ef: { treino: ['pesada'] } }),
    T('mestre-armadura-pesada', 'Mestre em Armadura Pesada', 'Heavy Armor Master', 'geral', 'Usando armadura pesada, o dano de concussão, perfurante e cortante que você sofre é reduzido pelo seu BP.', { atr: ['con', 'for'], pr: { treino: 'pesada' } }),
    T('lider-inspirador', 'Líder Inspirador', 'Inspiring Leader', 'geral', 'Ao fim de um descanso curto ou longo, faça um discurso: até seis aliados ganham PV temporários iguais ao seu nível + o modificador do atributo aumentado.', { atr: ['sab', 'car'], pr: { atr: [['sab', 13], ['car', 13]] } }),
    T('mente-agucada', 'Mente Aguçada', 'Keen Mind', 'geral', 'Proficiência (ou especialização, se já tiver) em Arcanismo, História, Investigação, Natureza ou Religião. A ação Estudar vira ação bônus.',
      { atr: ['int'], pr: { atr: [['int', 13]] }, esc: [{ k: 'per', tipo: 'pericOuEsp', rot: 'Perícia de conhecimento', qtd: 1, de: ['arca', 'hist', 'inve', 'natu', 'reli'] }] }),
    T('levemente-blindado', 'Levemente Blindado', 'Lightly Armored', 'geral', 'Treinamento com armaduras leves e escudos.', { atr: FD, ef: { treino: ['leve', 'escudo'] } }),
    T('matador-magos', 'Matador de Magos', 'Mage Slayer', 'geral', 'Quem você fere enquanto se concentra tem desvantagem no TR de Concentração. Uma vez por descanso curto ou longo, transforme uma falha num TR de Int, Sab ou Car em sucesso.', { atr: FD }),
    T('treino-armas-marciais', 'Treino com Armas Marciais', 'Martial Weapon Training', 'geral', 'Proficiência com armas marciais.', { atr: FD, ef: { armas: ['marcial'] } }),
    T('mestre-armadura-media', 'Mestre em Armadura Média', 'Medium Armor Master', 'geral', 'Com armadura média, você soma até +3 de Destreza na CA (em vez de +2).', { atr: FD, pr: { treino: 'media' }, ef: { desMedia: 3 } }),
    T('moderadamente-blindado', 'Moderadamente Blindado', 'Moderately Armored', 'geral', 'Treinamento com armaduras médias.', { atr: FD, pr: { treino: 'leve' }, ef: { treino: ['media'] } }),
    T('combatente-montado', 'Combatente Montado', 'Mounted Combatant', 'geral', 'Montado, vantagem contra inimigos a pé menores que a montaria; a montaria ganha Evasão; você pode redirecionar para si ataques que mirariam a montaria.', { atr: ['for', 'des', 'sab'] }),
    T('observador', 'Observador', 'Observant', 'geral', 'Proficiência (ou especialização, se já tiver) em Intuição, Investigação ou Percepção. A ação Procurar vira ação bônus.',
      { atr: ['int', 'sab'], pr: { atr: [['int', 13], ['sab', 13]] }, esc: [{ k: 'per', tipo: 'pericOuEsp', rot: 'Perícia', qtd: 1, de: ['intu', 'inve', 'perc'] }] }),
    T('perfurador', 'Perfurador', 'Piercer', 'geral', 'Uma vez por turno, rerrole um dado de dano perfurante. Num crítico perfurante, role um dado de dano extra.', { atr: FD }),
    T('envenenador', 'Envenenador', 'Poisoner', 'geral', 'Seu dano de veneno ignora resistência. Proficiência com Kit de Envenenador; prepara doses que causam 2d8 de veneno e deixam Envenenado (TR de Con).', { atr: ['des', 'int'], ef: { ferr: ['envenenador'] } }),
    T('mestre-armas-haste', 'Mestre em Armas de Haste', 'Polearm Master', 'geral', 'Após atacar com bordão, lança ou arma Pesada de Alcance, faça um ataque com ação bônus com a outra ponta (1d4 de concussão). Reação: ataque quem entrar no seu alcance.', { atr: FD, pr: { atr: [['for', 13], ['des', 13]] } }),
    T('resiliente', 'Resiliente', 'Resilient', 'geral', '+1 no atributo escolhido e proficiência nos TRs desse atributo.', { atr: ALL, ef: { salvaAtr: 1 } }),
    T('conjurador-ritualista', 'Conjurador Ritualista', 'Ritual Caster', 'geral', 'Aprende magias de nível 1 com o descritor Ritual em número igual ao BP; ficam sempre preparadas. Uma vez por descanso longo, conjura um ritual no tempo normal sem espaço.',
      { atr: MENTE, pr: { atr: [['int', 13], ['sab', 13], ['car', 13]] }, esc: [{ k: 'rituais', tipo: 'magia', rot: 'Rituais de nível 1 (quantidade = BP)', qtd: 'bp', nivel: 1, ritual: 1 }] }),
    T('sentinela', 'Sentinela', 'Sentinel', 'geral', 'Ataque de Oportunidade contra quem se Desengajar perto de você ou atacar outro alvo a 1,5 m. Ao acertar um Ataque de Oportunidade, o deslocamento do alvo vira 0.', { atr: FD, pr: { atr: [['for', 13], ['des', 13]] } }),
    T('tocado-sombras', 'Tocado pelas Sombras', 'Shadow-Touched', 'geral', 'Invisibilidade e uma magia de nível 1 de Ilusão ou Necromancia ficam sempre preparadas; cada uma pode ser lançada uma vez por descanso longo sem espaço.',
      { atr: MENTE, magias: ['invisibilidade'], esc: [{ k: 'magia', tipo: 'magia', rot: 'Magia de Ilusão ou Necromancia', qtd: 1, nivel: 1, escolas: ['ilu', 'nec'], livre: 1 }] }),
    T('atirador-elite', 'Atirador de Elite', 'Sharpshooter', 'geral', 'Seus ataques à distância ignoram meia cobertura e três quartos de cobertura, não sofrem desvantagem a 1,5 m de inimigos nem no alcance longo.', { atr: ['des'], pr: { atr: [['des', 13]] } }),
    T('mestre-escudo', 'Mestre em Escudo', 'Shield Master', 'geral', 'Ao atacar corpo a corpo na ação de Ataque, golpeie com o escudo: TR de Força ou o alvo é empurrado 1,5 m ou cai Caído. Reação: em TR de Destreza de metade do dano, não sofra dano no sucesso.', { atr: ['for'], pr: { treino: 'escudo' } }),
    T('especialista-pericia', 'Especialista em Perícia', 'Skill Expert', 'geral', '+1 em qualquer atributo, proficiência em uma perícia e especialização em uma perícia em que já tenha proficiência.',
      { atr: ALL, esc: [{ k: 'per', tipo: 'pericia', rot: 'Nova perícia', qtd: 1 }, { k: 'esp', tipo: 'especializacao', rot: 'Especialização', qtd: 1 }] }),
    T('espreitador', 'Espreitador', 'Skulker', 'geral', 'Percepção às cegas de 3 m. Vantagem em Furtividade para se Esconder durante o combate; errar um ataque escondido não revela sua posição.', { atr: ['des'], pr: { atr: [['des', 13]] } }),
    T('retalhador', 'Retalhador', 'Slasher', 'geral', 'Uma vez por turno, ao causar dano cortante, reduza o deslocamento do alvo em 3 m. Num crítico cortante, o alvo tem desvantagem nos ataques até o início do seu próximo turno.', { atr: FD }),
    T('veloz', 'Veloz', 'Speedy', 'geral', '+3 m de deslocamento. A Disparada ignora terreno difícil e Ataques de Oportunidade contra você têm desvantagem.', { atr: ['des', 'con'], pr: { atr: [['des', 13], ['con', 13]] }, ef: { desloc: 3 } }),
    T('conjurador-preciso', 'Conjurador Preciso', 'Spell Sniper', 'geral', 'Ataques com magia ignoram meia cobertura e três quartos, não sofrem desvantagem a 1,5 m de inimigos e magias com alcance de 3 m ou mais ganham +18 m.', { atr: MENTE, pr: { conj: 1 } }),
    T('telecinetico', 'Telecinético', 'Telekinetic', 'geral', 'Mão Mágica invisível e com alcance maior. Ação bônus: empurre ou puxe uma criatura a 9 m em 1,5 m (TR de Força).', { atr: MENTE, magias: ['mao-magica'] }),
    T('telepatico', 'Telepático', 'Telepathic', 'geral', 'Fala telepaticamente com criaturas a até 18 m. Detectar Pensamentos sempre preparada, uma vez por descanso longo sem espaço.', { atr: MENTE, magias: ['detectar-pensamentos'] }),
    T('conjurador-guerra', 'Conjurador de Guerra', 'War Caster', 'geral', 'Vantagem nos TRs de Concentração, conjura com as mãos ocupadas e pode lançar uma magia como Ataque de Oportunidade.', { atr: MENTE, pr: { conj: 1 } }),
    T('mestre-armas', 'Mestre de Armas', 'Weapon Master', 'geral', 'Você domina a propriedade de maestria de uma arma simples ou marcial à sua escolha (pode trocar ao fim de um descanso longo).',
      { atr: FD, esc: [{ k: 'arma', tipo: 'maestria', rot: 'Arma dominada', qtd: 1 }] }),

    /* estilos de luta */
    T('estilo-arquearia', 'Arquearia', 'Archery', 'estilo', '+2 nas jogadas de ataque com armas à distância.', { ef: { ataqueDist: 2 } }),
    T('estilo-cegas', 'Combate às Cegas', 'Blind Fighting', 'estilo', 'Percepção às cegas de 3 m.'),
    T('estilo-defesa', 'Defesa', 'Defense', 'estilo', '+1 na CA enquanto usar armadura leve, média ou pesada.', { ef: { caArmadura: 1 } }),
    T('estilo-duelismo', 'Duelismo', 'Dueling', 'estilo', '+2 no dano com uma arma corpo a corpo empunhada em uma mão, sem outras armas.'),
    T('estilo-armas-grandes', 'Combate com Armas Grandes', 'Great Weapon Fighting', 'estilo', 'Com arma corpo a corpo de Duas Mãos ou Versátil usada com as duas mãos, trate 1 ou 2 nos dados de dano como 3.'),
    T('estilo-interceptacao', 'Interceptação', 'Interception', 'estilo', 'Reação, empunhando escudo ou arma: reduza em 1d10 + BP o dano de um ataque contra uma criatura a 1,5 m de você.'),
    T('estilo-protecao', 'Proteção', 'Protection', 'estilo', 'Reação, com escudo: imponha desvantagem a um ataque contra uma criatura a 1,5 m de você (e aos demais ataques contra ela até seu próximo turno).'),
    T('estilo-arremesso', 'Combate com Arremesso', 'Thrown Weapon Fighting', 'estilo', 'Saque a arma de arremesso como parte do ataque e some +2 ao dano dela.'),
    T('estilo-duas-armas', 'Combate com Duas Armas', 'Two-Weapon Fighting', 'estilo', 'Some o modificador de atributo ao dano do ataque extra feito com a outra arma Leve.'),
    T('estilo-desarmado', 'Combate Desarmado', 'Unarmed Fighting', 'estilo', 'Ataque desarmado causa 1d6 + For (1d8 se estiver sem armas e escudo). No início do seu turno, cause 1d4 de concussão a quem você agarra.', { ef: { desarmado: '1d6' } }),
    T('estilo-abencoado', 'Guerreiro Abençoado', 'Blessed Warrior', 'estilo', 'Opção do Paladino: aprenda dois truques de Clérigo (atributo: Carisma). Pode trocar um deles ao subir de nível.',
      { so: 'paladino', esc: [{ k: 'truques', tipo: 'magia', rot: 'Dois truques de Clérigo', qtd: 2, listas: ['c'], nivel: 0, atrFixo: 'car' }] }),
    T('estilo-druidico', 'Guerreiro Druídico', 'Druidic Warrior', 'estilo', 'Opção do Patrulheiro: aprenda dois truques de Druida (atributo: Sabedoria). Pode trocar um deles ao subir de nível.',
      { so: 'patrulheiro', esc: [{ k: 'truques', tipo: 'magia', rot: 'Dois truques de Druida', qtd: 2, listas: ['d'], nivel: 0, atrFixo: 'sab' }] }),

    /* dádivas épicas (nível 19+) */
    T('dadiva-proeza', 'Dádiva da Proeza em Combate', 'Boon of Combat Prowess', 'dadiva', 'Quando errar um ataque, você pode acertar em vez disso. Uma vez por turno.', { atr: ALL, max: 30 }),
    T('dadiva-viagem', 'Dádiva da Viagem Dimensional', 'Boon of Dimensional Travel', 'dadiva', 'Logo após usar a ação de Ataque ou de Magia, teletransporte-se até 9 m.', { atr: ALL, max: 30 }),
    T('dadiva-resistencia', 'Dádiva da Resistência a Energia', 'Boon of Energy Resistance', 'dadiva', 'Resistência a dois tipos de dano à escolha. Ao sofrer dano de um deles, reação: redirecione parte do dano a outra criatura (TR de Destreza).',
      { atr: ALL, max: 30, esc: [{ k: 'tipos', tipo: 'opcao', rot: 'Duas resistências', qtd: 2, opcoes: ['ácido', 'frio', 'fogo', 'elétrico', 'necrótico', 'veneno', 'psíquico', 'radiante', 'trovejante'].map(t => ({ id: t, n: t[0].toUpperCase() + t.slice(1), res: t })) }] }),
    T('dadiva-destino', 'Dádiva do Destino', 'Boon of Fate', 'dadiva', 'Quando você ou alguém a 18 m faz um teste d20, role 2d4 e some ou subtraia do resultado. Recarrega ao rolar Iniciativa ou após descanso.', { atr: ALL, max: 30 }),
    T('dadiva-fortitude', 'Dádiva da Fortitude', 'Boon of Fortitude', 'dadiva', 'Seu máximo de PV aumenta em 40. Uma vez por turno, ao recuperar PV, recupere também o seu modificador de Constituição.', { atr: ALL, max: 30, ef: { pvFixo: 40 } }),
    T('dadiva-ofensiva', 'Dádiva da Ofensiva Irresistível', 'Boon of Irresistible Offense', 'dadiva', 'Seu dano de concussão, perfurante e cortante ignora resistência. Num 20 natural, cause dano extra igual ao valor do atributo aumentado.', { atr: FD, max: 30 }),
    T('dadiva-recuperacao', 'Dádiva da Recuperação', 'Boon of Recovery', 'dadiva', 'Ao cair a 0 PV, fique com metade dos PV (uma vez por descanso longo). Reserva de 10d10 para se curar com ação bônus.', { atr: ALL, max: 30 }),
    T('dadiva-pericia', 'Dádiva da Perícia', 'Boon of Skill', 'dadiva', 'Proficiência em todas as perícias e especialização em uma delas.', { atr: ALL, max: 30, ef: { todasPericias: 1 }, esc: [{ k: 'esp', tipo: 'especializacao', rot: 'Especialização', qtd: 1, todas: 1 }] }),
    T('dadiva-velocidade', 'Dádiva da Velocidade', 'Boon of Speed', 'dadiva', '+9 m de deslocamento. Ação bônus: Desengajar e escapar de agarrões.', { atr: ALL, max: 30, ef: { desloc: 9 } }),
    T('dadiva-lembranca', 'Dádiva da Lembrança de Magia', 'Boon of Spell Recall', 'dadiva', 'Uma vez por descanso longo, conjure uma magia preparada de nível 1 a 4 sem gastar espaço.', { atr: MENTE, max: 30 }),
    T('dadiva-espirito-noturno', 'Dádiva do Espírito Noturno', 'Boon of the Night Spirit', 'dadiva', 'Na penumbra ou escuridão: fica Invisível com ação bônus e tem resistência a todo dano, exceto psíquico e radiante.', { atr: ALL, max: 30 }),
    T('dadiva-visao', 'Dádiva da Visão Verdadeira', 'Boon of Truesight', 'dadiva', 'Visão verdadeira de 18 m.', { atr: ALL, max: 30 })
  ];
  D.TAL = {};
  D.TALENTOS.forEach(t => { D.TAL[t.id] = t; });

  /* ---------------- INVOCAÇÕES MÍSTICAS (Bruxo) ---------------- */
  const I = (id, n, en, d, x) => Object.assign({ id, n, en, d }, x || {});
  D.INVOCACOES = [
    I('pacto-lamina', 'Pacto da Lâmina', 'Pact of the Blade', 'Ação bônus: invoque uma arma de pacto ou vincule uma arma mágica. Com ela você usa Carisma no ataque e no dano, e pode causar dano necrótico, psíquico ou radiante.'),
    I('pacto-corrente', 'Pacto da Corrente', 'Pact of the Chain', 'Você aprende Convocar Familiar e pode lançá-la como ritual. O familiar pode ter forma especial (diabrete, pseudodragão, quasit, esqueleto, slaad, esfinge, sprite ou serpente voadora) e atacar com a reação dele quando você Ataca.', { magias: ['convocar-familiar'] }),
    I('pacto-tomo', 'Pacto do Tomo', 'Pact of the Tome', 'Um Livro das Sombras com três truques e duas magias de nível 1 com descritor Ritual, de qualquer lista de classe; ficam preparadas enquanto o livro estiver com você.',
      { esc: [{ k: 'truques', tipo: 'magia', rot: 'Três truques (qualquer lista)', qtd: 3, nivel: 0 }, { k: 'rituais', tipo: 'magia', rot: 'Dois rituais de nível 1', qtd: 2, nivel: 1, ritual: 1 }] }),
    I('armadura-sombras', 'Armadura das Sombras', 'Armor of Shadows', 'Armadura Arcana em si mesmo à vontade, sem gastar espaço.', { magias: ['armadura-arcana'] }),
    I('mente-mistica', 'Mente Mística', 'Eldritch Mind', 'Vantagem nos TRs de Constituição para manter a Concentração.'),
    I('rajada-agonizante', 'Rajada Agonizante', 'Agonizing Blast', 'Escolha um truque de Bruxo que cause dano: some seu modificador de Carisma ao dano dele. Pode ser escolhida de novo para outro truque.', { pr: { nivel: 2, truque: 1 }, rep: 1 }),
    I('lanca-mistica', 'Lança Mística', 'Eldritch Spear', 'Um truque de Bruxo de dano com alcance de 3 m ou mais ganha +9 m de alcance por nível de Bruxo.', { pr: { nivel: 2, truque: 1 }, rep: 1 }),
    I('rajada-repulsora', 'Rajada Repulsora', 'Repelling Blast', 'Ao acertar com um truque de Bruxo de ataque, empurre o alvo (Grande ou menor) até 3 m.', { pr: { nivel: 2, truque: 1 }, rep: 1 }),
    I('visao-diabo', 'Visão do Diabo', "Devil's Sight", 'Enxerga normalmente na escuridão, mágica ou não, a até 36 m.', { pr: { nivel: 2 } }),
    I('vigor-demoniaco', 'Vigor Demoníaco', 'Fiendish Vigor', 'Vitalidade Falsa em si à vontade, sem espaço, sempre com o máximo de PV temporários.', { pr: { nivel: 2 }, magias: ['vitalidade-falsa'] }),
    I('licoes-primeiros', 'Lições dos Primeiros', 'Lessons of the First Ones', 'Você ganha um talento de origem à sua escolha. Pode ser escolhida mais de uma vez.', { pr: { nivel: 2 }, rep: 1, esc: [{ k: 'talento', tipo: 'talentoOrigem', rot: 'Talento de origem' }] }),
    I('mascara-faces', 'Máscara de Muitas Faces', 'Mask of Many Faces', 'Disfarçar-se à vontade, sem espaço.', { pr: { nivel: 2 }, magias: ['disfarcar-se'] }),
    I('visoes-nebulosas', 'Visões Nebulosas', 'Misty Visions', 'Imagem Silenciosa à vontade, sem espaço.', { pr: { nivel: 2 }, magias: ['imagem-silenciosa'] }),
    I('salto-sobrenatural', 'Salto Sobrenatural', 'Otherworldly Leap', 'Salto em si mesmo à vontade, sem espaço.', { pr: { nivel: 2 }, magias: ['salto'] }),
    I('passo-ascendente', 'Passo Ascendente', 'Ascendant Step', 'Levitação em si mesmo à vontade, sem espaço.', { pr: { nivel: 5 }, magias: ['levitacao'] }),
    I('destruicao-mistica', 'Destruição Mística', 'Eldritch Smite', 'Ao acertar com a arma do pacto, gaste um espaço de Magia de Pacto: +1d8 de energia, +1d8 por nível do espaço, e derruba o alvo se for Enorme ou menor.', { pr: { nivel: 5, pacto: 'pacto-lamina' } }),
    I('olhar-duas-mentes', 'Olhar de Duas Mentes', 'Gaze of Two Minds', 'Ação bônus: perceba pelos sentidos de uma criatura voluntária que você toca e conjure magias como se estivesse no espaço dela.', { pr: { nivel: 5 } }),
    I('dadiva-profundezas', 'Dádiva das Profundezas', 'Gift of the Depths', 'Respira debaixo d\'água, nado igual ao deslocamento e Respirar na Água uma vez por descanso longo sem espaço.', { pr: { nivel: 5 }, magias: ['respirar-na-agua'] }),
    I('investimento-corrente', 'Investimento do Mestre da Corrente', 'Investment of the Chain Master', 'Seu familiar ganha voo ou natação de 12 m, ataca com sua ação bônus, causa necrótico ou radiante, usa sua CD de magia e você pode dar a ele resistência ao dano.', { pr: { nivel: 5, pacto: 'pacto-corrente' } }),
    I('mestre-formas', 'Mestre das Formas', 'Master of Myriad Forms', 'Alterar-se à vontade, sem espaço.', { pr: { nivel: 5 }, magias: ['alterar-se'] }),
    I('um-sombras', 'Um com as Sombras', 'One with Shadows', 'Em penumbra ou escuridão, lance Invisibilidade em si mesmo sem espaço.', { pr: { nivel: 5 }, magias: ['invisibilidade'] }),
    I('lamina-sedenta', 'Lâmina Sedenta', 'Thirsting Blade', 'Você ganha Ataque Extra com a arma do pacto: ataca duas vezes na ação de Ataque.', { pr: { nivel: 5, pacto: 'pacto-lamina' } }),
    I('sussurros-tumulo', 'Sussurros do Túmulo', 'Whispers of the Grave', 'Falar com os Mortos à vontade, sem espaço.', { pr: { nivel: 7 }, magias: ['falar-com-os-mortos'] }),
    I('dadiva-protetores', 'Dádiva dos Protetores', 'Gift of the Protectors', 'Criaturas que escrevem o nome no seu Livro das Sombras, ao cair a 0 PV, ficam com 1 PV (uma vez por descanso longo).', { pr: { nivel: 9, pacto: 'pacto-tomo' } }),
    I('bebedor-vida', 'Bebedor de Vida', 'Lifedrinker', 'Ao acertar com a arma do pacto, +1d6 de dano necrótico, psíquico ou radiante, e você pode gastar um Dado de Vida para se curar (uma vez por turno).', { pr: { nivel: 9, pacto: 'pacto-lamina' } }),
    I('visoes-reinos', 'Visões de Reinos Distantes', 'Visions of Distant Realms', 'Olho Arcano à vontade, sem espaço.', { pr: { nivel: 9 }, magias: ['olho-arcano'] }),
    I('lamina-devoradora', 'Lâmina Devoradora', 'Devouring Blade', 'Com Lâmina Sedenta, você passa a fazer dois ataques extras com a arma do pacto (três no total).', { pr: { nivel: 12, invoc: 'lamina-sedenta' } }),
    I('visao-bruxa', 'Visão da Bruxa', 'Witch Sight', 'Visão verdadeira de 9 m.', { pr: { nivel: 15 } })
  ];
  D.INV = {};
  D.INVOCACOES.forEach(i => { D.INV[i.id] = i; });

  /* ---------------- METAMAGIA (Feiticeiro) ---------------- */
  D.METAMAGIAS = [
    { id: 'cuidadosa', n: 'Magia Cuidadosa', en: 'Careful Spell', pf: 1, d: 'Até seu mod. de Carisma em criaturas passam automaticamente no TR da sua magia e, se fosse metade do dano, não sofrem dano.' },
    { id: 'distante', n: 'Magia Distante', en: 'Distant Spell', pf: 1, d: 'Dobra o alcance de uma magia com alcance de 1,5 m ou mais; magias de toque passam a ter 9 m.' },
    { id: 'potencializada', n: 'Magia Potencializada', en: 'Empowered Spell', pf: 1, d: 'Rerrole até seu mod. de Carisma em dados de dano e use os novos resultados. Combina com outra Metamagia.' },
    { id: 'estendida', n: 'Magia Estendida', en: 'Extended Spell', pf: 1, d: 'Dobra a duração (máximo 24 horas) e dá vantagem nos TRs de Concentração dessa magia.' },
    { id: 'elevada', n: 'Magia Elevada', en: 'Heightened Spell', pf: 2, d: 'Um alvo tem desvantagem nos TRs contra a magia.' },
    { id: 'acelerada', n: 'Magia Acelerada', en: 'Quickened Spell', pf: 2, d: 'Muda o tempo de conjuração de uma ação para ação bônus (não vale se já lançou magia de nível 1+ neste turno).' },
    { id: 'perseguidora', n: 'Magia Perseguidora', en: 'Seeking Spell', pf: 1, d: 'Se errar um ataque com magia, rerrole o d20. Combina com outra Metamagia.' },
    { id: 'sutil', n: 'Magia Sutil', en: 'Subtle Spell', pf: 1, d: 'Conjura sem componentes verbais, somáticos nem materiais sem custo: ninguém percebe que você está conjurando.' },
    { id: 'transmutada', n: 'Magia Transmutada', en: 'Transmuted Spell', pf: 1, d: 'Troque o tipo de dano da magia entre ácido, frio, fogo, elétrico, veneno e trovejante.' },
    { id: 'duplicada', n: 'Magia Duplicada', en: 'Twinned Spell', pf: 1, d: 'Uma magia que ganharia um alvo extra ao ser lançada num nível maior é tratada como um nível acima (afeta mais uma criatura).' }
  ];

  /* ---------------- MANOBRAS (Mestre de Batalha) ---------------- */
  D.MANOBRAS = [
    { id: 'emboscada', n: 'Emboscada', en: 'Ambush', d: 'Some o dado de superioridade a um teste de Furtividade ou à Iniciativa (só gasta se ajudar).' },
    { id: 'troca', n: 'Troca de Posição', en: 'Bait and Switch', d: 'Troque de lugar com um aliado a 1,5 m; um de vocês soma o dado à CA até o início do seu próximo turno.' },
    { id: 'comandada', n: 'Ataque Comandado', en: "Commander's Strike", d: 'Abra mão de um ataque para que um aliado use a reação e ataque, somando o dado ao dano.' },
    { id: 'presenca', n: 'Presença Imponente', en: 'Commanding Presence', d: 'Some o dado a um teste de Intimidação, Atuação ou Persuasão.' },
    { id: 'desarmante', n: 'Ataque Desarmante', en: 'Disarming Attack', d: 'Some o dado ao dano; o alvo faz TR de Força ou larga um objeto que segura.' },
    { id: 'distrativo', n: 'Golpe Distrativo', en: 'Distracting Strike', d: 'Some o dado ao dano; o próximo ataque de outra criatura contra o alvo tem vantagem.' },
    { id: 'esquiva', n: 'Esquiva Ágil', en: 'Evasive Footwork', d: 'Ao se mover, some o dado à sua CA até parar.' },
    { id: 'finta', n: 'Ataque Fintado', en: 'Feinting Attack', d: 'Ação bônus: vantagem no próximo ataque contra um alvo a 1,5 m neste turno; se acertar, some o dado ao dano.' },
    { id: 'provocante', n: 'Ataque Provocante', en: 'Goading Attack', d: 'Some o dado ao dano; o alvo faz TR de Sabedoria ou tem desvantagem para atacar outros além de você.' },
    { id: 'estocada', n: 'Ataque com Estocada', en: 'Lunging Attack', d: 'Ação bônus: Disparada; se mover 1,5 m em linha reta antes de acertar corpo a corpo, some o dado ao dano.' },
    { id: 'manobra', n: 'Ataque de Manobra', en: 'Maneuvering Attack', d: 'Some o dado ao dano; um aliado pode usar a reação para se mover metade do deslocamento sem provocar Ataques de Oportunidade do alvo.' },
    { id: 'ameacador', n: 'Ataque Ameaçador', en: 'Menacing Attack', d: 'Some o dado ao dano; o alvo faz TR de Sabedoria ou fica Amedrontado até o fim do seu próximo turno.' },
    { id: 'aparar', n: 'Aparar', en: 'Parry', d: 'Reação ao sofrer dano corpo a corpo: reduza o dano em dado + mod. de Força ou Destreza.' },
    { id: 'preciso', n: 'Ataque Preciso', en: 'Precision Attack', d: 'Some o dado à jogada de ataque, antes ou depois de rolar.' },
    { id: 'empurrao', n: 'Ataque Empurrão', en: 'Pushing Attack', d: 'Some o dado ao dano; o alvo Grande ou menor faz TR de Força ou é empurrado até 4,5 m.' },
    { id: 'reagrupar', n: 'Reagrupar', en: 'Rally', d: 'Ação bônus: um aliado a 9 m ganha PV temporários iguais ao dado + metade do seu nível de Guerreiro.' },
    { id: 'riposte', n: 'Contra-ataque', en: 'Riposte', d: 'Reação quando uma criatura erra um ataque corpo a corpo contra você: ataque-a e some o dado ao dano.' },
    { id: 'amplo', n: 'Ataque Amplo', en: 'Sweeping Attack', d: 'Ao acertar, outra criatura a 1,5 m que o ataque também acertaria sofre dano igual ao dado.' },
    { id: 'avaliacao', n: 'Avaliação Tática', en: 'Tactical Assessment', d: 'Some o dado a um teste de História, Investigação ou Intuição.' },
    { id: 'derrubador', n: 'Ataque Derrubador', en: 'Trip Attack', d: 'Some o dado ao dano; o alvo Grande ou menor faz TR de Força ou cai Caído.' }
  ];
})(window.DND);
