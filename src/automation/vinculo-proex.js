// A ESCOLHA DO VÍNCULO "PRÓ-REITORIA DE EXTENSÃO".
//
// O SSO às vezes deixa a sessão sem vínculo escolhido. Nesse estado o SIGAA
// serve um "Buscar Ações" REDUZIDO: 21 filtros em vez de 33, sem o filtro de
// Situação — e, o que só se soube em 12/12/2026, sem as ações canceladas,
// removidas e algumas concluídas. A busca pelo código delas responde "não
// foram encontrados resultados", igual a uma ação que não existe.
//
// A descoberta já escolhia o vínculo desde 25/08/2026. A leitura das fichas
// não: por isso três projetos cancelados depois de coletados ficaram
// publicados como "em execução" (o robô não conseguia relê-los) e duas ações
// concluídas não puderam ser capturadas para a validação por amostra.
//
// A trilha no alto da tela mostra "PRÓ-REITORIA DE EXTENSÃO" nos dois estados,
// então não serve de sinal. O sinal é o próprio formulário: o filtro de
// Situação só existe no completo.

const URL_VINCULOS = 'https://sigaa.ufra.edu.br/sigaa/vinculos.jsf';
const RE_PROEX = /PR[ÓO].?REITORIA\s+DE\s+EXTENS[ÃA]O/i;
const FILTRO_SITUACAO = 'input[name="formBuscaAtividade:selectBuscaSituacaoAtividade"]';

async function selecionarVinculoPROEX(page, log = () => {}) {
  await page.goto(URL_VINCULOS, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(600);
  // Remove o overlay de cookies, que pode cobrir os links de vínculo.
  await page.evaluate(() => {
    const d = document.getElementById('sigaa-cookie-consent');
    if (d) { try { d.close(); } catch (e) { /* noop */ } d.remove(); }
  }).catch(() => {});
  const link = page.locator('a[href*="escolhaVinculo"]').filter({ hasText: RE_PROEX }).first();
  if (await link.count().catch(() => 0)) {
    await link.click({ timeout: 20000 }).catch(() => {});
    await page.waitForLoadState('domcontentloaded', { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(800);
    log('Vínculo PRÓ-REITORIA DE EXTENSÃO selecionado.');
    return true;
  }
  log('Aviso: link do vínculo PROEX não encontrado em vinculos.jsf (seguindo assim mesmo).');
  return false;
}

// O formulário de busca que está na tela é o completo?
async function buscaEstaCompleta(page) {
  return (await page.locator(FILTRO_SITUACAO).count().catch(() => 0)) > 0;
}

module.exports = { selecionarVinculoPROEX, buscaEstaCompleta, FILTRO_SITUACAO, RE_PROEX };
