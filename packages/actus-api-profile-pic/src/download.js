'use strict';

const DEFAULT_TIMEOUT_MS = 15000;
const DEFAULT_MAX_BYTES = 8 * 1024 * 1024;

const DEFAULT_HEADERS = {
  // A CDN do WhatsApp costuma recusar User-Agent de cliente não-browser.
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  Accept: 'image/*,*/*;q=0.8',
};

/**
 * @param {string} contentType
 * @returns {string}
 */
function extensionFor(contentType) {
  const ct = String(contentType || '').toLowerCase();
  if (ct.includes('png')) return 'png';
  if (ct.includes('webp')) return 'webp';
  if (ct.includes('gif')) return 'gif';
  if (ct.includes('avif')) return 'avif';
  return 'jpg';
}

/**
 * Baixa uma imagem validando status, content-type e tamanho.
 *
 * @param {string} url
 * @param {{
 *   fetchImpl?: typeof fetch,
 *   timeoutMs?: number,
 *   maxBytes?: number,
 *   headers?: Record<string, string>
 * }} [options]
 * @returns {Promise<{ buffer: Buffer, contentType: string, extension: string }>}
 */
async function downloadImage(url, options = {}) {
  if (!url || !/^https?:\/\//i.test(String(url))) {
    throw new Error('URL de imagem inválida');
  }

  const fetchImpl = options.fetchImpl || globalThis.fetch;
  if (typeof fetchImpl !== 'function') {
    throw new Error('fetch não disponível; use Node >= 18 ou passe fetchImpl');
  }

  const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : DEFAULT_TIMEOUT_MS;
  const maxBytes = Number(options.maxBytes) > 0 ? Number(options.maxBytes) : DEFAULT_MAX_BYTES;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: { ...DEFAULT_HEADERS, ...(options.headers || {}) },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const contentType = String(response.headers.get('content-type') || '')
      .split(';')[0]
      .trim()
      .toLowerCase();

    if (contentType && !contentType.startsWith('image/')) {
      throw new Error(`content-type inesperado: ${contentType}`);
    }

    const declaredLength = Number(response.headers.get('content-length') || 0);
    if (declaredLength > maxBytes) {
      throw new Error(`imagem grande demais (${declaredLength} bytes)`);
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length === 0) {
      throw new Error('download retornou vazio');
    }
    if (buffer.length > maxBytes) {
      throw new Error(`imagem grande demais (${buffer.length} bytes)`);
    }

    const finalType = contentType || 'image/jpeg';
    return { buffer, contentType: finalType, extension: extensionFor(finalType) };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { downloadImage, extensionFor, DEFAULT_MAX_BYTES };
