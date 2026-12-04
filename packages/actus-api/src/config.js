'use strict';

/**
 * Defaults operacionais para manter sessões online 24/7.
 *
 * Esses valores vêm de operação real: reconexão a cada 2 min, health check e
 * keepalive a cada 1 min, watchdog crítico após 15 min e cooldown de 5 min.
 * Ajuste conforme o volume de instâncias.
 */
const DEFAULT_SESSION_CONFIG = Object.freeze({
  // Reconexão
  reconnectIntervalMs: 120000,
  reconnectBatchSize: 10,
  reconnectBatchDelayMs: 2500,
  baselineReconnectDelayMs: 2000,
  maxReconnectDelayMs: 30000,
  jitterRatio: 0.2,
  maxReconnectAttempts: 0, // 0 = infinito

  // Saúde
  healthCheckIntervalMs: 60000,
  keepAliveIntervalMs: 60000,
  watchdogCriticalMinutes: 15,
  watchdogCooldownMs: 300000,

  // Conexão
  connectTimeoutMs: 45000,
  qrTimeoutMs: 120000,

  // Lock / shutdown
  lockStaleMs: 120000,
  shutdownTimeoutMs: 30000,
});

const NUMERIC_KEYS = Object.keys(DEFAULT_SESSION_CONFIG);

/**
 * Nomes de env já usados em produção. Permite reaproveitar o `.env` existente
 * sem renomear nada.
 */
const ENV_MAP = Object.freeze({
  BAILEYS_RECONNECT_INTERVAL_MS: 'reconnectIntervalMs',
  BAILEYS_RECONNECT_BATCH_SIZE: 'reconnectBatchSize',
  BAILEYS_RECONNECT_BATCH_DELAY_MS: 'reconnectBatchDelayMs',
  BAILEYS_HEALTH_CHECK_INTERVAL_MS: 'healthCheckIntervalMs',
  BAILEYS_KEEP_ALIVE_INTERVAL_MS: 'keepAliveIntervalMs',
  WATCHDOG_CRITICAL_MINUTES: 'watchdogCriticalMinutes',
  WATCHDOG_CRITICAL_RECOVERY_COOLDOWN_MS: 'watchdogCooldownMs',
  BAILEYS_CONNECT_TIMEOUT_MS: 'connectTimeoutMs',
  BAILEYS_QR_TIMEOUT_MS: 'qrTimeoutMs',
  BAILEYS_LOCK_STALE_MS: 'lockStaleMs',
  BAILEYS_SHUTDOWN_TIMEOUT_MS: 'shutdownTimeoutMs',
});

/**
 * @param {Partial<typeof DEFAULT_SESSION_CONFIG>} [overrides]
 * @returns {typeof DEFAULT_SESSION_CONFIG}
 */
function resolveSessionConfig(overrides = {}) {
  const merged = { ...DEFAULT_SESSION_CONFIG, ...(overrides || {}) };

  for (const key of NUMERIC_KEYS) {
    const value = Number(merged[key]);
    if (!Number.isFinite(value) || value < 0) {
      throw new TypeError(`session.${key} deve ser um número >= 0`);
    }
    merged[key] = value;
  }

  const positive = [
    'reconnectIntervalMs',
    'reconnectBatchSize',
    'healthCheckIntervalMs',
    'keepAliveIntervalMs',
    'connectTimeoutMs',
    'qrTimeoutMs',
    'lockStaleMs',
    'shutdownTimeoutMs',
  ];
  for (const key of positive) {
    if (merged[key] <= 0) {
      throw new TypeError(`session.${key} deve ser > 0`);
    }
  }

  if (merged.jitterRatio > 1) {
    throw new TypeError('session.jitterRatio deve estar entre 0 e 1');
  }

  return merged;
}

/**
 * Lê os defaults operacionais do ambiente (nomes já usados em produção) e
 * aplica overrides explícitos por cima.
 *
 * @param {Record<string, string | undefined>} [env]
 * @param {Partial<typeof DEFAULT_SESSION_CONFIG>} [overrides]
 * @returns {typeof DEFAULT_SESSION_CONFIG}
 */
function configFromEnv(env = process.env, overrides = {}) {
  const fromEnv = {};

  for (const [envKey, configKey] of Object.entries(ENV_MAP)) {
    const raw = env[envKey];
    if (raw == null || raw === '') continue;
    const value = Number(raw);
    if (Number.isFinite(value)) fromEnv[configKey] = value;
  }

  return resolveSessionConfig({ ...fromEnv, ...(overrides || {}) });
}

module.exports = {
  DEFAULT_SESSION_CONFIG,
  ENV_MAP,
  resolveSessionConfig,
  configFromEnv,
};
