'use strict';

const { Cadencia } = require('./cadencia');
const { ErroDeEnvio, ehPermanente, valeTentar, textoDoErro } = require('./erros');
const { paraJid, ehGrupo, numeroDe } = require('./numero');

const dormir = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Resolve o socket a partir das opções: socket direto, ou `api` + `instancia`.
 * @param {{ sock?: object, api?: object, instancia?: string }} opcoes
 * @returns {object}
 */
function resolverSocket(opcoes) {
  if (opcoes.sock) return opcoes.sock;
  if (opcoes.api && typeof opcoes.api.getSocket === 'function') {
    const sock = opcoes.api.getSocket(opcoes.instancia);
    if (!sock) {
      throw new ErroDeEnvio(
        `Instância sem socket: ${opcoes.instancia}. Chame connect()/ensureConnected() antes.`,
      );
    }
    return sock;
  }
  throw new ErroDeEnvio('Informe `sock` ou `api` + `instancia`.');
}

/**
 * Executa `tarefa` para cada item, no máximo `limite` por vez.
 * @template T, R
 * @param {T[]} itens
 * @param {number} limite
 * @param {(item: T, indice: number) => Promise<R>} tarefa
 * @returns {Promise<R[]>}
 */
async function comLimite(itens, limite, tarefa) {
  const resultados = new Array(itens.length);
  let cursor = 0;
  const trabalhadores = Array.from({ length: Math.max(1, Math.min(limite, itens.length)) }, async () => {
    while (cursor < itens.length) {
      const indice = cursor;
      cursor += 1;
      resultados[indice] = await tarefa(itens[indice], indice);
    }
  });
  await Promise.all(trabalhadores);
  return resultados;
}

class Enviador {
  /**
   * @param {{
   *   sock?: object,
   *   api?: object,
   *   instancia?: string,
   *   intervaloMs?: number,
   *   jitterMs?: number,
   *   tentativas?: number,
   *   backoffMs?: number,
   *   backoffMaxMs?: number,
   *   cadencia?: Cadencia,
   *   dormir?: (ms: number) => Promise<void>,
   *   aleatorio?: () => number,
   *   aoTentarDeNovo?: (detalhe: { erro: unknown, tentativa: number, jid: string }) => void,
   * }} opcoes
   */
  constructor(opcoes = {}) {
    this._opcoes = opcoes;
    this._sock = opcoes.sock;
    this.tentativas = Math.max(1, Number(opcoes.tentativas ?? 3));
    this.backoffMs = Math.max(0, Number(opcoes.backoffMs ?? 800));
    this.backoffMaxMs = Math.max(this.backoffMs, Number(opcoes.backoffMaxMs ?? 15000));
    this._dormir = opcoes.dormir ?? dormir;
    this._aleatorio = opcoes.aleatorio ?? Math.random;
    this._cadencia =
      opcoes.cadencia ??
      new Cadencia({
        intervaloMs: opcoes.intervaloMs ?? 1200,
        jitterMs: opcoes.jitterMs ?? 400,
        esperar: this._dormir,
        aleatorio: this._aleatorio,
      });
  }

  /** @returns {object} socket resolvido no momento do envio */
  get sock() {
    return this._sock ?? resolverSocket(this._opcoes);
  }

  /**
   * Envia um conteúdo já pronto do Baileys.
   *
   * ```js
   * await enviar.conteudo('5511999999999', { text: 'Oi' });
   * await enviar.conteudo('...@g.us', { image: { url: './logo.png' }, caption: 'Oi' });
   * ```
   *
   * @param {string} destino número, JID ou grupo
   * @param {object} conteudo payload do `sendMessage`
   * @param {{ opcoesEnvio?: object, tentativas?: number, jid?: string }} [extras]
   * @returns {Promise<{ id: string|undefined, jid: string, tentativas: number, resultado: unknown }>}
   */
  async conteudo(destino, conteudo, extras = {}) {
    const jid = extras.jid ?? paraJid(destino);
    const limite = Math.max(1, Number(extras.tentativas ?? this.tentativas));
    let ultimoErro;

    for (let tentativa = 1; tentativa <= limite; tentativa += 1) {
      await this._cadencia.vez();
      try {
        const resultado = await this.sock.sendMessage(jid, conteudo, extras.opcoesEnvio ?? {});
        return {
          id: resultado?.key?.id,
          jid,
          tentativas: tentativa,
          resultado,
        };
      } catch (erro) {
        ultimoErro = erro;
        if (tentativa >= limite || !valeTentar(erro)) {
          break;
        }
        this._opcoes.aoTentarDeNovo?.({ erro, tentativa, jid });
        await this._dormir(this._esperaBackoff(tentativa));
      }
    }

    throw new ErroDeEnvio(`Falha ao enviar para ${jid}: ${textoDoErro(ultimoErro)}`, {
      causa: ultimoErro,
      tentativas: limite,
      jid,
    });
  }

  /**
   * Mensagem de texto.
   * @param {string} destino
   * @param {string} texto
   * @param {{ opcoesEnvio?: object, tentativas?: number }} [extras]
   */
  texto(destino, texto, extras = {}) {
    if (typeof texto !== 'string' || !texto.trim()) {
      return Promise.reject(new TypeError('Texto vazio.'));
    }
    return this.conteudo(destino, { text: texto }, extras);
  }

  /**
   * Envia uma lista em lote e devolve relatório por item.
   * Falha de um item não interrompe os outros.
   *
   * @param {Array<{ para: string, texto?: string, conteudo?: object, id?: string }>} itens
   * @param {{ concorrencia?: number, continuarEmErro?: boolean }} [opcoes]
   * @returns {Promise<Array<{ id?: string, para: string, ok: boolean, tentativas: number, erro?: string }>>}
   */
  async lote(itens, opcoes = {}) {
    const lista = Array.isArray(itens) ? itens : [];
    const concorrencia = Math.max(1, Number(opcoes.concorrencia ?? 1));

    return comLimite(lista, concorrencia, async (item) => {
      const para = String(item?.para ?? '');
      try {
        const conteudo = item.conteudo ?? { text: item.texto };
        const resultado = await this.conteudo(para, conteudo);
        return { id: item.id, para, ok: true, tentativas: resultado.tentativas, mensagemId: resultado.id };
      } catch (erro) {
        if (opcoes.continuarEmErro === false) {
          throw erro;
        }
        return {
          id: item?.id,
          para,
          ok: false,
          tentativas: erro.tentativas ?? 0,
          erro: erro.message ?? String(erro),
        };
      }
    });
  }

  /** @param {number} tentativa */
  _esperaBackoff(tentativa) {
    const base = Math.min(this.backoffMaxMs, this.backoffMs * 2 ** (tentativa - 1));
    return Math.round(base * (0.75 + this._aleatorio() * 0.5));
  }
}

/**
 * Cria um enviador.
 * @param {ConstructorParameters<typeof Enviador>[0]} opcoes
 * @returns {Enviador}
 */
function createSender(opcoes) {
  return new Enviador(opcoes);
}

module.exports = {
  createSender,
  Enviador,
  comLimite,
  Cadencia,
  paraJid,
  ehGrupo,
  numeroDe,
  ErroDeEnvio,
  ehPermanente,
  valeTentar,
};
