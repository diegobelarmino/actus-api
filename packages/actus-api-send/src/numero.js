'use strict';

/**
 * Normalização de números e JIDs.
 *
 * O WhatsApp aceita `5511999999999@s.whatsapp.net`. Número solto, com máscara ou
 * com `+` é o que chega do formulário, do CSV e do banco — e é aí que o envio
 * falha silenciosamente. Aqui a conversão é explícita e testável.
 */

const SUFIXO_USUARIO = '@s.whatsapp.net';
const SUFIXO_GRUPO = '@g.us';

/**
 * Remove tudo que não é dígito.
 * @param {string} bruto
 * @returns {string}
 */
function apenasDigitos(bruto) {
  return String(bruto ?? '').replace(/\D/g, '');
}

/**
 * Converte um número para JID do WhatsApp.
 *
 * - `+55 (11) 99999-9999` → `5511999999999@s.whatsapp.net`
 * - `5511999999999@s.whatsapp.net` → devolve igual
 * - `120363000000000000@g.us` → devolve igual (grupo)
 *
 * @param {string} numero
 * @param {{ pais?: string, sufixo?: string }} [opcoes]
 * @returns {string}
 * @throws {TypeError} quando não há dígitos suficientes para um número válido
 */
function paraJid(numero, opcoes = {}) {
  const bruto = String(numero ?? '').trim();
  if (!bruto) {
    throw new TypeError('Número vazio.');
  }
  if (bruto.includes('@')) {
    return bruto;
  }

  const pais = apenasDigitos(opcoes.pais ?? '55');
  const digitos = apenasDigitos(bruto);
  if (digitos.length < 10) {
    throw new TypeError(`Número inválido: ${bruto}`);
  }

  const jaTemPais = digitos.startsWith(pais) && digitos.length >= pais.length + 10;
  const completo = jaTemPais ? digitos : `${pais}${digitos}`;

  return `${completo}${opcoes.sufixo ?? SUFIXO_USUARIO}`;
}

/**
 * `true` quando o JID representa um grupo.
 * @param {string} jid
 * @returns {boolean}
 */
function ehGrupo(jid) {
  return String(jid ?? '').endsWith(SUFIXO_GRUPO);
}

/**
 * Devolve apenas o número (sem sufixo) de um JID.
 * @param {string} jid
 * @returns {string}
 */
function numeroDe(jid) {
  return String(jid ?? '').split('@')[0];
}

module.exports = { paraJid, ehGrupo, numeroDe, apenasDigitos, SUFIXO_USUARIO, SUFIXO_GRUPO };
