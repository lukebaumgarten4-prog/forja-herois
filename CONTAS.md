# Contas com e-mail e senha

Sem configurar nada, a Forja de Heróis funciona como sempre: cada pessoa guarda as fichas no próprio navegador.

Com as contas ligadas, aparece o botão **Entrar** no topo do site. Quem cria uma conta guarda nela as fichas, as campanhas e os mapas, e encontra tudo em qualquer aparelho em que entrar com o mesmo e-mail e a mesma senha.

As contas usam o [Firebase](https://firebase.google.com), do Google, no plano gratuito (Spark). A configuração é feita uma vez só, leva uns 10 minutos e termina com dois valores colados no arquivo `js/nuvem-config.js`.

> [!NOTE]
> **Dentro do Claude** o app não usa estas contas. Lá vale a conta do Claude de cada pessoa, que já guarda as fichas, as campanhas e os mapas.

O Firebase pode estar em português ou em inglês, conforme a conta do Google. Por isso os nomes dos botões aparecem aqui nas duas línguas.

## 1. Criar o projeto

1. Entre em <https://console.firebase.google.com> com uma conta do Google.
2. Clique em **Criar um projeto** (*Create a project*), dê um nome (por exemplo, `forja-herois`) e siga as telas. O Google Analytics não é necessário: pode desligar.

## 2. Ligar o login com e-mail e senha

1. No menu da esquerda, abra **Security › Authentication**. Se aparecer, clique em **Vamos começar** (*Get started*).
2. Na aba **Método de login** (*Sign-in method*), escolha **E-mail/senha** (*Email/Password*).
3. Ligue a primeira chave. A segunda, de login por link no e-mail, não precisa.
4. Clique em **Salvar** (*Save*).

## 3. Criar o banco e colar as regras

1. No menu da esquerda, abra **Databases & Storage › Realtime Database** e clique em **Criar banco de dados** (*Create database*).
2. Escolha o local (qualquer um serve) e o **modo bloqueado** (*Locked mode*). Conclua.
3. Na aba **Regras** (*Rules*), apague o que estiver lá e cole este texto:

   ```json
   {
     "rules": {
       "contas": {
         "$uid": {
           ".read": "auth != null && auth.uid === $uid",
           ".write": "auth != null && auth.uid === $uid"
         }
       }
     }
   }
   ```

4. Clique em **Publicar** (*Publish*).

Essas regras deixam cada pessoa ler e gravar só a própria pasta (`contas/<código da pessoa>`). O resto do banco fica fechado.

5. Na aba **Dados** (*Data*), copie o endereço que aparece no topo. Ele é parecido com um destes:
   - `https://forja-herois-1234-default-rtdb.firebaseio.com`, se o banco ficou nos Estados Unidos;
   - `https://forja-herois-1234-default-rtdb.europe-west1.firebasedatabase.app`, se ficou em outro lugar.

## 4. Pegar a chave do projeto

1. Clique na engrenagem ao lado de **Visão geral do projeto** (*Project Overview*) e depois em **Configurações do projeto** (*Project settings*).
2. Na aba **Geral** (*General*), copie a **Chave de API da Web** (*Web API Key*). Ela começa com `AIza`.

Se a chave não aparecer, desça até **Seus apps** (*Your apps*) e clique no ícone `</>` para registrar um app da Web. Basta um apelido, sem o Hosting. Depois copie o valor de `apiKey` que aparece na configuração.

## 5. Colar os dois valores no site

Abra o arquivo `js/nuvem-config.js` e preencha os dois campos:

```js
window.FORJA_NUVEM = window.FORJA_NUVEM || {
  apiKey: 'AIza...a chave do passo 4...',
  databaseURL: 'https://forja-herois-1234-default-rtdb.firebaseio.com'
};
```

- **Se o projeto ainda não está no GitHub:** edite o arquivo no computador antes de enviar.
- **Se já está no GitHub:**
  1. Abra o arquivo no site do repositório e clique no lápis (**Edit this file**).
  2. Cole os valores e clique em **Commit changes**.

  O site do GitHub Pages se atualiza em um ou dois minutos.

## 6. Conferir

1. Abra o site e clique em **Entrar**, no topo, ao lado do botão de tema.
2. Na aba **Criar conta**, use um e-mail e uma senha de pelo menos 8 caracteres.
3. No Firebase, a conta aparece em **Authentication › Usuários** (*Users*). As fichas dela aparecem em **Realtime Database › Dados**, dentro de `contas`.
4. Entre com a mesma conta em outro aparelho. As fichas, as campanhas e os mapas aparecem lá também.

## Como as contas funcionam

- **Fichas que já estavam no navegador.** Quem entra num navegador que já tinha fichas feitas sem conta recebe a pergunta "Levar o que está neste navegador para a conta?".
- **Sem internet.** O site guarda uma cópia no aparelho, então dá para continuar mexendo. O que mudou sobe para a conta quando a conexão volta.
- **Esqueci a senha.** O Firebase manda, em português, um link para criar uma senha nova. O e-mail vem de `noreply@<seu-projeto>.firebaseapp.com` e às vezes cai no spam. Se ele chegar em inglês, troque o idioma em **Authentication › Modelos** (*Templates*).
- **Trocar a senha.** A troca encerra a sessão nos outros aparelhos. Lá, é só entrar de novo com a senha nova: nada do que estava neles se perde.
- **Apagar a conta.** O botão fica na tela da conta e pede a senha. Ele tira a conta e tudo o que estava nela do Firebase.
- **Privacidade.** Cada pessoa só lê a própria pasta. Mas o dono do projeto no Firebase consegue ver os dados de todo mundo pelo painel do Firebase. Se o site for usado por um grupo, vale avisar o grupo.

## Perguntas

**A chave fica pública no GitHub. Tem problema?**
Não. A chave do Firebase só identifica o projeto, e a [documentação do Firebase](https://firebase.google.com/docs/projects/api-keys) diz que ela pode ficar no código. O que protege os dados são as regras do passo 3. Se o Google ou o GitHub mandarem um aviso de "chave exposta", é por causa dela.

**Quanto custa?**
O plano Spark é gratuito e não pede cartão de crédito. Ele basta para um grupo de amigos. Os limites estão em <https://firebase.google.com/pricing>.

**E se os campos ficarem vazios?**
O site funciona como antes, sem o botão **Entrar**, e cada navegador guarda as próprias fichas.

**Posso usar o mesmo projeto em mais de um endereço?**
Pode. O mesmo `js/nuvem-config.js` vale para o GitHub Pages, para o `index.html` aberto direto e para o servidor local. A mesma conta funciona em todos.

<details>
<summary>Testar as contas sem um projeto de verdade (para quem programa)</summary>

O arquivo `testes/firebase-falso.js` imita o pedaço do Firebase que o app usa, com as mesmas regras do passo 3, tudo na memória. O `npm test` já o usa nos testes das contas (`testes/nuvem.test.js`).

Para testar no navegador:

1. Em um terminal, rode `node testes/firebase-falso.js 8302`. Em outro, rode `npm start`.
2. Só no seu computador, sem enviar para o GitHub, troque o conteúdo de `js/nuvem-config.js` pela linha que o primeiro terminal mostra:

   ```js
   window.FORJA_NUVEM = {"apiKey":"chave-de-teste-123","databaseURL":"http://127.0.0.1:8302","authURL":"http://127.0.0.1:8302/v1/accounts:","tokenURL":"http://127.0.0.1:8302/v1/token"};
   ```

3. Abra <http://localhost:8280> e <http://127.0.0.1:8280>. Cada endereço faz o papel de um aparelho.

Os campos `authURL` e `tokenURL` só valem para endereços do próprio computador. Num site publicado, o app sempre fala com o Firebase de verdade.

</details>
