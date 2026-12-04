import { EventEmitter } from 'node:events';

export type ActusStatus =
  | 'idle'
  | 'connecting'
  | 'qrcode'
  | 'connected'
  | 'disconnected'
  | 'logged_out'
  | 'error';

export interface SessionConfig {
  reconnectIntervalMs: number;
  reconnectBatchSize: number;
  reconnectBatchDelayMs: number;
  baselineReconnectDelayMs: number;
  maxReconnectDelayMs: number;
  jitterRatio: number;
  maxReconnectAttempts: number;
  healthCheckIntervalMs: number;
  keepAliveIntervalMs: number;
  watchdogCriticalMinutes: number;
  watchdogCooldownMs: number;
  connectTimeoutMs: number;
  qrTimeoutMs: number;
  lockStaleMs: number;
  shutdownTimeoutMs: number;
}

export interface ActusApiOptions {
  authDir: string;
  lockDir?: string;
  owner?: string;
  session?: Partial<SessionConfig>;
  baileys?: Record<string, unknown>;
  logger?: { info: Function; warn: Function; error: Function; debug?: Function };
  authStateFactory?: (instanceName: string) => Promise<{ state: unknown; saveCreds?: Function }>;
  createSocket?: (ctx: {
    instanceName: string;
    auth: unknown;
    saveCreds: Function | null;
    config: SessionConfig;
  }) => unknown;
  clearAuth?: (instanceName: string) => Promise<void>;
  autoReconnect?: boolean;
  now?: () => number;
}

export interface InstanceStatus {
  instanceName: string;
  status: ActusStatus;
  connected: boolean;
  qr: string | null;
  attempts: number;
  empresaId: string | number | null;
  lastConnectedAt: number | null;
  createdAt: number;
}

export class ActusApi extends EventEmitter {
  constructor(options: ActusApiOptions);
  readonly config: SessionConfig;
  connect(instanceName: string, options?: { empresaId?: string | number }): Promise<unknown>;
  waitForOpen(instanceName: string, timeoutMs?: number): Promise<unknown>;
  ensureConnected(instanceName: string): Promise<unknown>;
  reconnect(instanceName: string, options?: { resetAuth?: boolean; empresaId?: string | number }): Promise<unknown>;
  disconnect(instanceName: string, options?: { logout?: boolean }): Promise<boolean>;
  start(): this;
  stop(): Promise<void>;
  healthCheck(): void;
  keepAlive(): void;
  watchdog(): void;
  getSocket(instanceName: string): unknown | null;
  getStatus(instanceName: string): InstanceStatus | null;
  list(): InstanceStatus[];
}

export function createActusApi(options: ActusApiOptions): ActusApi;
export function resolveSessionConfig(overrides?: Partial<SessionConfig>): SessionConfig;
export function configFromEnv(
  env?: Record<string, string | undefined>,
  overrides?: Partial<SessionConfig>
): SessionConfig;
export const DEFAULT_SESSION_CONFIG: SessionConfig;
export const ENV_MAP: Record<string, keyof SessionConfig>;
export const STATUS: Record<string, ActusStatus>;
export class InstanceLockedError extends Error {}
export class ConnectionTimeoutError extends Error {}
export class NotConnectedError extends Error {}
