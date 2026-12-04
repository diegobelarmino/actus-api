'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { paraJid, ehGrupo, numeroDe, apenasDigitos } = require('../src/numero');

test('formata número com máscara e DDI', () => {
  assert.equal(paraJid('+55 (11) 99999-9999'), '5511999999999@s.whatsapp.net');
});

test('adiciona DDI quando o número vem só com DDD', () => {
  assert.equal(paraJid('11999999999'), '5511999999999@s.whatsapp.net');
});

test('não duplica DDI já presente', () => {
  assert.equal(paraJid('5511999999999'), '5511999999999@s.whatsapp.net');
});

test('não confunde DDD 55 com DDI', () => {
  assert.equal(paraJid('55999999999'), '5555999999999@s.whatsapp.net');
});

test('preserva JID de usuário', () => {
  assert.equal(paraJid('5511999999999@s.whatsapp.net'), '5511999999999@s.whatsapp.net');
});

test('preserva JID de grupo', () => {
  const grupo = '120363000000000000@g.us';
  assert.equal(paraJid(grupo), grupo);
  assert.equal(ehGrupo(grupo), true);
});

test('aceita país diferente', () => {
  assert.equal(paraJid('+1 631 555 1234', { pais: '1' }), '16315551234@s.whatsapp.net');
});

test('rejeita número vazio', () => {
  assert.throws(() => paraJid(''), TypeError);
  assert.throws(() => paraJid('   '), TypeError);
});

test('rejeita número curto demais', () => {
  assert.throws(() => paraJid('1234'), /inválido/);
});

test('numeroDe remove o sufixo', () => {
  assert.equal(numeroDe('5511999999999@s.whatsapp.net'), '5511999999999');
});

test('apenasDigitos ignora pontuação', () => {
  assert.equal(apenasDigitos('+55 (11) 99999-9999'), '5511999999999');
});
