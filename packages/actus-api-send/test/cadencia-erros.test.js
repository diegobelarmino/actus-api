'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { Cadencia } = require('../src/cadencia');
const { ehPermanente, valeTentar, ErroDeEnvio } = require('../src/erros');

test('cadência libera a primeira chamada na hora', async () => {
  let agora = 0;
  const esperas = [];
  const cadencia = new Cadencia({
    intervaloMs: 1000,
    jitterMs: 0,
    agora: () => agora,
    esperar: async (ms) => {
      esperas.push(ms);
      agora += ms;
    },
  });

  await cadencia.vez();
  assert.deepEqual(esperas, []);
});

test('cadência espera o intervalo entre chamadas', async () => {
  let agora = 0;
  const esperas = [];
  const cadencia = new Cadencia({
    intervaloMs: 1000,
    jitterMs: 0,
    agora: () => agora,
    esperar: async (ms) => {
      esperas.push(ms);
      agora += ms;
    },
  });

  await cadencia.vez();
  await cadencia.vez();
  assert.deepEqual(esperas, [1000]);
});

test('chamadas concorrentes entram em fila e não furam a cadência', async () => {
  let agora = 0;
  const esperas = [];
  const cadencia = new Cadencia({
    intervaloMs: 500,
    jitterMs: 0,
    agora: () => agora,
    esperar: async (ms) => {
      esperas.push(ms);
      agora += ms;
    },
  });

  await Promise.all([cadencia.vez(), cadencia.vez(), cadencia.vez()]);
  assert.deepEqual(esperas, [500, 500]);
});

test('jitter nunca é negativo', async () => {
  const cadencia = new Cadencia({ intervaloMs: 100, jitterMs: 50, aleatorio: () => 0 });
  assert.equal(cadencia._jitter(), 0);
  const cadencia2 = new Cadencia({ intervaloMs: 100, jitterMs: 50, aleatorio: () => 1 });
  assert.equal(cadencia2._jitter(), 50);
});

test('erro de autorização é permanente', () => {
  assert.equal(ehPermanente(new Error('not-authorized')), true);
  assert.equal(ehPermanente(new Error('item-not-found')), true);
  assert.equal(ehPermanente(Object.assign(new Error('x'), { code: 403 })), true);
});

test('erro de rede é transitório', () => {
  assert.equal(ehPermanente(new Error('socket closed')), false);
  assert.equal(valeTentar(new Error('timed out')), true);
  assert.equal(valeTentar(new Error('ECONNRESET')), true);
});

test('erro de tipo não vale nova tentativa', () => {
  assert.equal(valeTentar(new TypeError('Texto vazio.')), false);
});

test('erro desconhecido tenta de novo', () => {
  assert.equal(valeTentar(new Error('algo estranho aconteceu')), true);
});

test('ErroDeEnvio carrega jid e tentativas', () => {
  const erro = new ErroDeEnvio('falhou', { jid: '5511@s.whatsapp.net', tentativas: 3 });
  assert.equal(erro.name, 'ErroDeEnvio');
  assert.equal(erro.jid, '5511@s.whatsapp.net');
  assert.equal(erro.tentativas, 3);
});
