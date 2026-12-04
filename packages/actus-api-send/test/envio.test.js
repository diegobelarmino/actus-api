'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { createSender, Enviador } = require('../src/index');

function sockFalso({ falhar = 0, erro = new Error('timed out') } = {}) {
  const chamadas = [];
  let restantes = falhar;
  return {
    chamadas,
    async sendMessage(jid, conteudo, opcoes) {
      chamadas.push({ jid, conteudo, opcoes });
      if (restantes > 0) {
        restantes -= 1;
        throw erro;
      }
      return { key: { id: `MSG-${chamadas.length}` }, jid };
    },
  };
}

function enviador(sock, extra = {}) {
  return createSender({
    sock,
    intervaloMs: 0,
    jitterMs: 0,
    backoffMs: 0,
    dormir: async () => {},
    aleatorio: () => 0,
    ...extra,
  });
}

test('envia texto e devolve id', async () => {
  const sock = sockFalso();
  const envio = await enviador(sock).texto('+55 11 99999-9999', 'Olá');

  assert.equal(envio.jid, '5511999999999@s.whatsapp.net');
  assert.equal(envio.id, 'MSG-1');
  assert.equal(envio.tentativas, 1);
  assert.deepEqual(sock.chamadas[0].conteudo, { text: 'Olá' });
});

test('tenta de novo quando o erro é transitório', async () => {
  const sock = sockFalso({ falhar: 2 });
  const envio = await enviador(sock).texto('11999999999', 'Oi');

  assert.equal(envio.tentativas, 3);
  assert.equal(sock.chamadas.length, 3);
});

test('não tenta de novo quando o erro é permanente', async () => {
  const sock = sockFalso({ falhar: 5, erro: new Error('not-authorized') });
  await assert.rejects(() => enviador(sock).texto('11999999999', 'Oi'), /Falha ao enviar/);
  assert.equal(sock.chamadas.length, 1);
});

test('estoura o limite de tentativas', async () => {
  const sock = sockFalso({ falhar: 10 });
  await assert.rejects(
    () => enviador(sock, { tentativas: 2 }).texto('11999999999', 'Oi'),
    /Falha ao enviar/,
  );
  assert.equal(sock.chamadas.length, 2);
});

test('rejeita texto vazio', async () => {
  const sock = sockFalso();
  await assert.rejects(() => enviador(sock).texto('11999999999', '   '), TypeError);
  assert.equal(sock.chamadas.length, 0);
});

test('aceita conteúdo arbitrário do Baileys', async () => {
  const sock = sockFalso();
  await enviador(sock).conteudo('120363000000000000@g.us', {
    image: { url: './logo.png' },
    caption: 'Oi',
  });
  assert.equal(sock.chamadas[0].jid, '120363000000000000@g.us');
});

test('lote continua depois de um erro e reporta por item', async () => {
  let vez = 0;
  const sock = {
    async sendMessage(jid) {
      vez += 1;
      if (vez === 2) throw new Error('item-not-found');
      return { key: { id: `MSG-${vez}` } };
    },
  };

  const relatorio = await enviador(sock).lote([
    { id: 'a', para: '11999999999', texto: 'um' },
    { id: 'b', para: '11999999998', texto: 'dois' },
    { id: 'c', para: '11999999997', texto: 'três' },
  ]);

  assert.equal(relatorio.length, 3);
  assert.deepEqual(relatorio.map((item) => item.ok), [true, false, true]);
  assert.equal(relatorio[1].id, 'b');
  assert.match(relatorio[1].erro, /item-not-found/);
});

test('lote respeita a concorrência configurada', async () => {
  let emAndamento = 0;
  let pico = 0;
  const sock = {
    async sendMessage() {
      emAndamento += 1;
      pico = Math.max(pico, emAndamento);
      await new Promise((resolve) => setTimeout(resolve, 5));
      emAndamento -= 1;
      return { key: { id: 'x' } };
    },
  };

  const itens = Array.from({ length: 10 }, (_, i) => ({
    para: `1199999999${i}`,
    texto: 'oi',
  }));
  await enviador(sock).lote(itens, { concorrencia: 3 });
  assert.ok(pico <= 3, `pico de concorrência foi ${pico}`);
});

test('resolve socket pela api quando recebe instância', async () => {
  const sock = sockFalso();
  const api = { getSocket: (nome) => (nome === 'empresa-1' ? sock : null) };
  const send = createSender({ api, instancia: 'empresa-1', intervaloMs: 0, dormir: async () => {} });

  await send.texto('11999999999', 'Oi');
  assert.equal(sock.chamadas.length, 1);
});

test('erro claro quando a instância não tem socket', async () => {
  const api = { getSocket: () => null };
  const send = createSender({ api, instancia: 'sumida', intervaloMs: 0, dormir: async () => {} });

  await assert.rejects(() => send.texto('11999999999', 'Oi'), /sem socket: sumida/);
});

test('exige sock ou api', async () => {
  const send = new Enviador({ intervaloMs: 0, dormir: async () => {} });
  await assert.rejects(() => send.texto('11999999999', 'Oi'), /Informe `sock`/);
});
