'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { createMockSocket } = require('../src/index');

test('sendMessage registra a mensagem e devolve id', async () => {
  const sock = createMockSocket();
  const recibo = await sock.sendMessage('5511999999999@s.whatsapp.net', { text: 'oi' });

  assert.match(recibo.key.id, /^MOCK-/);
  assert.equal(sock.enviadas.length, 1);
  assert.equal(sock.ultima.conteudo.text, 'oi');
});

test('emite messages.upsert ao enviar', async () => {
  const sock = createMockSocket();
  let evento;
  sock.ev.on('messages.upsert', (dado) => {
    evento = dado;
  });

  await sock.sendMessage('5511@s.whatsapp.net', { text: 'oi' });
  assert.equal(evento.messages[0].key.fromMe, true);
});

test('falharProximas consome as falhas em ordem', async () => {
  const sock = createMockSocket();
  sock.falharProximas(2, new Error('timed out'));

  await assert.rejects(() => sock.sendMessage('5511@s.whatsapp.net', { text: '1' }), /timed out/);
  await assert.rejects(() => sock.sendMessage('5511@s.whatsapp.net', { text: '2' }), /timed out/);

  const recibo = await sock.sendMessage('5511@s.whatsapp.net', { text: '3' });
  assert.ok(recibo.key.id);
  assert.equal(sock.enviadas.length, 1);
});

test('fila de falhas aceita string', async () => {
  const sock = createMockSocket({ falhas: ['not-authorized'] });
  await assert.rejects(() => sock.sendMessage('5511@s.whatsapp.net', { text: 'x' }), /not-authorized/);
});

test('latencia respeita o delay injetado', async () => {
  const esperas = [];
  const sock = createMockSocket({
    latenciaMs: 50,
    delay: async (ms) => {
      esperas.push(ms);
    },
  });

  await sock.sendMessage('5511@s.whatsapp.net', { text: 'oi' });
  assert.deepEqual(esperas, [50]);
});

test('receber emite mensagem de entrada', async () => {
  const sock = createMockSocket();
  let entrada;
  sock.ev.on('messages.upsert', (dado) => {
    entrada = dado.messages[0];
  });

  sock.receber('5511@s.whatsapp.net', 'bom dia');
  assert.equal(entrada.key.fromMe, false);
  assert.equal(entrada.message.conversation, 'bom dia');
});

test('profilePictureUrl pode devolver null', async () => {
  assert.ok(await createMockSocket().profilePictureUrl('5511@s.whatsapp.net'));
  assert.equal(await createMockSocket({ semFoto: true }).profilePictureUrl('5511@s.whatsapp.net'), null);
});

test('limpar zera histórico e falhas', async () => {
  const sock = createMockSocket();
  await sock.sendMessage('5511@s.whatsapp.net', { text: 'oi' });
  sock.falharProximas(1);
  sock.limpar();

  assert.equal(sock.enviadas.length, 0);
  await sock.sendMessage('5511@s.whatsapp.net', { text: 'de novo' });
  assert.equal(sock.enviadas.length, 1);
});

test('integra com actus-api-send sem rede', async () => {
  const { createSender } = require('../../actus-api-send/src/index');
  const sock = createMockSocket();
  sock.falharProximas(1, new Error('socket closed'));

  const enviar = createSender({ sock, intervaloMs: 0, jitterMs: 0, backoffMs: 0, dormir: async () => {} });
  const resultado = await enviar.texto('11999999999', 'oi');

  assert.equal(resultado.tentativas, 2);
  assert.equal(sock.enviadas.length, 1);
});
