<div align="center">

<img src="imagens/ficha.jpg" alt="Ficha de personagem pronta na Forja de Heróis, com atributos, testes de resistência, perícias e ataques" width="860">

# Forja de Heróis

**Fichas de D&D 5.5 (regras de 2024) feitas passo a passo, com Painel do Mestre, mapas de batalha e mesa ao vivo.**

Roda no navegador, sem instalar nada. A conta é opcional.

![Regras: D&D 2024](https://img.shields.io/badge/regras-D%26D%202024-9b1b30)
![Feito com HTML, CSS e JS](https://img.shields.io/badge/feito%20com-HTML%20%C2%B7%20CSS%20%C2%B7%20JS-b8862b)
![Dependências: nenhuma](https://img.shields.io/badge/depend%C3%AAncias-nenhuma-2e7d32)
![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-1565c0)
![Idioma: português](https://img.shields.io/badge/idioma-portugu%C3%AAs%20%28BR%29-ef6c00)

[Recursos](#recursos) · [Capturas de tela](#capturas-de-tela) · [Como usar](#como-usar) · [Onde ficam as fichas](#onde-ficam-as-fichas) · [Testes](#testes) · [Créditos e licença](#créditos-e-licença)

</div>

## Sobre

A Forja de Heróis ajuda a montar e manter fichas de personagem de Dungeons & Dragons na versão de 2024, também chamada de 5.5. O assistente segue as etapas do Livro do Jogador, explica cada escolha e faz as contas sozinho: atributos, PV, CA, iniciativa, testes de resistência, perícias, ataques e espaços de magia.

Com a ficha pronta, dá para subir de nível (inclusive com multiclasse), comprar equipamento, preparar magias e mandar a ficha inteira para o mestre num código de texto. O mestre organiza a campanha no Painel do Mestre, desenha os mapas de batalha e pode abrir uma mesa ao vivo: o grupo conversa por voz, vê o mapa com as fichas de todo mundo e acompanha as rolagens, tudo pelo navegador.

Com uma conta de e-mail e senha, as fichas, as campanhas e os mapas aparecem em qualquer aparelho.

O app inteiro é HTML, CSS e JavaScript puros: não tem servidor próprio, biblioteca externa nem etapa de compilação. As contas, que são opcionais, guardam os dados no Firebase, do Google (veja [CONTAS.md](CONTAS.md)).

## Recursos

### Criar ficha

- Assistente em etapas: nome, classe, espécie, antecedente, atributos, perícias, escolhas da classe, equipamento, magias e revisão.
- Atributos por compra de pontos, valores padrão ou rolagem de dados.
- 12 classes com as 48 subclasses, 10 espécies, 16 antecedentes, 79 talentos e 391 magias, com as escolas de magia em cores.
- O rascunho fica guardado: dá para parar no meio e continuar depois.

### A ficha pronta

- Contas automáticas. Os testes de resistência e a iniciativa mostram de onde vem cada bônus.
- Ataques com maestria em armas, espaços de magia, recursos de classe e notas.
- Equipamento com loja (preços de 2024) e controle de dinheiro.
- Avisos de sinergia: um painel aponta escolhas que não combinam com o personagem, sem bloquear nada.
- Subir de nível com multiclasse (com os requisitos de 2024), PV rolados com animação ou pela média, e subclasse no nível 3.
- Lista de fichas com busca, duplicar, exportar e importar (arquivo `.json`).
- Código da ficha: a ficha inteira vira um texto que começa com `FORJA1`, para mandar pelo WhatsApp ou Discord e abrir em outro aparelho.

### Painel do Mestre

- Campanhas com as abas Visão geral, Jogadores, NPCs, Combate, Missões, Sessões e Notas.
- Combate com iniciativa, rodadas, PV e as condições de 2024.
- Os jogadores podem vir direto das fichas da Forja.
- Exportar e importar campanhas.

### Mapas de batalha

- Cada campanha tem a aba **Mapas**, com um editor em grade. Cada quadrado vale 1,5 m, como nas regras de 2024.
- Ferramentas: pincel, retângulo, sala (paredes e piso de uma vez), balde, objetos, borracha, névoa e régua, com desfazer e refazer.
- Terrenos (grama, pedra, água, lava, paredes...) e objetos (árvores, portas, baús, terreno difícil, textos e armadilhas que só o mestre vê), além de uma imagem de fundo opcional.
- O mestre põe no mapa os personagens, os NPCs e as criaturas do combate da campanha, com nome e PV, ou cria fichas avulsas.
- Cada ficha ocupa o espaço do seu tamanho: Grande 2 × 2, Enorme 3 × 3 e Imenso 4 × 4 quadrados.
- A névoa esconde dos jogadores o que eles ainda não descobriram.
- A régua mede em quadrados e em metros. Na diagonal, cada quadrado conta 1, como nas regras de 2024.
- Exportar e importar mapas (arquivo `.json`).

### Mesa ao vivo

- Quem cria a mesa é o mestre e recebe um código de 6 letras. Quem entra cola o código da ficha ou escolhe uma ficha salva.
- Voz no próprio app: cada pessoa liga e desliga o microfone, pode entrar só para ouvir e ajusta o volume de cada um. Um anel verde mostra quem está falando.
- O mestre põe um mapa na tela de todo mundo. Cada jogador vê o mapa com a névoa, mede distâncias com a régua e usa o sinal para apontar um lugar. Se o mestre deixar, cada jogador também move a ficha do próprio personagem.
- As rolagens aparecem na tela de todo mundo, e o mestre também pode rolar em segredo.
- O mestre vê a ficha de cada jogador, atualizada ao vivo, e usa a "tela do mestre" para mostrar a iniciativa, um texto, uma imagem ou um mapa.
- A iniciativa rolada por um jogador entra sozinha no combate.

> [!NOTE]
> **Como as pessoas se ligam.** Os navegadores se ligam direto uns aos outros (WebRTC), sem servidor próprio no meio. Para se acharem, eles trocam recados por servidores públicos e gratuitos de mensagens (MQTT: EMQX, HiveMQ, Mosquitto e shiftr.io, vários ao mesmo tempo). Os recados vão criptografados com uma chave tirada do código da mesa: sem o código, ninguém lê. O endereço IP de cada pessoa fica visível para as outras da mesa, como em qualquer chamada direta.
>
> Por isso a mesa ao vivo precisa de internet, e funciona pelo site do GitHub Pages, pelo `index.html` aberto direto e pelo servidor local. Dá para misturar: um abre pelo site, outro pelo arquivo.

> [!TIP]
> Algumas redes (de empresa, de escola, alguns planos de celular) bloqueiam a ligação direta. Aí as fichas, as rolagens, o mapa e a tela do mestre continuam chegando pelos servidores de mensagens, mas a voz não. A mesa avisa quando isso acontece, e o mestre pode pôr o link de uma chamada por fora (Discord, Google Meet...) em **Chamada por fora**.

Com o app publicado no Claude, a mesa usa a sala ao vivo do próprio Claude. Lá a voz fica por conta de um link de chamada que o mestre coloca na mesa. Quem está dentro do Claude não encontra uma mesa aberta fora dele, e vice-versa: a mesa inteira precisa estar do mesmo lado.

### Em qualquer tela

- Tema claro e escuro.
- Funciona no computador e no celular.
- Abre com dois cliques no `index.html`, até sem internet (só a mesa ao vivo e as contas precisam dela). As fontes vêm da internet; sem ela, o navegador usa fontes parecidas.

## Capturas de tela

| Início | Criar ficha |
| :---: | :---: |
| <img src="imagens/inicio.jpg" alt="Tela inicial com os botões Criar ficha, Ver fichas criadas, Painel do Mestre e Mesa ao vivo" width="420"> | <img src="imagens/criar.jpg" alt="Assistente de criação na etapa de escolher a classe" width="420"> |
| **Painel do Mestre** | **Mesa ao vivo** |
| <img src="imagens/mestre.jpg" alt="Painel do Mestre na aba Combate, com a ordem de iniciativa" width="420"> | <img src="imagens/ao-vivo.jpg" alt="Mesa ao vivo vista por um jogador: o texto que o mestre mostrou, a voz com quem está falando, os dados e quem está na mesa" width="420"> |

<div align="center">
<img src="imagens/mapa.jpg" alt="Editor de mapas de batalha: um mosteiro em ruínas com riacho, ponte e uma capela ainda coberta pela névoa, com as fichas dos personagens e dos monstros no mapa; ao lado, os personagens, os NPCs e o combate da campanha" width="860">
<br>
<sub>Editor de mapas de batalha</sub>
</div>

<div align="center">
<img src="imagens/celular.jpg" alt="Ficha aberta na tela de um celular" width="260">
<br>
<sub>No celular</sub>
</div>

## Como usar

### 1. Direto no navegador (o jeito mais fácil)

1. Nesta página do GitHub, clique no botão verde **Code** e depois em **Download ZIP**.
2. Extraia o arquivo ZIP.
3. Abra o `index.html` com dois cliques.

### 2. Pelo site do GitHub Pages

Se o GitHub Pages estiver ligado neste repositório, o link do site aparece na lateral direita da página, em **About**. As fichas ficam guardadas no navegador de cada visitante.

### 3. Com um servidor local (para quem programa)

Precisa do [Node.js](https://nodejs.org) 22 ou mais novo. Dentro da pasta do projeto:

```bash
npm start
```

Depois abra <http://localhost:8280>. Para usar outra porta: `node serve.js 3000`.

## Onde ficam as fichas

- **Sem conta, fora do Claude** (arquivo aberto direto, GitHub Pages ou servidor local): no próprio navegador, no `localStorage`. Cada endereço tem as suas fichas: as do arquivo aberto com dois cliques não aparecem no site do Pages, e vice-versa.
- **Com conta, fora do Claude**: na conta, no Firebase, com uma cópia no aparelho. Quem entra com o mesmo e-mail e a mesma senha em outro aparelho encontra lá as fichas, as campanhas e os mapas. O botão **Entrar** só aparece depois que as contas são ligadas no site: o passo a passo está em [CONTAS.md](CONTAS.md).
- **Dentro do Claude**: na conta do Claude de cada pessoa, numa pasta própria que ninguém mais lê, com uma cópia no navegador. Lá não tem login com e-mail: vale a conta do Claude.
- Limpar os dados do navegador apaga o que estava guardado só nele. O que está numa conta continua na conta. Use **Exportar** de vez em quando para ter uma cópia em arquivo, e **Importar** para trazer as fichas de volta ou levar para outro aparelho.

## Testes

Os testes só precisam do Node.js, sem instalar mais nada:

```bash
npm test
```

| Arquivo | O que confere |
| --- | --- |
| `testes/regras.test.js` | 49 verificações das regras de 2024: testes de resistência, iniciativa, CA, ataques, maestrias e complexidade das classes |
| `testes/motor.test.js` | Todas as classes e subclasses do nível 1 ao 20, multiclasse e limpeza de fichas estragadas |
| `testes/avisos.test.js` | 32 testes dos avisos de sinergia |
| `testes/codigo.test.js` | 23 testes do código da ficha |
| `testes/mesa.test.js` | 45 testes do Painel do Mestre: combate, condições, rolagens e armazenamento |
| `testes/mapa.test.js` | 17 testes dos mapas: medidas em quadrados e metros, espaço por tamanho, ferramentas de desenho, névoa e o que os jogadores recebem (sem as fichas escondidas e sem o que só o mestre vê) |
| `testes/vivo.test.js` | 28 testes da mesa ao vivo: código da mesa, dados, presença e limite de tamanho da sala |
| `testes/rede.test.js` | 26 testes da ligação entre navegadores: pacotes MQTT, criptografia dos recados, recados em pedaços e abas que se acham por um servidor de mensagens local, inclusive com recados perdidos e com o servidor caindo |
| `testes/nuvem.test.js` | 14 testes das contas com um Firebase de mentira (`testes/firebase-falso.js`): criar conta e entrar, cada pessoa só na própria pasta, a mesma conta em dois aparelhos, sem internet, sessão vencida, senha trocada e apagar a conta |

A cada envio para o GitHub, os testes rodam sozinhos no GitHub Actions (arquivo `.github/workflows/testes.yml`). O resultado aparece na aba **Actions** do repositório.

Para testar as contas no navegador sem um projeto de verdade no Firebase, veja o fim do [CONTAS.md](CONTAS.md).

<details>
<summary>Testar a mesa ao vivo com um servidor de mensagens local</summary>

O arquivo `testes/mqtt-local.js` é um servidor de mensagens mínimo, só para testes. Com ele, as abas do mesmo computador se acham sem usar os servidores públicos.

1. Em um terminal, rode `node testes/mqtt-local.js` (porta 8284). Em outro, rode `npm start`.
2. Abra <http://localhost:8280> para o mestre e <http://127.0.0.1:8280> para o jogador. Cada endereço tem as próprias fichas.
3. Em cada aba, abra o console do navegador (F12) e aponte a mesa para o servidor local. Se o Chrome não deixar colar, digite `allow pasting` e aperte Enter antes.

   ```js
   window.__forjaRede = { brokers: [{ url: 'ws://127.0.0.1:8284' }] };
   ```

4. Entre em **Mesa ao vivo** nas duas abas.

Para imitar uma rede ruim, ligue o servidor com `node testes/mqtt-local.js 8284 --perda 0.2 --atraso 300`: ele joga fora 20% dos recados e atrasa os outros em até 300 ms.

</details>

<details>
<summary>Testar a mesa do Claude sem o Claude</summary>

O arquivo `testes/sala-relay.js` imita a sala ao vivo do Claude num servidor local, só para testes.

1. Em um terminal, rode `node testes/sala-relay.js` (porta 8281). Em outro, rode `npm start`.
2. Abra <http://localhost:8280> para o mestre e <http://127.0.0.1:8280> para o jogador.
3. Em cada aba, abra o console do navegador (F12) e carregue a sala falsa (se o Chrome não deixar colar, digite `allow pasting` antes):

   ```js
   const s = document.createElement('script'); s.src = 'http://localhost:8281/sala-falsa.js'; document.head.appendChild(s);
   ```

4. Entre em **Mesa ao vivo** nas duas abas.

</details>

## Estrutura do projeto

```text
forja-herois/
├── index.html            a página do app
├── estilo.css            o visual (tema claro e escuro)
├── serve.js              servidor local opcional (npm start)
├── package.json          os comandos npm start e npm test
├── CONTAS.md             como ligar as contas com e-mail e senha
├── js/                   carregados nesta ordem pelo index.html
│   ├── regras.js         tabelas das regras: atributos, armas, armaduras, loja...
│   ├── origens.js        espécies, antecedentes, talentos e opções de classe
│   ├── classes.js        as 12 classes e 48 subclasses
│   ├── magias.js         as magias
│   ├── motor.js          o motor que calcula a ficha
│   ├── avisos.js         avisos de sinergia
│   ├── codigo.js         código da ficha (FORJA1)
│   ├── mesa.js           dados e contas do Painel do Mestre
│   ├── mapa.js           dados e contas dos mapas de batalha
│   ├── vivo.js           regras da mesa ao vivo
│   ├── ui.js             peças da interface e ícones
│   ├── nuvem-config.js   a configuração das contas (veja CONTAS.md)
│   ├── nuvem.js          contas com e-mail e senha, pelo Firebase
│   ├── armazem.js        onde as fichas, as mesas e os mapas ficam guardados
│   ├── comp.js           componentes usados em várias telas
│   ├── criar.js          assistente de criação
│   ├── nivel.js          subir de nível
│   ├── ficha.js          ficha pronta, lista, importar e exportar
│   ├── mestre.js         telas do Painel do Mestre
│   ├── mapaui.js         editor de mapas e o mapa na mesa ao vivo
│   ├── rede.js           mesa ao vivo fora do Claude: ligação direta e voz
│   ├── aovivo.js         tela da mesa ao vivo
│   ├── conta.js          tela da conta: entrar, criar conta, trocar a senha
│   └── app.js            início e navegação
├── testes/               testes automáticos (npm test) e servidores só para testes
├── imagens/              capturas de tela deste README
└── .github/workflows/    testes no GitHub Actions
```

## Regras e conteúdo

- Segue só as regras de 2024 (Livro do Jogador de 2024, a "5.5"), sem misturar com as de 2014.
- Os textos de magias, classes e talentos são resumos escritos com palavras próprias. Servem para consulta rápida e não substituem o livro.
- As listas de magias por classe seguem o livro de 2024 da melhor forma possível: confira com o mestre da mesa.
- Achou uma regra errada? Abra uma *issue* dizendo qual é e, se puder, a página do livro.

## Como contribuir

Sugestões e correções são bem-vindas: abra uma *issue* ou um *pull request*. Antes de enviar mudanças no código, rode `npm test` para ver se tudo continua passando.

## Créditos e licença

- **Código:** licença MIT (arquivo [`LICENSE`](LICENSE)). Ela vale para o código deste projeto, não para o material de D&D.
- **Fontes:** [Cinzel](https://fonts.google.com/specimen/Cinzel) e [Alegreya Sans](https://fonts.google.com/specimen/Alegreya+Sans), do Google Fonts, com a SIL Open Font License 1.1.
- **Ícones:** desenhados para este projeto.

Os dois avisos abaixo ficam em inglês porque é assim que a Wizards of the Coast pede que sejam escritos.

> This work includes material from the System Reference Document 5.2 (“SRD 5.2”) by Wizards of the Coast LLC, available at <https://www.dndbeyond.com/srd>. The SRD 5.2 is licensed under the Creative Commons Attribution 4.0 International License, available at <https://creativecommons.org/licenses/by/4.0/legalcode>.

> Forja de Heróis is unofficial Fan Content permitted under the [Fan Content Policy](https://company.wizards.com/en/legal/fancontentpolicy). Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.
