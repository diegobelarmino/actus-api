'use strict';

class ActusApiError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'ActusApiError';
    this.code = code || 'actus_api_error';
  }
}

class InstanceLockedError extends ActusApiError {
  constructor(instanceName) {
    super(
      `Instância "${instanceName}" está travada por outro processo. ` +
        'Feche o outro processo ou remova o lock órfão.',
      'instance_locked'
    );
    this.name = 'InstanceLockedError';
    this.instanceName = instanceName;
  }
}

class ConnectionTimeoutError extends ActusApiError {
  constructor(instanceName, timeoutMs) {
    super(
      `Timeout de ${timeoutMs}ms aguardando a instância "${instanceName}" conectar.`,
      'connection_timeout'
    );
    this.name = 'ConnectionTimeoutError';
    this.instanceName = instanceName;
    this.timeoutMs = timeoutMs;
  }
}

class NotConnectedError extends ActusApiError {
  constructor(instanceName) {
    super(`Instância "${instanceName}" não está conectada.`, 'not_connected');
    this.name = 'NotConnectedError';
    this.instanceName = instanceName;
  }
}

module.exports = {
  ActusApiError,
  InstanceLockedError,
  ConnectionTimeoutError,
  NotConnectedError,
};
