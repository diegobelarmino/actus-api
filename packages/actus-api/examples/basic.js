'use strict';

/**
 * Exemplo mínimo: conecta uma instância e imprime o QR no terminal.
 *
 *   npm install @diegobelarmino/actus-api @whiskeysockets/baileys qrcode-terminal
 *   node examples/basic.js
 */

const qrcode = require('qrcode-terminal');
const { createActusApi } = require('..');

const api = createActusApi({ authDir: './auth_states' });

api.on('qr', ({ instanceName, qr }) => {
  console.log(`\nEscaneie o QR de ${instanceName}:\n`);
  qrcode.generate(qr, { small: true });
});

api.on('status', ({ instanceName, status }) => {
  console.log(`[${instanceName}] ${status}`);
});

api.on('open', ({ instanceName, sock }) => {
  console.log(`[${instanceName}] conectado como ${sock.user?.id}`);
});

api.on('reconnect', ({ instanceName, attempt, delay }) => {
  console.log(`[${instanceName}] reconectando (tentativa ${attempt + 1}) em ${delay}ms`);
});

api.start();

api
  .connect(process.argv[2] || 'demo')
  .then((sock) => {
    sock.ev.on('messages.upsert', ({ messages }) => {
      for (const message of messages) {
        const text = message.message?.conversation;
        if (text) console.log('mensagem:', text);
      }
    });
  })
  .catch((error) => {
    console.error('falha ao conectar:', error);
    process.exitCode = 1;
  });

process.on('SIGINT', async () => {
  await api.stop();
  process.exit(0);
});
