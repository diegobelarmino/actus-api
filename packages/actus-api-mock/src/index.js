'use strict';

/**
 * Socket de WhatsApp falso, em memória.
 *
 * Serve para testar fluxo de envio, retry e webhook sem número real, sem QR e
 * sem esperar a rede. A API imita o mínimo do Baileys que o `actus-api` usa:
 * `sendMessage`, `ev.on`, `profilePictureUrl` e `user.id`.
 */

const { EventEmitter } = require('node:events');

let sequencia = 0;

/**
 * @param {{
 *   latenciaMs?: number,
 *   falhas?: Array<Error|string>,
 *   id?: string,
 *   delay?: (ms: number) => Promise<void>,
 * }} [opcoes]
 */
function createMockSocket(opcoes = {}) {
  const eventos = new EventEmitter();
  const enviadas = [];
  const filaFalhas = [...(opcoes.falhas ?? [])].map((falha) =>
    typeof falha === 'string' ? new Error(falha) : falha,
  );
  const latenciaMs = Math.max(0, Number(opcoes.latenciaMs ?? 0));
  const esperar = opcoes.delay ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));

  const socket = {
    ev: eventos,
    user: { id: opcoes.id ?? '5511999999999:1@s.whatsapp.net' },

    /**
     * Registra a mensagem e devolve um recibo no formato do Baileys.
     * Consome a fila de falhas, quando houver.
     */
    async sendMessage(jid, conteudo, opcoesEnvio = {}) {
      if (latenciaMs > 0) {
        await esperar(latenciaMs);
      }
      if (filaFalhas.length > 0) {
        throw filaFalhas.shift();
      }
      sequencia += 1;
      const registro = {
        id: `MOCK-${sequencia}`,
        jid,
        conteudo,
        opcoesEnvio,
        em: new Date().toISOString(),
      };
      enviadas.push(registro);
      eventos.emit('messages.upsert', {
        type: 'notify',
        messages: [
          {
            key: { remoteJid: jid, fromMe: true, id: registro.id },
            message: conteudo,
          },
        ],
      });
      return { key: { remoteJid: jid, fromMe: true, id: registro.id } };
    },

    /**
     * Foto de perfil falsa; devolve `null` quando `opcoes.semFoto`.
     */
    async profilePictureUrl(jid) {
      return opcoes.semFoto ? null : `https://example.test/${encodeURIComponent(jid)}.jpg`;
    },

    /** Enfileira falhas para as próximas chamadas de `sendMessage`. */
    falharProximas(quantidade, erro = new Error('timed out')) {
      for (let i = 0; i < quantidade; i += 1) {
        filaFalhas.push(typeof erro === 'string' ? new Error(erro) : erro);
      }
    },

    /** Mensagens enviadas, em ordem. */
    get enviadas() {
      return enviadas.slice();
    },

    /** Última mensagem enviada. */
    get ultima() {
      return enviadas[enviadas.length - 1];
    },

    /** Zera histórico e falhas pendentes. */
    limpar() {
      enviadas.length = 0;
      filaFalhas.length = 0;
    },

    /** Simula uma mensagem recebida. */
    receber(jid, texto, id = `IN-${++sequencia}`) {
      eventos.emit('messages.upsert', {
        type: 'notify',
        messages: [{ key: { remoteJid: jid, fromMe: false, id }, message: { conversation: texto } }],
      });
      return id;
    },
  };

  return socket;
}

module.exports = { createMockSocket };
