'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { createProfilePicService, createMemoryStorage } = require('../src');

function makeSock(options = {}) {
  const calls = { profile: 0 };
  const sock = {
    profilePictureUrl: async (...args) => {
      calls.profile += 1;
      return options.profilePictureUrl
        ? options.profilePictureUrl(...args)
        : 'https://pps.whatsapp.net/foto.jpg';
    },
  };
  return { sock, calls };
}

test('busca, baixa e reutiliza o cache', async () => {
  const { sock, calls } = makeSock();
  const storage = createMemoryStorage();
  let downloads = 0;

  const service = createProfilePicService({
    getSocket: async () => sock,
    storage,
    download: async () => {
      downloads += 1;
      return { buffer: Buffer.from('img'), contentType: 'image/jpeg', extension: 'jpg' };
    },
  });

  const first = await service.get('5511999999999');
  assert.equal(first.cached, false);
  assert.equal(first.url, '5511999999999_s.whatsapp.net.jpg');
  assert.equal(first.buffer.toString(), 'img');
  assert.equal(calls.profile, 1);
  assert.equal(downloads, 1);

  const second = await service.get('5511999999999:12@s.whatsapp.net');
  assert.equal(second.cached, true);
  assert.equal(calls.profile, 1);
  assert.equal(downloads, 1);
});

test('cache negativo evita martelar contato sem foto', async () => {
  const { sock, calls } = makeSock({ profilePictureUrl: async () => null });
  const service = createProfilePicService({
    getSocket: async () => sock,
    storage: createMemoryStorage(),
    download: async () => {
      throw new Error('não deveria baixar');
    },
  });

  assert.equal(await service.get('5511999999999'), null);
  assert.equal(await service.get('5511999999999'), null);
  assert.equal(calls.profile, 1);
});

test('falha de download não vira cache negativo', async () => {
  const { sock, calls } = makeSock();
  let attempts = 0;
  const service = createProfilePicService({
    getSocket: async () => sock,
    storage: createMemoryStorage(),
    logger: { warn() {} },
    download: async () => {
      attempts += 1;
      throw new Error('HTTP 403');
    },
  });

  assert.equal(await service.get('5511999999999'), null);
  assert.equal(await service.get('5511999999999'), null);
  assert.equal(attempts, 2);
  assert.equal(calls.profile, 2);
});

test('force ignora o cache', async () => {
  const { sock, calls } = makeSock();
  const service = createProfilePicService({
    getSocket: async () => sock,
    storage: createMemoryStorage(),
    download: async () => ({
      buffer: Buffer.from('img'),
      contentType: 'image/jpeg',
      extension: 'jpg',
    }),
  });

  await service.get('5511999999999');
  await service.get('5511999999999', { force: true });
  assert.equal(calls.profile, 2);
});

test('invalidate força nova consulta', async () => {
  const { sock, calls } = makeSock();
  const service = createProfilePicService({
    getSocket: async () => sock,
    storage: createMemoryStorage(),
    download: async () => ({
      buffer: Buffer.from('img'),
      contentType: 'image/jpeg',
      extension: 'jpg',
    }),
  });

  await service.get('5511999999999');
  service.invalidate('5511999999999');
  await service.get('5511999999999');
  assert.equal(calls.profile, 2);
});

test('remove apaga storage e memória', async () => {
  const { sock } = makeSock();
  const storage = createMemoryStorage();
  const service = createProfilePicService({
    getSocket: async () => sock,
    storage,
    download: async () => ({
      buffer: Buffer.from('img'),
      contentType: 'image/jpeg',
      extension: 'jpg',
    }),
  });

  await service.get('5511999999999');
  assert.equal(await storage.has('5511999999999_s.whatsapp.net.jpg'), true);
  await service.remove('5511999999999');
  assert.equal(await storage.has('5511999999999_s.whatsapp.net.jpg'), false);
});
