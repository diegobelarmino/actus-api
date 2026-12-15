'use strict';

/**
 * Exemplo: enviar mensagens com cadência e lote.
 *
 * Rodar sem WhatsApp real:
 *   node examples/basico.js --fake
 *
 * Rodar de verdade (precisa de sessão conectada):
 *   node examples/basico.js
 */

const { createSender, paraJid } = require('../src/index');

const fake = process.argv.includes('--fake');

async function socketDeExemplo() {
  if (!fake) {
    const { createActusApi } = require('@diegobelarmino/actus-api');
    const api = createActusApi({ authDir: './auth_states' });
    api.on('qr', ({ instanceName, qr }) => console.log(instanceName, 'QR:', qr));
    await api.connect('empresa-1');
    await api.waitForOpen('empresa-1');
    return api.getSocket('empresa-1');
  }

  let enviadas = 0;
  return {
    async sendMessage(jid, conteudo) {
      enviadas += 1;
      if (enviadas === 2) throw new Error('timed out');
      console.log('[fake] →', jid, JSON.stringify(conteudo));
      return { key: { id: `FAKE-${enviadas}` } };
    },
  };
}

(async () => {
  const sock = await socketDeExemplo();

  const enviar = createSender({
    sock,
    intervaloMs: 1200, // 50 mensagens por minuto, com folga
    jitterMs: 400,
    tentativas: 3,
    aoTentarDeNovo: ({ tentativa, jid, erro }) =>
      console.log(`retry ${tentativa} para ${jid}: ${erro.message}`),
  });

  console.log('JID normalizado:', paraJid('+55 (11) 99999-9999'));

  await enviar.texto('11999999999', 'Mensagem única, com retry automático.');

  const relatorio = await enviar.lote([
    { id: 'pedido-1', para: '11999999999', texto: 'Seu pedido saiu para entrega.' },
    { id: 'pedido-2', para: '11888888888', texto: 'Seu pedido foi entregue.' },
    { id: 'pedido-3', para: '11777777777', texto: 'Avalie seu atendimento.' },
  ]);

  console.table(relatorio);
})();
