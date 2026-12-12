// Ações publicadas que sumiram da listagem do SIGAA (src/historico/sumidas.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { acharSumidas } = require('../src/historico/sumidas');

const pub = [
  { codigo: 'EV001-2025', situacao: 'CONCLUÍDA' },
  { codigo: 'PJ002-2024', situacao: 'EM EXECUÇÃO' },
  { codigo: 'PJ003-2024', situacao: 'EM EXECUÇÃO' },
  { codigo: 'CR004-2024', situacao: 'CANCELADO' },
  { codigo: 'PSxxx-2024', situacao: 'EM EXECUÇÃO' },
  { codigo: 'EV108-2021', situacao: 'CONCLUÍDA' },
];

test('publicada que não está na listagem vai para conferência', () => {
  const r = acharSumidas({ publicadas: pub, listadas: ['EV001-2025', 'PJ002-2024', 'EV108-2021'] });
  assert.deepEqual(r.aConferir, ['PJ003-2024']);
});

test('cancelada e código provisório não entram: nunca estiveram no painel', () => {
  const r = acharSumidas({ publicadas: pub, listadas: [] });
  assert.ok(!r.aConferir.includes('CR004-2024'));
  assert.ok(!r.aConferir.includes('PSxxx-2024'));
});

test('a que uma pessoa já viu na tela sai da lista enquanto a base disser o mesmo', () => {
  const conferidas = [{ codigo: 'EV108-2021', para: 'CONCLUÍDA' }];
  const r = acharSumidas({ publicadas: pub, listadas: ['EV001-2025', 'PJ002-2024', 'PJ003-2024'], conferidas });
  assert.deepEqual(r.aConferir, []);
  assert.deepEqual(r.jaConferidas, ['EV108-2021']);
});

test('se a base mudou depois da conferência, ela volta para a lista', () => {
  const conferidas = [{ codigo: 'PJ003-2024', para: 'CANCELADO' }];
  const r = acharSumidas({ publicadas: pub, listadas: ['EV001-2025', 'PJ002-2024', 'EV108-2021'], conferidas });
  assert.deepEqual(r.aConferir, ['PJ003-2024']);
});

test('o registro de conferências é uma lista com código, situação e data', () => {
  const reg = require('../src/historico/situacoes-conferidas.json');
  assert.ok(Array.isArray(reg) && reg.length >= 3);
  for (const r of reg) {
    assert.match(r.codigo, /^[A-Z]{2}\d{3,4}-\d{4}$/);
    assert.ok(r.para && r.motivo);
    assert.match(r.em, /^\d{4}-\d{2}-\d{2}$/);
  }
});
