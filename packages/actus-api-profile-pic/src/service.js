'use strict';

const { normalizeJid } = require('./jid');
const { fetchProfilePictureUrl } = require('./fetch-url');
const { downloadImage } = require('./download');

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * @param {string} jid
 * @returns {string}
 */
function cacheName(jid) {
  return `${String(jid).replace(/[^\w.-]/g, '_')}`;
}

/**
 * Cria um serviço de foto de perfil com cache positivo e negativo.
 *
 * @param {{
 *   getSocket: () => any | Promise<any>,
 *   storage: import('./index').StorageAdapter,
 *   ttlMs?: number,
 *   download?: (url: string) => Promise<{ buffer: Buffer, contentType: string, extension: string }>,
 *   logger?: { warn?: Function, debug?: Function },
 *   now?: () => number
 * }} options
 * @returns {import('./index').ProfilePicService}
 */
function createProfilePicService(options = {}) {
  const { getSocket, storage } = options;
  if (typeof getSocket !== 'function') {
    throw new Error('createProfilePicService: informe { getSocket }');
  }
  if (!storage || typeof storage.put !== 'function' || typeof storage.get !== 'function') {
    throw new Error('createProfilePicService: informe um { storage } válido');
  }

  const ttlMs = Number(options.ttlMs) > 0 ? Number(options.ttlMs) : DEFAULT_TTL_MS;
  const download = options.download || downloadImage;
  const logger = options.logger || console;
  const now = options.now || Date.now;

  /** @type {Map<string, { key?: string, contentType?: string, checkedAt: number, absent: boolean }>} */
  const entries = new Map();

  /**
   * @param {string} rawJid
   * @param {{ force?: boolean }} [getOptions]
   * @returns {Promise<import('./index').ProfilePicResult | null>}
   */
  async function get(rawJid, getOptions = {}) {
    const jid = normalizeJid(rawJid);
    if (!jid) return null;

    const entry = entries.get(jid);
    const fresh = !getOptions.force && entry && now() - entry.checkedAt < ttlMs;

    if (fresh) {
      if (entry.absent) return null;
      if (entry.key && (await storage.has(entry.key))) {
        const object = await storage.get(entry.key);
        if (object) {
          return {
            jid,
            url: storage.publicUrl(entry.key),
            buffer: object.buffer,
            contentType: object.contentType || entry.contentType,
            cached: true,
          };
        }
      }
    }

    const socket = await getSocket();
    const cdnUrl = await fetchProfilePictureUrl(socket, jid);

    if (!cdnUrl) {
      entries.set(jid, { checkedAt: now(), absent: true });
      return null;
    }

    try {
      const image = await download(cdnUrl);
      const key = `${cacheName(jid)}.${image.extension}`;

      await storage.put(key, image.buffer, { contentType: image.contentType });
      entries.set(jid, {
        key,
        contentType: image.contentType,
        checkedAt: now(),
        absent: false,
      });

      return {
        jid,
        url: storage.publicUrl(key),
        buffer: image.buffer,
        contentType: image.contentType,
        cached: false,
      };
    } catch (error) {
      // Não grava "ausente": falha de download deve ser tentada de novo.
      if (typeof logger.warn === 'function') {
        logger.warn(`[baileys-profile-pic] download falhou para ${jid}:`, error.message);
      }
      return null;
    }
  }

  /**
   * @param {string} rawJid
   */
  function invalidate(rawJid) {
    entries.delete(normalizeJid(rawJid));
  }

  /**
   * Remove o cache (memória + storage) de um contato.
   * @param {string} rawJid
   */
  async function remove(rawJid) {
    const jid = normalizeJid(rawJid);
    const entry = entries.get(jid);
    entries.delete(jid);
    if (entry && entry.key && typeof storage.delete === 'function') {
      await storage.delete(entry.key);
    }
  }

  return { get, invalidate, remove, ttlMs };
}

module.exports = { createProfilePicService, DEFAULT_TTL_MS };
