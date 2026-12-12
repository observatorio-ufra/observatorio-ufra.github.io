// AÇÕES PUBLICADAS QUE SUMIRAM DA LISTAGEM DO SIGAA.
//
// O SIGAA não mostra à conta do robô as ações canceladas ou removidas. Uma
// ação coletada quando estava ativa e cancelada depois desaparece da busca, o
// robô nunca mais a relê, e o registro antigo continua publicado. Não dá para
// corrigir isso sozinho: quem some pode ter sido cancelada (deve sair do ar)
// ou ser uma ação válida que o SIGAA esconde por outro motivo (deve ficar).
// Só uma pessoa com vínculo da PROEX, olhando a tela, distingue as duas.
//
// Então a regra é de AVISO: toda ação publicada que não está na listagem entra
// numa lista de "conferir à mão". As que já foram conferidas
// (situacoes-conferidas.json) saem da lista enquanto a conferência valer.

const { ehCodigoProvisorio } = require('./tipos-acao');

// Mesma regra do painel: só conta como publicada a concluída ou em execução.
function estaPublicada(situacao) {
  if (situacao === null || situacao === undefined || String(situacao).trim() === '') return true;
  return /^(CONCLU[IÍ]DA|EM EXECU[CÇ][AÃ]O)$/i.test(String(situacao).trim());
}

// publicadas: [{ codigo, situacao }] · listadas: códigos que a busca devolveu
// conferidas: [{ codigo, para }] — o que uma pessoa já viu na tela
function acharSumidas({ publicadas, listadas, conferidas = [] }) {
  const naTela = listadas instanceof Set ? listadas : new Set(listadas);
  const vista = new Map(conferidas.map((c) => [c.codigo, c.para]));
  const aConferir = [];
  const jaConferidas = [];
  for (const a of publicadas) {
    if (!a.codigo || ehCodigoProvisorio(a.codigo)) continue;
    if (!estaPublicada(a.situacao)) continue;
    if (naTela.has(a.codigo)) continue;
    // Conferida e a base ainda diz o que a pessoa viu: não precisa olhar de novo.
    if (vista.has(a.codigo) && vista.get(a.codigo) === a.situacao) jaConferidas.push(a.codigo);
    else aConferir.push(a.codigo);
  }
  return { aConferir: aConferir.sort(), jaConferidas: jaConferidas.sort() };
}

module.exports = { acharSumidas, estaPublicada };
