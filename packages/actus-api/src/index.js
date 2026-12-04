'use strict';

const { ActusApi, STATUS } = require('./engine');
const {
  DEFAULT_SESSION_CONFIG,
  ENV_MAP,
  resolveSessionConfig,
  configFromEnv,
} = require('./config');
const { FileLock } = require('./locks');
const {
  ActusApiError,
  InstanceLockedError,
  ConnectionTimeoutError,
  NotConnectedError,
} = require('./errors');

/**
 * @param {ConstructorParameters<typeof ActusApi>[0]} options
 * @returns {ActusApi}
 */
function createActusApi(options) {
  return new ActusApi(options);
}

module.exports = {
  createActusApi,
  ActusApi,
  STATUS,
  DEFAULT_SESSION_CONFIG,
  ENV_MAP,
  resolveSessionConfig,
  configFromEnv,
  FileLock,
  ActusApiError,
  InstanceLockedError,
  ConnectionTimeoutError,
  NotConnectedError,
};
