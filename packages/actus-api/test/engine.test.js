'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const fsp = require('node:fs/promises');
const { EventEmitter } = require('node:events');

const {
  createActusApi,
  InstanceLockedError,
  ConnectionTimeoutError,
} = require('../src');

function createFakeSocket() {
  const emitter = new EventEmitter();
  const sock = {
    ev: emitter,
    user: null,
    ws: { readyState: 0 },
    presence: [],
    ended: false,
    loggedOut: false,
    sendPresenceUpdate: async (value) => {
      sock.presence.push(value);
    },
    end: async () => {
      sock.ended = true;
      sock.user = null;
      sock.ws.readyState = 3;
      emitter.emit('connection.update', {
        connection: 'close',
        lastDisconnect: { error: { output: { statusCode: 428 } } },
      });
    },
    logout: async () => {
      sock.loggedOut = true;
      sock.user = null;
      sock.ws.readyState = 3;
      emitter.emit('connection.update', {
        connection: 'close',
        lastDisconnect: { error: { output: { statusCode: 401 } } },
      });
    },
    emitQr(qr) {
      emitter.emit('connection.update', { connection: 'connecting', qr });
    },
    emitOpen() {
      sock.user = { id: 'me@s.whatsapp.net' };
      sock.ws.readyState = 1;
      emitter.emit('connection.update', { connection: 'open' });
    },
    emitClose(code = 428) {
      sock.user = null;
      sock.ws.readyState = 3;
      emitter.emit('connection.update', {
        connection: 'close',
        lastDisconnect: { error: { output: { statusCode: code } } },
      });
    },
  };
  return sock;
}

async function makeManager(overrides = {}) {
  const authDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'actus-'));
  const sockets = [];
  const manager = createActusApi({
    authDir,
    session: {
      baselineReconnectDelayMs: 5,
      maxReconnectDelayMs: 5,
      jitterRatio: 0,
      connectTimeoutMs: 200,
      ...(overrides.session || {}),
    },
    authStateFactory: async () => ({ state: {}, saveCreds: () => {} }),
    createSocket: async () => {
      const sock = createFakeSocket();
      sockets.push(sock);
      return sock;
    },
    ...(() => {
      const { session, ...rest } = overrides;
      return rest;
    })(),
  });
  return { manager, sockets, authDir };
}

test('connect → qr → open e waitForOpen', async () => {
  const { manager, sockets } = await makeManager();
  const events = [];
  manager.on('status', (event) => events.push(event.status));

  const sock = await manager.connect('empresa-1');
  assert.equal(sock, sockets[0]);
  assert.equal(manager.getStatus('empresa-1').status, 'connecting');

  sock.emitQr('qr-payload');
  assert.equal(manager.getStatus('empresa-1').status, 'qrcode');
  assert.equal(manager.getStatus('empresa-1').qr, 'qr-payload');

  const opened = manager.waitForOpen('empresa-1', 1000);
  sock.emitOpen();

  assert.equal(await opened, sock);
  assert.equal(manager.getStatus('empresa-1').connected, true);
  assert.deepEqual(events, ['connecting', 'qrcode', 'connected']);
});

test('ensureConnected reusa socket aberto', async () => {
  const { manager, sockets } = await makeManager();
  await manager.connect('empresa-1');
  sockets[0].emitOpen();

  const sock = await manager.ensureConnected('empresa-1');
  assert.equal(sock, sockets[0]);
  assert.equal(sockets.length, 1);
});

test('lock impede dois processos na mesma instância', async () => {
  const { manager, authDir } = await makeManager();
  await manager.connect('empresa-1');

  const other = createActusApi({
    authDir,
    authStateFactory: async () => ({ state: {}, saveCreds: () => {} }),
    createSocket: async () => createFakeSocket(),
  });

  await assert.rejects(() => other.connect('empresa-1'), InstanceLockedError);
});

test('fechamento inesperado agenda reconexão', async () => {
  const { manager, sockets } = await makeManager();
  await manager.connect('empresa-1');
  sockets[0].emitOpen();

  sockets[0].emitClose(428);
  assert.equal(manager.getStatus('empresa-1').status, 'disconnected');

  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(sockets.length, 2);
});

test('logout (401) não reconecta', async () => {
  const { manager, sockets } = await makeManager();
  await manager.connect('empresa-1');
  sockets[0].emitOpen();

  sockets[0].emitClose(401);
  assert.equal(manager.getStatus('empresa-1').status, 'logged_out');

  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(sockets.length, 1);
});

test('disconnect libera o lock para outro processo', async () => {
  const { manager, authDir } = await makeManager();
  await manager.connect('empresa-1');

  await manager.disconnect('empresa-1');

  const other = createActusApi({
    authDir,
    authStateFactory: async () => ({ state: {}, saveCreds: () => {} }),
    createSocket: async () => createFakeSocket(),
  });

  const sock = await other.connect('empresa-1');
  assert.ok(sock);
  await other.stop();
});

test('waitForOpen estoura no timeout', async () => {
  const { manager } = await makeManager({ session: { connectTimeoutMs: 20 } });
  await manager.connect('empresa-1');

  await assert.rejects(
    () => manager.waitForOpen('empresa-1', 20),
    ConnectionTimeoutError
  );
});

test('keepAlive envia presença disponível', async () => {
  const { manager, sockets } = await makeManager();
  await manager.connect('empresa-1');
  sockets[0].emitOpen();

  manager.keepAlive();
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.deepEqual(sockets[0].presence, ['available']);
});

test('healthCheck detecta socket fechado e reconecta', async () => {
  const { manager, sockets } = await makeManager();
  await manager.connect('empresa-1');
  sockets[0].emitOpen();

  sockets[0].ws.readyState = 3; // fecha sem emitir evento
  manager.healthCheck();

  assert.equal(manager.getStatus('empresa-1').status, 'disconnected');
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(sockets.length, 2);
});

test('stop fecha sockets e limpa sessões', async () => {
  const { manager, sockets } = await makeManager();
  await manager.connect('empresa-1');
  sockets[0].emitOpen();

  manager.start();
  await manager.stop();

  assert.equal(manager.list().length, 0);
  assert.equal(sockets[0].ended, true);
});
