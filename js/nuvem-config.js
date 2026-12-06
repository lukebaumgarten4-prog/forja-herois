/* Forja de Heróis — contas com e-mail e senha (só fora do Claude; dentro do Claude vale a conta do Claude).
   Para ligar as contas no seu site, crie um projeto grátis no Firebase e cole aqui os dois valores dele.
   O passo a passo está em CONTAS.md (uns 10 minutos). Com os campos vazios, o site funciona como sempre:
   tudo fica guardado só no navegador de cada pessoa.

   A apiKey do Firebase não é segredo (ela vai para o navegador de todo mundo de qualquer jeito); quem
   protege as fichas de cada pessoa são as regras do banco, que também estão em CONTAS.md. */
window.FORJA_NUVEM = window.FORJA_NUVEM || {
  /* Firebase > Configurações do projeto > Geral > "Chave de API da Web", algo como 'AIzaSyD...' */
  apiKey: '',
  /* Firebase > Realtime Database > o endereço no topo, algo como 'https://forja-1234-default-rtdb.firebaseio.com' */
  databaseURL: ''
};
