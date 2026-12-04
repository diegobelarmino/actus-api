'use strict';

const { EventEmitter } = require('node:events');
const fsp = require('node:fs/promises');
const path = require('node:path');

const { configFromEnv } = require('./config');
const { FileLock, safeName } = require('./locks');
const {
  ConnectionTimeoutError,
  NotConnectedError,
} = require('./errors');

const STATUS = Object.freeze({
  IDLE: 'idle',
  CONNECTING: 'connecting',
  QRCODE: 'qrcode',
  CONNECTED: 'connected',
  DISCONNECTED: 'disconnected',
  LOGGED_OUT: 'logged_out',
  ERROR: 'error',
});

const DEFAULT_LOGGER = {
  info: (...args) => console.log('[actus-api]', ...args),
  warn: (...args) => console.warn('[actus-api]', ...args),
  error: (...args) => console.error('[actus-api]', ...args),
  debug: () => {},
};

/**
 * Auth state padrão via Baileys (`useMultiFileAuthState`).
 * Carregado sob demanda para o pacote não exigir Baileys em testes.
 */
async function defaultAuthStateFactory(instanceName, options) {
  let baileys;
  try {
    baileys = require('@whiskeysockets/baileys');
  } catch (_e) {
    throw new Error(
      'Baileys não encontrado. Instale "@whiskeysockets/baileys" ou passe { authStateFactory }.'
    );
  }
  if (typeof baileys.useMultiFileAuthState !== 'function') {
    throw new Error('useMultiFileAuthState não disponível nesta versão do Baileys');
  }
  const dir = path.join(options.authDir, safeName(instanceName));
  return baileys.useMultiFileAuthState(dir);
}

/** Cria o socket padrão via Baileys. */
function defaultCreateSocket({ auth, config, options }) {
  let baileys;
  try {
    baileys = require('@whiskeysockets/baileys');
  } catch (_e) {
    throw new Error(
      'Baileys não encontrado. Instale "@whiskeysockets/baileys" ou passe { createSocket }.'
    );
  }
  const makeWASocket = baileys.default || baileys.makeWASocket;
  if (typeof makeWASocket !== 'function') {
    throw new Error('makeWASocket não disponível nesta versão do Baileys');
  }
  return makeWASocket({
    auth,
    ...(options.baileys || {}),
    ...(config.baileys || {}),
  });
}

class ActusApi extends EventEmitter {
  /**
   * @param {{
   *   authDir: string,
   *   lockDir?: string,
   *   owner?: string,
   *   session?: Partial<import('./config').DEFAULT_SESSION_CONFIG>,
   *   baileys?: Record<string, any>,
   *   logger?: { info: Function, warn: Function, error: Function, debug?: Function },
   *   authStateFactory?: (instanceName: string) => Promise<{ state: any, saveCreds?: Function }>,
   *   createSocket?: (ctx: { instanceName: string, auth: any, saveCreds: Function | null, config: any }) => any,
   *   clearAuth?: (instanceName: string) => Promise<void>,
   *   autoReconnect?: boolean,
   *   now?: () => number
   * }} options
   */
  constructor(options = {}) {
    super();

    if (!options.authDir) {
      throw new Error('createActusApi: informe { authDir }');
    }

    this.options = { ...options };
    // Env primeiro (nomes já usados em produção), depois overrides explícitos.
    this.config = configFromEnv(process.env, options.session);
    this.logger = { ...DEFAULT_LOGGER, ...(options.logger || {}) };
    this.now = options.now || Date.now;
    this.autoReconnect = options.autoReconnect !== false;

    this.lock = new FileLock({
      dir: options.lockDir || path.join(options.authDir, '.locks'),
      owner: options.owner,
      staleMs: this.config.lockStaleMs,
    });

    this.authStateFactory =
      options.authStateFactory ||
      ((instanceName) => defaultAuthStateFactory(instanceName, this.options));
    this.createSocket =
      options.createSocket ||
      ((ctx) => defaultCreateSocket({ ...ctx, options: this.options }));

    /** @type {Map<string, any>} */
    this.sessions = new Map();
    this._intervals = [];
    this.started = false;
  }

  /** @param {string} instanceName */
  _createEntry(instanceName) {
    const createdAt = this.now();
    return {
      name: instanceName,
      status: STATUS.IDLE,
      sock: null,
      qr: null,
      attempts: 0,
      empresaId: null,
      createdAt,
      lastAttemptAt: 0,
      lastConnectedAt: 0,
      lastDisconnectedAt: 0,
      lastWatchdogAt: 0,
      reconnectTimer: null,
      opening: null,
      closing: false,
      saveCreds: null,
      waiters: [],
    };
  }

  /** @param {any} entry */
  _setStatus(entry, status, extra = {}) {
    if (entry.status === status) return;
    entry.status = status;
    this.emit('status', { instanceName: entry.name, status, ...extra });
  }

  /**
   * Abre uma instância (não espera o "open"; use `waitForOpen` para isso).
   * @param {string} instanceName
   * @param {{ empresaId?: number|string }} [options]
   */
  async connect(instanceName, options = {}) {
    const name = String(instanceName);
    let entry = this.sessions.get(name);

    if (entry?.sock && this._isOpen(entry.sock)) {
      return entry.sock;
    }
    if (entry?.opening) {
      return entry.opening;
    }

    if (!entry) {
      entry = this._createEntry(name);
      this.sessions.set(name, entry);
    } else {
      await this._closeSocket(entry);
    }

    entry.opening = this._open(entry, options).finally(() => {
      entry.opening = null;
    });

    return entry.opening;
  }

  /** @param {any} entry @param {{ empresaId?: number|string }} options */
  async _open(entry, options) {
    entry.lastAttemptAt = this.now();
    this._setStatus(entry, STATUS.CONNECTING);

    try {
      await this.lock.acquire(entry.name);
    } catch (error) {
      this._setStatus(entry, STATUS.ERROR, { error: error.message });
      throw error;
    }

    try {
      const auth = await this.authStateFactory(entry.name);
      entry.saveCreds = typeof auth?.saveCreds === 'function' ? auth.saveCreds : null;

      const sock = await this.createSocket({
        instanceName: entry.name,
        auth: auth?.state,
        saveCreds: entry.saveCreds,
        config: this.config,
      });

      entry.sock = sock;
      if (options.empresaId != null) entry.empresaId = options.empresaId;
      this._wire(entry);
      return sock;
    } catch (error) {
      this._setStatus(entry, STATUS.ERROR, { error: error.message });
      await this.lock.release(entry.name);
      throw error;
    }
  }

  /** @param {any} entry */
  _wire(entry) {
    const ev = entry.sock?.ev;
    if (!ev || typeof ev.on !== 'function') {
      throw new Error('socket inválido: esperado um EventEmitter em sock.ev');
    }

    ev.on('connection.update', (update) => this._onConnectionUpdate(entry, update));
    if (entry.saveCreds) {
      ev.on('creds.update', entry.saveCreds);
    }
  }

  /** @param {any} entry @param {any} update */
  _onConnectionUpdate(entry, update = {}) {
    if (update.qr) {
      entry.qr = update.qr;
      this._setStatus(entry, STATUS.QRCODE, { qr: update.qr });
      this.emit('qr', { instanceName: entry.name, qr: update.qr });
    }

    if (update.connection === 'connecting' && entry.status !== STATUS.QRCODE) {
      this._setStatus(entry, STATUS.CONNECTING);
    }

    if (update.connection === 'open') {
      entry.qr = null;
      entry.attempts = 0;
      entry.lastConnectedAt = this.now();
      this._setStatus(entry, STATUS.CONNECTED);
      this._flushWaiters(entry, null);
      this.emit('open', { instanceName: entry.name, sock: entry.sock });
      return;
    }

    if (update.connection === 'close') {
      const code =
        update.lastDisconnect?.error?.output?.statusCode ||
        update.lastDisconnect?.error?.statusCode;
      const loggedOut = code === 401 || code === 403;

      entry.sock = null;
      entry.qr = null;
      entry.lastDisconnectedAt = this.now();
      this._flushWaiters(
        entry,
        new Error(`Conexão fechada${code ? ` (código ${code})` : ''}`)
      );
      this._setStatus(entry, loggedOut ? STATUS.LOGGED_OUT : STATUS.DISCONNECTED, {
        statusCode: code,
      });
      this.emit('close', {
        instanceName: entry.name,
        statusCode: code,
        loggedOut,
      });

      if (loggedOut) {
        // Logout definitivo: libera para outro processo assumir com novo QR.
        this.lock.release(entry.name).catch(() => {});
      } else if (!entry.closing) {
        this._scheduleReconnect(entry);
      }
    }
  }

  /** @param {any} entry @param {Error|null} error */
  _flushWaiters(entry, error) {
    const waiters = entry.waiters.splice(0);
    for (const waiter of waiters) {
      clearTimeout(waiter.timer);
      if (error) waiter.reject(error);
      else waiter.resolve(entry.sock);
    }
  }

  /**
   * Espera a instância ficar conectada (ou rejeita no timeout / logout).
   * @param {string} instanceName
   * @param {number} [timeoutMs]
   */
  async waitForOpen(instanceName, timeoutMs = this.config.connectTimeoutMs) {
    const name = String(instanceName);
    const entry = this.sessions.get(name);
    if (!entry) throw new NotConnectedError(name);
    if (entry.status === STATUS.CONNECTED) return entry.sock;
    if (entry.status === STATUS.LOGGED_OUT) {
      throw new Error(`Instância "${name}" foi desconectada (logout).`);
    }

    return new Promise((resolve, reject) => {
      // Não usar unref: quem chamou waitForOpen está aguardando esta promise.
      const timer = setTimeout(() => {
        const index = entry.waiters.findIndex((w) => w.timer === timer);
        if (index >= 0) entry.waiters.splice(index, 1);
        reject(new ConnectionTimeoutError(name, timeoutMs));
      }, timeoutMs);
      entry.waiters.push({ resolve, reject, timer });
    });
  }

  /**
   * Garante um socket conectado: reusa se aberto, reconecta se preciso.
   * @param {string} instanceName
   */
  async ensureConnected(instanceName) {
    const name = String(instanceName);
    const entry = this.sessions.get(name);

    if (entry?.sock && this._isOpen(entry.sock)) return entry.sock;

    if (entry?.opening) {
      await entry.opening.catch(() => {});
      if (entry.sock && this._isOpen(entry.sock)) return entry.sock;
    }

    if (!entry || entry.status !== STATUS.CONNECTED) {
      await this.connect(name);
    }

    return this.waitForOpen(name);
  }

  /**
   * @param {string} instanceName
   * @param {{ resetAuth?: boolean, empresaId?: number|string }} [options]
   */
  async reconnect(instanceName, options = {}) {
    const name = String(instanceName);
    const entry = this.sessions.get(name) || this._createEntry(name);
    this.sessions.set(name, entry);

    this._clearReconnectTimer(entry);
    await this._closeSocket(entry);

    if (options.resetAuth) {
      await this._clearAuth(name);
      entry.attempts = 0;
    }

    return this.connect(name, { empresaId: options.empresaId ?? entry.empresaId });
  }

  /**
   * @param {string} instanceName
   * @param {{ logout?: boolean }} [options]
   */
  async disconnect(instanceName, options = {}) {
    const name = String(instanceName);
    const entry = this.sessions.get(name);
    if (!entry) return false;

    this._clearReconnectTimer(entry);

    const sock = entry.sock;
    entry.sock = null;
    entry.closing = true;

    try {
      if (options.logout && typeof sock?.logout === 'function') {
        await sock.logout();
      } else if (typeof sock?.end === 'function') {
        await sock.end(undefined);
      }
    } catch (error) {
      this.logger.warn(`Falha ao fechar ${name}:`, error.message);
    } finally {
      entry.closing = false;
    }

    this._flushWaiters(entry, new Error('Instância desconectada'));
    this._setStatus(entry, options.logout ? STATUS.LOGGED_OUT : STATUS.DISCONNECTED);
    await this.lock.release(name);
    return true;
  }

  /** @param {any} entry */
  _scheduleReconnect(entry) {
    if (!this.autoReconnect) return;
    if (!entry || entry.reconnectTimer || entry.status === STATUS.LOGGED_OUT) return;

    if (
      this.config.maxReconnectAttempts > 0 &&
      entry.attempts >= this.config.maxReconnectAttempts
    ) {
      this.emit('reconnect_exhausted', {
        instanceName: entry.name,
        attempts: entry.attempts,
      });
      return;
    }

    const attempt = entry.attempts;
    entry.attempts += 1;
    const delay = this._backoff(attempt);

    entry.reconnectTimer = setTimeout(() => {
      entry.reconnectTimer = null;
      this.emit('reconnect', { instanceName: entry.name, attempt, delay });
      this.connect(entry.name).catch((error) => {
        this.logger.warn(`Reconexão de ${entry.name} falhou:`, error.message);
        this._scheduleReconnect(entry);
      });
    }, delay);

    if (typeof entry.reconnectTimer.unref === 'function') {
      entry.reconnectTimer.unref();
    }
  }

  /** @param {number} attempt */
  _backoff(attempt) {
    const base = Math.min(
      this.config.baselineReconnectDelayMs * 2 ** attempt,
      this.config.maxReconnectDelayMs
    );
    const jitter = base * this.config.jitterRatio * (Math.random() * 2 - 1);
    return Math.max(0, Math.round(base + jitter));
  }

  /** @param {any} entry */
  _clearReconnectTimer(entry) {
    if (entry?.reconnectTimer) {
      clearTimeout(entry.reconnectTimer);
      entry.reconnectTimer = null;
    }
  }

  /** @param {any} entry */
  async _closeSocket(entry) {
    const sock = entry.sock;
    entry.sock = null;
    entry.closing = true;
    try {
      if (typeof sock?.end === 'function') await sock.end(undefined);
    } catch (error) {
      this.logger.debug?.(`Erro ao fechar socket de ${entry.name}:`, error.message);
    } finally {
      entry.closing = false;
    }
  }

  /** @param {string} name */
  async _clearAuth(name) {
    if (typeof this.options.clearAuth === 'function') {
      await this.options.clearAuth(name);
      return;
    }
    const dir = path.join(this.options.authDir, safeName(name));
    await fsp.rm(dir, { recursive: true, force: true });
  }

  /**
   * @param {any} sock
   * @returns {boolean}
   */
  _isOpen(sock) {
    if (!sock) return false;
    const ws = sock.ws || sock.socket || sock.connection;
    if (ws && typeof ws.readyState === 'number') {
      return ws.readyState === 1;
    }
    return Boolean(sock.user?.id);
  }

  /** Inicia health check, keepalive e watchdog. */
  start() {
    if (this.started) return this;
    this.started = true;

    const health = setInterval(() => this.healthCheck(), this.config.healthCheckIntervalMs);
    const keepAlive = setInterval(() => this.keepAlive(), this.config.keepAliveIntervalMs);
    const watchdog = setInterval(
      () => this.watchdog(),
      Math.min(this.config.healthCheckIntervalMs, 60000)
    );

    for (const timer of [health, keepAlive, watchdog]) {
      if (typeof timer.unref === 'function') timer.unref();
      this._intervals.push(timer);
    }

    return this;
  }

  healthCheck() {
    for (const entry of this.sessions.values()) {
      if (!entry.sock) continue;
      if (entry.status === STATUS.CONNECTED && !this._isOpen(entry.sock)) {
        this.emit('unhealthy', { instanceName: entry.name });
        this._setStatus(entry, STATUS.DISCONNECTED, { reason: 'healthcheck' });
        this._scheduleReconnect(entry);
      }
    }
  }

  keepAlive() {
    for (const entry of this.sessions.values()) {
      if (entry.status !== STATUS.CONNECTED || !entry.sock) continue;
      const sendPresence = entry.sock.sendPresenceUpdate;
      if (typeof sendPresence === 'function') {
        Promise.resolve(sendPresence.call(entry.sock, 'available')).catch(() => {});
      }
    }
  }

  watchdog() {
    const now = this.now();
    const criticalMs = this.config.watchdogCriticalMinutes * 60 * 1000;

    for (const entry of this.sessions.values()) {
      if (
        entry.status === STATUS.CONNECTED ||
        entry.status === STATUS.LOGGED_OUT ||
        entry.status === STATUS.IDLE
      ) {
        continue;
      }
      const since = entry.lastConnectedAt || entry.createdAt;
      if (now - since < criticalMs) continue;
      if (entry.lastWatchdogAt && now - entry.lastWatchdogAt < this.config.watchdogCooldownMs) {
        continue;
      }

      entry.lastWatchdogAt = now;
      this.emit('watchdog', { instanceName: entry.name, downForMs: now - since });
      this.reconnect(entry.name).catch((error) => {
        this.logger.warn(`Watchdog falhou para ${entry.name}:`, error.message);
      });
    }
  }

  /** Para timers, fecha sockets e libera locks. */
  async stop() {
    this.started = false;
    for (const timer of this._intervals) clearInterval(timer);
    this._intervals = [];

    for (const entry of this.sessions.values()) {
      this._clearReconnectTimer(entry);
      await this._closeSocket(entry);
      this._flushWaiters(entry, new Error('Serviço encerrado'));
      await this.lock.release(entry.name);
    }

    this.sessions.clear();
  }

  /** @param {string} instanceName */
  getSocket(instanceName) {
    return this.sessions.get(String(instanceName))?.sock || null;
  }

  /** @param {string} instanceName */
  getStatus(instanceName) {
    const entry = this.sessions.get(String(instanceName));
    if (!entry) return null;
    return {
      instanceName: entry.name,
      status: entry.status,
      connected: entry.status === STATUS.CONNECTED && this._isOpen(entry.sock),
      qr: entry.qr,
      attempts: entry.attempts,
      empresaId: entry.empresaId,
      lastConnectedAt: entry.lastConnectedAt || null,
      createdAt: entry.createdAt,
    };
  }

  list() {
    return [...this.sessions.keys()].map((name) => this.getStatus(name));
  }
}

module.exports = { ActusApi, STATUS };
