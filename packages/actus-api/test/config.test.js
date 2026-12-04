'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  DEFAULT_SESSION_CONFIG,
  resolveSessionConfig,
  configFromEnv,
} = require('../src/config');

test('defaults refletem a operação 24/7', () => {
  assert.equal(DEFAULT_SESSION_CONFIG.reconnectIntervalMs, 120000);
  assert.equal(DEFAULT_SESSION_CONFIG.healthCheckIntervalMs, 60000);
  assert.equal(DEFAULT_SESSION_CONFIG.keepAliveIntervalMs, 60000);
  assert.equal(DEFAULT_SESSION_CONFIG.watchdogCriticalMinutes, 15);
  assert.equal(DEFAULT_SESSION_CONFIG.watchdogCooldownMs, 300000);
  assert.equal(DEFAULT_SESSION_CONFIG.jitterRatio, 0.2);
});

test('overrides são mesclados', () => {
  const config = resolveSessionConfig({ keepAliveIntervalMs: 5000 });
  assert.equal(config.keepAliveIntervalMs, 5000);
  assert.equal(config.reconnectIntervalMs, 120000);
});

test('valores inválidos são rejeitados', () => {
  assert.throws(() => resolveSessionConfig({ keepAliveIntervalMs: 0 }), /keepAliveIntervalMs/);
  assert.throws(() => resolveSessionConfig({ jitterRatio: 2 }), /jitterRatio/);
  assert.throws(() => resolveSessionConfig({ connectTimeoutMs: -1 }), /connectTimeoutMs/);
});

test('configFromEnv reaproveita os nomes de env de produção', () => {
  const config = configFromEnv({
    BAILEYS_RECONNECT_INTERVAL_MS: '90000',
    BAILEYS_KEEP_ALIVE_INTERVAL_MS: '30000',
    WATCHDOG_CRITICAL_MINUTES: '10',
    WATCHDOG_CRITICAL_RECOVERY_COOLDOWN_MS: '120000',
  });

  assert.equal(config.reconnectIntervalMs, 90000);
  assert.equal(config.keepAliveIntervalMs, 30000);
  assert.equal(config.watchdogCriticalMinutes, 10);
  assert.equal(config.watchdogCooldownMs, 120000);
});

test('override explícito vence o env', () => {
  const config = configFromEnv(
    { BAILEYS_KEEP_ALIVE_INTERVAL_MS: '30000' },
    { keepAliveIntervalMs: 5000 }
  );
  assert.equal(config.keepAliveIntervalMs, 5000);
});
