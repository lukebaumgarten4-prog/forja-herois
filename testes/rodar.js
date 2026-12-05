/* Roda todos os testes da pasta testes/ (os arquivos *.test.js), um de cada vez, e mostra um resumo.
   Uso, dentro da pasta forja-herois:   npm test     (ou: node testes/rodar.js)
   Sai com código 1 se algum teste falhar: é isso que deixa o GitHub Actions vermelho. */
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');

const LIMITE_MS = 120000; /* um teste travado não segura o GitHub Actions para sempre */
const arquivos = fs.readdirSync(__dirname).filter(f => f.endsWith('.test.js')).sort();
if (!arquivos.length) {
  console.error('Nenhum arquivo *.test.js encontrado em ' + __dirname);
  process.exit(1);
}

const resultados = [];
for (const arq of arquivos) {
  console.log('\n=== ' + arq + ' ===');
  const inicio = Date.now();
  const r = spawnSync(process.execPath, [path.join(__dirname, arq)], { stdio: 'inherit', cwd: path.join(__dirname, '..'), timeout: LIMITE_MS });
  const ok = r.status === 0 && !r.error && !r.signal;
  const motivo = r.error ? r.error.message : r.signal ? 'parou por ' + r.signal + ' (passou de ' + LIMITE_MS / 1000 + ' s?)' : 'código de saída ' + r.status;
  resultados.push({ arq, ok, ms: Date.now() - inicio, motivo });
}

console.log('\nResumo:');
for (const r of resultados) console.log('  ' + (r.ok ? 'ok    ' : 'FALHOU') + '  ' + r.arq + '  (' + r.ms + ' ms)' + (r.ok ? '' : '  -> ' + r.motivo));
const falhas = resultados.filter(r => !r.ok).length;
console.log(falhas
  ? '\n' + falhas + ' de ' + resultados.length + ' arquivo(s) de teste falharam.'
  : '\nTodos os ' + resultados.length + ' arquivos de teste passaram.');
process.exitCode = falhas ? 1 : 0;
