'use strict';

/**
 * Cadência de envio: intervalo mínimo entre mensagens, com jitter.
 *
 * Mandar 300 mensagens em 2 segundos é o caminho mais curto para o número ser
 * bloqueado. Uma fila serial com intervalo configurável resolve sem dependência
 * e sem timer global.
 */

const dormir = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class Cadencia {
  /**
   * @param {{
   *   intervaloMs?: number,
   *   jitterMs?: number,
   *   agora?: () => number,
   *   esperar?: (ms: number) => Promise<void>,
   *   aleatorio?: () => number,
   * }} [opcoes]
   */
  constructor(opcoes = {}) {
    this.intervaloMs = Math.max(0, Number(opcoes.intervaloMs ?? 1200));
    this.jitterMs = Math.max(0, Number(opcoes.jitterMs ?? 400));
    this._agora = opcoes.agora ?? Date.now;
    this._esperar = opcoes.esperar ?? dormir;
    this._aleatorio = opcoes.aleatorio ?? Math.random;
    this._liberadoEm = 0;
    this._fila = Promise.resolve();
  }

  /**
   * Espera a vez e reserva a próxima janela.
   * Chamadas concorrentes entram em fila — nunca furam a cadência.
   * @returns {Promise<void>}
   */
  vez() {
    const proximo = this._fila.then(() => this._reservar());
    this._fila = proximo.catch(() => {});
    return proximo;
  }

  async _reservar() {
    const agora = this._agora();
    const espera = Math.max(0, this._liberadoEm - agora);
    if (espera > 0) {
      await this._esperar(espera);
    }
    const base = this.intervaloMs + Math.round(this._jitter());
    this._liberadoEm = this._agora() + base;
  }

  _jitter() {
    if (!this.jitterMs) return 0;
    return this._aleatorio() * this.jitterMs;
  }
}

module.exports = { Cadencia, dormir };
