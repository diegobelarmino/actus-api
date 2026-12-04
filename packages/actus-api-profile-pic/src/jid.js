'use strict';

/**
 * Remove o sufixo de device (`:12`) e garante um JID utilizável.
 * `5511999999999` → `5511999999999@s.whatsapp.net`
 * `5511999999999:12@s.whatsapp.net` → `5511999999999@s.whatsapp.net`
 *
 * @param {string} input
 * @returns {string}
 */
function normalizeJid(input) {
  const raw = String(input || '').trim();
  if (!raw) return '';

  if (raw.includes('@')) {
    const at = raw.indexOf('@');
    const left = raw.slice(0, at).split(':')[0];
    const domain = raw.slice(at + 1);
    return `${left}@${domain}`;
  }

  const digits = raw.replace(/\D/g, '');
  return digits ? `${digits}@s.whatsapp.net` : '';
}

/** @param {string} jid */
function isLid(jid) {
  return String(jid || '').endsWith('@lid');
}

/** @param {string} jid */
function isGroup(jid) {
  return String(jid || '').endsWith('@g.us');
}

/** @param {string} jid */
function isPhoneJid(jid) {
  return String(jid || '').endsWith('@s.whatsapp.net');
}

/**
 * URLs da CDN do WhatsApp são assinadas, expiram e devolvem 403 quando
 * colocadas direto em um `<img src>`. Nunca persista/exponha essas URLs.
 *
 * @param {string} url
 * @returns {boolean}
 */
function isWhatsAppCdnUrl(url) {
  const v = String(url || '').toLowerCase();
  if (!v.startsWith('http://') && !v.startsWith('https://')) return false;
  return (
    v.includes('pps.whatsapp.net') ||
    v.includes('mmg.whatsapp.net') ||
    v.includes('whatsapp.net')
  );
}

module.exports = {
  normalizeJid,
  isLid,
  isGroup,
  isPhoneJid,
  isWhatsAppCdnUrl,
};
