#!/usr/bin/env node
// CORRIGE À MÃO A SITUAÇÃO DE UMA AÇÃO QUE O ROBÔ NÃO CONSEGUE MAIS RELER.
//
//   node scripts/corrigir-situacao.js --situacao=CANCELADO --motivo="..." PJ078-2022 PJ062-2024
//   (sem --gravar é ensaio: mostra o que mudaria e não toca em nada)
//
// POR QUE ELE EXISTE. O SIGAA não mostra à conta do robô as ações canceladas
// ou removidas. Uma ação coletada quando estava em execução e cancelada depois
// some da busca, o robô nunca mais a relê, e o registro antigo fica publicado
// como "em execução". Em 12/12/2026 eram três projetos nessa condição, achados
// por comparação com a listagem (scripts/conferir-sumidas.js) e confirmados na
// tela do SIGAA por uma pessoa com vínculo da PROEX.
//
// O QUE ELE FAZ. Grava a situação conferida em `acoes_historicas` (na coluna e
// dentro de `detalhes`, que é de onde a tabela do painel a lê) e em `bi_acoes`.
// Cada correção fica registrada em src/historico/situacoes-conferidas.json,
// com data, motivo e a situação anterior: a correção manual tem de poder ser
// refeita e desfeita por quem não estava aqui.
//
// O QUE ELE NÃO FAZ. Não abre o SIGAA e não republica o site: a ação sai do ar
// na publicação seguinte (botão "Publicar agora" da área restrita, ou o fim da
// próxima coleta).
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

const REGISTRO = path.join(__dirname, '..', 'src', 'historico', 'situacoes-conferidas.json');
const args = process.argv.slice(2);
const opt = (n) => { const a = args.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : null; };
const gravar = args.includes('--gravar');
const situacao = opt('situacao');
const motivo = opt('motivo');
const codigos = args.filter((a) => !a.startsWith('--'));

if (!situacao || !motivo || !codigos.length) {
  console.error('Uso: node scripts/corrigir-situacao.js --situacao=CANCELADO --motivo="..." [--gravar] CODIGO [CODIGO...]');
  process.exit(1);
}

(async () => {
  const c = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);
  const { data, error } = await c.from('acoes_historicas').select('codigo, situacao, detalhes').in('codigo', codigos);
  if (error) throw new Error(error.message);
  const bir = await c.from('bi_acoes').select('codigo, situacao').in('codigo', codigos);
  if (bir.error) throw new Error(bir.error.message);
  const bi = bir.data;
  const registro = fs.existsSync(REGISTRO) ? JSON.parse(fs.readFileSync(REGISTRO, 'utf8')) : [];
  for (const cod of codigos) {
    const linha = data.find((d) => d.codigo === cod);
    if (!linha) { console.log(`${cod}: não está na base, nada a fazer`); continue; }
    const antes = (linha.detalhes && linha.detalhes.situacao) || linha.situacao || null;
    // As DUAS tabelas são conferidas em separado: a ficha pode já estar certa e
    // a tabela do painel continuar com a situação antiga (foi o caso de
    // PJ085-2026 e PS022-2026 em 14/12/2026). Sair cedo olhando só a primeira
    // deixava o painel desatualizado sem avisar ninguém.
    const noPainel = (bi.find((x) => x.codigo === cod) || {}).situacao;
    const precisaHist = antes !== situacao;
    const precisaBi = noPainel !== undefined && noPainel !== situacao;
    if (!precisaHist && !precisaBi) { console.log(`${cod}: já está como ${situacao} nas duas tabelas`); continue; }
    console.log(`${cod}: coleta ${antes} | painel ${noPainel} → ${situacao}${gravar ? '' : '  (ensaio)'}`);
    if (!gravar) continue;
    const detalhes = linha.detalhes ? { ...linha.detalhes, situacao } : linha.detalhes;
    const u1 = await c.from('acoes_historicas').update({ situacao, detalhes }).eq('codigo', cod);
    if (u1.error) throw new Error(`${cod} (acoes_historicas): ${u1.error.message}`);
    const u2 = await c.from('bi_acoes').update({ situacao }).eq('codigo', cod);
    if (u2.error) throw new Error(`${cod} (bi_acoes): ${u2.error.message}`);
    registro.push({ codigo: cod, de: antes, para: situacao, em: new Date().toISOString().slice(0, 10), motivo });
  }
  if (gravar) fs.writeFileSync(REGISTRO, JSON.stringify(registro, null, 2) + '\n');
  if (!gravar) console.log('\nEnsaio: nada foi gravado. Para gravar, repita com --gravar.');
})().catch((e) => { console.error('ERRO:', e.message); process.exit(1); });
