'use strict';

const { normalizeJid, isLid, isGroup } = require('./jid');

const PRIVACY_CODES = new Set([401, 403, 404]);

/**
 * @param {unknown} error
 * @returns {boolean}
 */
function isNoPhotoError(error) {
  const code =
    Number(error && error.output && error.output.statusCode) ||
    Number(error && error.statusCode) ||
    Number(error && error.status) ||
    0;
  if (PRIVACY_CODES.has(code)) return true;

  const message = String((error && error.message) || '').toLowerCase();
  return (
    message.includes('item-not-found') ||
    message.includes('not found') ||
    message.includes('unauthorized') ||
    message.includes('forbidden')
  );
}

/**
 * A query de foto do WhatsApp só responde para JIDs de telefone (PN).
 * Quando o contato chega como `@lid`, resolvemos pelo store do Baileys.
 *
 * @param {any} sock
 * @param {string} jid
 * @returns {Promise<string>}
 */
async function resolveLidToPn(sock, jid) {
  if (!isLid(jid)) return jid;

  const store = sock && sock.signalRepository && sock.signalRepository.lidMapping;
  if (store && typeof store.getPNForLID === 'function') {
    try {
      const pn = await store.getPNForLID(jid);
      if (pn) return normalizeJid(pn);
    } catch (_e) {
      // sem mapping: segue com @lid (o Baileys pode responder null)
    }
  }

  return jid;
}

/**
 * Busca a URL (CDN) da foto de perfil.
 *
 * Retorna `null` quando o contato não tem foto ou esconde a foto — isso é
 * normal, não é erro. Erros de rede/timeout são propagados.
 *
 * @param {any} sock socket Baileys conectado
 * @param {string} jid
 * @param {{
 *   type?: 'image' | 'preview',
 *   timeoutMs?: number,
 *   resolveLid?: boolean
 * }} [options]
 * @returns {Promise<string | null>}
 */
async function fetchProfilePictureUrl(sock, jid, options = {}) {
  if (!sock || typeof sock.profilePictureUrl !== 'function') {
    throw new TypeError('sock inválido: esperado um socket Baileys conectado');
  }

  const normalized = normalizeJid(jid);
  if (!normalized) return null;
  if (isGroup(normalized) && options.groups === false) return null;

  const target =
    options.resolveLid === false ? normalized : await resolveLidToPn(sock, normalized);

  const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : 8000;
  const type = options.type === 'preview' ? 'preview' : 'image';

  try {
    const url = await sock.profilePictureUrl(target, type, timeoutMs);
    return url || null;
  } catch (error) {
    if (isNoPhotoError(error)) return null;
    throw error;
  }
}

module.exports = { fetchProfilePictureUrl, resolveLidToPn, isNoPhotoError };
