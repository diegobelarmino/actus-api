'use strict';

/**
 * Erros de envio e a decisão de tentar de novo.
 *
 * A regra: erro de rede/instabilidade merece retry; erro de conteúdo ou de
 * autorização não — repetir só gasta tempo e pode piorar o bloqueio.
 */

class ErroDeEnvio extends Error {
  /**
   * @param {string} mensagem
   * @param {{ causa?: unknown, tentativas?: number, jid?: string }} [detalhes]
   */
  constructor(mensagem, detalhes = {}) {
    super(mensagem);
    this.name = 'ErroDeEnvio';
    this.causa = detalhes.causa;
    this.tentativas = detalhes.tentativas ?? 0;
    this.jid = detalhes.jid;
  }
}

const PADROES_PERMANENTES = [
  /not-authorized/i,
  /forbidden/i,
  /item-not-found/i,
  /not registered/i,
  /invalid (jid|number|phone)/i,
  /\b401\b/,
  /\b403\b/,
  /\b404\b/,
];

const PADROES_TRANSITORIOS = [
  /timed? ?out/i,
  /timeout/i,
  /ECONNRESET/,
  /ECONNREFUSED/,
  /EPIPE/,
  /ETIMEDOUT/,
  /socket (closed|not open|error)/i,
  /connection (closed|lost)/i,
  /stream error/i,
  /rate.?overlimit/i,
  /too many requests/i,
  /\b429\b/,
  /\b5\d\d\b/,
];

/**
 * `true` quando repetir o envio não tem chance de funcionar.
 * @param {unknown} erro
 * @returns {boolean}
 */
function ehPermanente(erro) {
  const texto = textoDoErro(erro);
  return PADROES_PERMANENTES.some((padrao) => padrao.test(texto));
}

/**
 * `true` quando vale tentar de novo.
 * Erro desconhecido conta como transitório: o padrão é tentar, não desistir.
 * @param {unknown} erro
 * @returns {boolean}
 */
function valeTentar(erro) {
  if (erro instanceof TypeError) return false;
  if (ehPermanente(erro)) return false;
  const texto = textoDoErro(erro);
  if (!texto) return true;
  return PADROES_TRANSITORIOS.some((padrao) => padrao.test(texto)) || !ehPermanente(erro);
}

/**
 * Extrai o texto útil de qualquer coisa jogada como erro.
 * @param {unknown} erro
 * @returns {string}
 */
function textoDoErro(erro) {
  if (!erro) return '';
  if (typeof erro === 'string') return erro;
  if (erro instanceof Error) {
    return `${erro.name}: ${erro.message} ${erro.code ?? ''}`.trim();
  }
  try {
    return JSON.stringify(erro);
  } catch {
    return String(erro);
  }
}

module.exports = { ErroDeEnvio, ehPermanente, valeTentar, textoDoErro };
