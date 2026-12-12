#!/usr/bin/env node
// QUAIS AÇÕES PUBLICADAS SUMIRAM DA LISTAGEM DO SIGAA?
//
//   node scripts/conferir-sumidas.js                 ensaio: diz o que faria
//   node scripts/conferir-sumidas.js --abrir-sigaa   lista no SIGAA e compara
//   node scripts/conferir-sumidas.js --listagem=arq  compara com listagem já salva
//
// Só lê: do SIGAA, a listagem "Buscar Ações" por ano e modalidade; da base, os
// códigos publicados. Não grava nada no banco nem no site. O resultado é a
// lista de ações que alguém com vínculo da PROEX precisa olhar na tela — a
// razão está em src/historico/sumidas.js. Depois de olhar:
//   · cancelada ou removida → scripts/corrigir-situacao.js
//   · válida, só invisível  → anotar em src/historico/situacoes-conferidas.json
//
// Rodar depois de cada coleta grande, e antes de fechar um relatório anual.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');
const { acharSumidas } = require('../src/historico/sumidas');

const args = process.argv.slice(2);
const opt = (n) => { const a = args.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : null; };
const PREFIXOS = ['CR', 'EV', 'PD', 'PG', 'PJ', 'PS'];
const SAIDA = path.join(__dirname, '..', 'data-privado', 'conferir-a-mao.json');

async function publicadas() {
  const c = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);
  const todas = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await c.from('bi_acoes').select('codigo, situacao, ano').range(de, de + 999);
    if (error) throw new Error(error.message);
    todas.push(...data);
    if (data.length < 1000) break;
  }
  return todas;
}

async function listarNoSigaa(anos) {
  const { login } = require('../src/automation/login');
  const trava = require('../src/automation/trava-sigaa');
  const nav = require('../src/historico/detalhamento-navegacao');
  const chave = await trava.adquirir('conferência de ações sumidas', { esperarMs: 0 });
  if (!chave.ok) { console.error(`SIGAA ocupado por outro robô ("${chave.ocupadaPor}"). Nada foi aberto.`); process.exit(2); }
  const codigos = new Set();
  let browser;
  try {
    const s = await login(); browser = s.browser;
    for (const ano of anos) {
      for (const pre of PREFIXOS) {
        await nav.abrirListagemComAcao(s.page, `${pre}001-${ano}`, 'listagem');
        const cs = await s.page.evaluate(() => [...document.querySelectorAll('tr')]
          .map((tr) => (tr.innerText.match(/\b[A-Z]{2}[0-9x]{3,4}-\d{4}\b/) || [])[0]).filter(Boolean));
        cs.forEach((c) => codigos.add(c));
        console.log(`  ${pre} ${ano}: ${cs.length}`);
      }
    }
  } finally {
    if (browser) await browser.close().catch(() => {});
    await trava.liberar();
  }
  return codigos;
}

(async () => {
  const pub = await publicadas();
  const anos = [...new Set(pub.map((a) => String(a.ano)).filter((a) => /^\d{4}$/.test(a)))].sort();
  let listadas;
  if (opt('listagem')) {
    const L = JSON.parse(fs.readFileSync(opt('listagem'), 'utf8'));
    listadas = new Set(Object.values(L).flatMap((x) => x.linhas.map((l) => l.c)));
  } else if (args.includes('--abrir-sigaa')) {
    listadas = await listarNoSigaa(anos);
  } else {
    console.log(`Ensaio: nada foi aberto. Compararia ${pub.length} ações da base com a listagem do SIGAA de ${anos[0]} a ${anos[anos.length - 1]} (${anos.length * PREFIXOS.length} buscas, só leitura).`);
    console.log('Para rodar, com o SIGAA livre:  node scripts/conferir-sumidas.js --abrir-sigaa');
    return;
  }
  const conferidas = require('../src/historico/situacoes-conferidas.json');
  const r = acharSumidas({ publicadas: pub, listadas, conferidas });
  console.log(`\nBase: ${pub.length} ações · listagem do SIGAA: ${listadas.size} códigos`);
  console.log(`Já conferidas na tela e sem mudança: ${r.jaConferidas.length}${r.jaConferidas.length ? ' (' + r.jaConferidas.join(', ') + ')' : ''}`);
  console.log(`A CONFERIR À MÃO: ${r.aConferir.length}${r.aConferir.length ? '\n  ' + r.aConferir.join('\n  ') : ''}`);
  fs.mkdirSync(path.dirname(SAIDA), { recursive: true });
  fs.writeFileSync(SAIDA, JSON.stringify({ em: new Date().toISOString(), ...r }, null, 2) + '\n');
  console.log(`\nLista guardada em data-privado/conferir-a-mao.json. Nada foi alterado na base nem no site.`);
})().catch((e) => { console.error('ERRO:', e.message); process.exit(1); });
