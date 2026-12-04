'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const fsp = require('node:fs/promises');

const {
  normalizeJid,
  isLid,
  isGroup,
  isWhatsAppCdnUrl,
  downloadImage,
  createMemoryStorage,
  createLocalStorage,
  fetchProfilePictureUrl,
} = require('../src');

test('normalizeJid remove device suffix e completa o domínio', () => {
  assert.equal(normalizeJid('5511999999999'), '5511999999999@s.whatsapp.net');
  assert.equal(normalizeJid('5511999999999:12@s.whatsapp.net'), '5511999999999@s.whatsapp.net');
  assert.equal(normalizeJid('123456:4@lid'), '123456@lid');
  assert.equal(normalizeJid(''), '');
  assert.equal(normalizeJid('abc'), '');
});

test('helpers de JID', () => {
  assert.equal(isLid('123@lid'), true);
  assert.equal(isLid('123@s.whatsapp.net'), false);
  assert.equal(isGroup('123@g.us'), true);
});

test('isWhatsAppCdnUrl detecta pps/mmg', () => {
  assert.equal(isWhatsAppCdnUrl('https://pps.whatsapp.net/v/t61/x.jpg'), true);
  assert.equal(isWhatsAppCdnUrl('https://mmg.whatsapp.net/x'), true);
  assert.equal(isWhatsAppCdnUrl('https://example.com/x.jpg'), false);
  assert.equal(isWhatsAppCdnUrl('/uploads/profile_pics/x.jpg'), false);
});

test('downloadImage valida content-type e tamanho', async () => {
  const png = Buffer.from('89504e470d0a1a0a', 'hex');

  const okFetch = async () =>
    new Response(png, { status: 200, headers: { 'content-type': 'image/png' } });
  const result = await downloadImage('https://cdn/x', { fetchImpl: okFetch });
  assert.equal(result.extension, 'png');
  assert.equal(result.contentType, 'image/png');

  const htmlFetch = async () =>
    new Response('<html>403</html>', { status: 200, headers: { 'content-type': 'text/html' } });
  await assert.rejects(
    () => downloadImage('https://cdn/x', { fetchImpl: htmlFetch }),
    /content-type/
  );

  const notFound = async () => new Response('', { status: 403 });
  await assert.rejects(() => downloadImage('https://cdn/x', { fetchImpl: notFound }), /HTTP 403/);
});

test('storage em memória é isolado por chave', async () => {
  const storage = createMemoryStorage();
  assert.equal(await storage.has('a.jpg'), false);
  await storage.put('a.jpg', Buffer.from('x'), { contentType: 'image/jpeg' });
  assert.equal(await storage.has('a.jpg'), true);
  const obj = await storage.get('a.jpg');
  assert.equal(obj.buffer.toString(), 'x');
  await storage.delete('a.jpg');
  assert.equal(await storage.has('a.jpg'), false);
});

test('storage local grava e lê do diretório', async () => {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'bpp-'));
  const storage = createLocalStorage({ dir, publicPath: '/uploads/profile_pics' });
  await storage.put('foto.jpg', Buffer.from('abc'), { contentType: 'image/jpeg' });
  assert.equal(await storage.has('foto.jpg'), true);
  assert.equal((await storage.get('foto.jpg')).buffer.toString(), 'abc');
  assert.equal(storage.publicUrl('foto.jpg'), '/uploads/profile_pics/foto.jpg');
  await storage.delete('foto.jpg');
  assert.equal(await storage.has('foto.jpg'), false);
  await fsp.rm(dir, { recursive: true, force: true });
});

test('fetchProfilePictureUrl resolve LID antes da query', async () => {
  const seen = [];
  const sock = {
    signalRepository: {
      lidMapping: { getPNForLID: async () => '5511888888888@s.whatsapp.net' },
    },
    profilePictureUrl: async (jid, type, timeout) => {
      seen.push({ jid, type, timeout });
      return 'https://pps.whatsapp.net/x.jpg';
    },
  };

  const url = await fetchProfilePictureUrl(sock, '999@lid', { timeoutMs: 1000 });
  assert.equal(url, 'https://pps.whatsapp.net/x.jpg');
  assert.deepEqual(seen, [
    { jid: '5511888888888@s.whatsapp.net', type: 'image', timeout: 1000 },
  ]);
});

test('fetchProfilePictureUrl devolve null para privacidade (404)', async () => {
  const sock = {
    profilePictureUrl: async () => {
      const error = new Error('item-not-found');
      error.output = { statusCode: 404 };
      throw error;
    },
  };
  assert.equal(await fetchProfilePictureUrl(sock, '5511@s.whatsapp.net'), null);
});

test('fetchProfilePictureUrl propaga erro de rede', async () => {
  const sock = {
    profilePictureUrl: async () => {
      throw new Error('timed out');
    },
  };
  await assert.rejects(() => fetchProfilePictureUrl(sock, '5511@s.whatsapp.net'), /timed out/);
});
