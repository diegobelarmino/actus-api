# @diegobelarmino/actus-api

Motor de sessões de WhatsApp feito para **manter instâncias online** sem Bad MAC,
sem dois processos no mesmo socket e sem sessão corrompida.

O adaptador padrão é o Baileys, mas o núcleo é provider-agnostic: você injeta
`createSocket` e `authStateFactory` se quiser usar outra lib.

## Instalação

> **Status:** ainda não publicado no npm — a primeira publicação é manual e está
> pendente. Enquanto isso, use o pacote a partir do monorepo (`packages/actus-api`).

```bash
npm install @diegobelarmino/actus-api @whiskeysockets/baileys
```

## Uso rápido

```js
const { createActusApi } = require('@diegobelarmino/actus-api');

const api = createActusApi({ authDir: './auth_states' });

api.on('qr', ({ instanceName, qr }) => {
  console.log(`QR de ${instanceName}:`, qr);
});

api.on('status', ({ instanceName, status }) => {
  console.log(instanceName, '→', status);
});

api.start(); // liga health check, keepalive e watchdog

const sock = await api.connect('empresa-1');
await api.waitForOpen('empresa-1');
```

## O que ele faz por você

| Recurso | Comportamento padrão |
| --- | --- |
| **Auth state** | `useMultiFileAuthState` em `authDir/<instancia>` |
| **Lock** | arquivo em `authDir/.locks`; impede 2 processos na mesma sessão |
| **Reconexão** | backoff exponencial + jitter, ilimitado por padrão |
| **Keepalive** | `sendPresenceUpdate('available')` a cada 60s |
| **Health check** | detecta WebSocket fechado sem evento e reconecta |
| **Watchdog** | força reconexão após 15 min fora, com cooldown de 5 min |
| **Logout** | código 401/403 não reconecta; libera o lock |
| **Shutdown** | `stop()` fecha sockets e libera locks |

## Configuração

Tudo é opcional. Os defaults vêm de operação real 24/7:

```js
const api = createActusApi({
  authDir: './auth_states',
  session: {
    // Reconexão
    baselineReconnectDelayMs: 2000,
    maxReconnectDelayMs: 30000,
    jitterRatio: 0.2,
    maxReconnectAttempts: 0,        // 0 = infinito
    reconnectIntervalMs: 120000,    // varredura em lote
    reconnectBatchSize: 10,
    reconnectBatchDelayMs: 2500,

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
  },
});
```

### Reaproveitando o `.env` existente

As variáveis abaixo são lidas automaticamente (e podem ser sobrescritas via
`session`):

| Env | Config |
| --- | --- |
| `BAILEYS_RECONNECT_INTERVAL_MS` | `reconnectIntervalMs` |
| `BAILEYS_RECONNECT_BATCH_SIZE` | `reconnectBatchSize` |
| `BAILEYS_RECONNECT_BATCH_DELAY_MS` | `reconnectBatchDelayMs` |
| `BAILEYS_HEALTH_CHECK_INTERVAL_MS` | `healthCheckIntervalMs` |
| `BAILEYS_KEEP_ALIVE_INTERVAL_MS` | `keepAliveIntervalMs` |
| `WATCHDOG_CRITICAL_MINUTES` | `watchdogCriticalMinutes` |
| `WATCHDOG_CRITICAL_RECOVERY_COOLDOWN_MS` | `watchdogCooldownMs` |
| `BAILEYS_CONNECT_TIMEOUT_MS` | `connectTimeoutMs` |
| `BAILEYS_QR_TIMEOUT_MS` | `qrTimeoutMs` |
| `BAILEYS_LOCK_STALE_MS` | `lockStaleMs` |
| `BAILEYS_SHUTDOWN_TIMEOUT_MS` | `shutdownTimeoutMs` |

Também dá para montar a config explicitamente:

```js
const { configFromEnv } = require('@diegobelarmino/actus-api');
const api = createActusApi({ authDir: './auth_states', session: configFromEnv() });
```

## API

```js
await api.connect('empresa-1');            // abre o socket
await api.waitForOpen('empresa-1');        // espera conectar (ou QR/timeout)
await api.ensureConnected('empresa-1');    // reusa se aberto, reconecta se preciso
await api.reconnect('empresa-1');          // fecha e abre de novo
await api.reconnect('empresa-1', { resetAuth: true }); // apaga auth e pede QR novo
await api.disconnect('empresa-1');         // fecha e libera lock
await api.disconnect('empresa-1', { logout: true });
api.getSocket('empresa-1');
api.getStatus('empresa-1');
api.list();
await api.stop();
```

## Eventos

```js
api.on('qr', ({ instanceName, qr }) => {});
api.on('status', ({ instanceName, status }) => {});
api.on('open', ({ instanceName, sock }) => {});
api.on('close', ({ instanceName, statusCode, loggedOut }) => {});
api.on('reconnect', ({ instanceName, attempt, delay }) => {});
api.on('reconnect_exhausted', ({ instanceName, attempts }) => {});
api.on('unhealthy', ({ instanceName }) => {});
api.on('watchdog', ({ instanceName, downForMs }) => {});
```

## Servidor HTTP com QR (exemplo)

```js
const express = require('express');
const { createActusApi } = require('@diegobelarmino/actus-api');

const api = createActusApi({ authDir: './auth_states' });
api.start();

const app = express();

app.post('/instances/:name/connect', async (req, res) => {
  await api.connect(req.params.name);
  res.json(api.getStatus(req.params.name));
});

app.get('/instances/:name/qr', (req, res) => {
  const status = api.getStatus(req.params.name);
  res.json({ status, qr: status?.qr || null });
});

app.listen(3000);
```

## Usando outro provider

```js
const api = createActusApi({
  authDir: './auth_states',
  authStateFactory: async (name) => ({ state: await myAuth(name), saveCreds: () => {} }),
  createSocket: async ({ instanceName, auth }) => myProvider.connect({ auth }),
});
```

O socket precisa expor `ev.on('connection.update', ...)`, `end()`, `logout()` e,
opcionalmente, `sendPresenceUpdate()`.

## Limites conhecidos

- Um processo por instância. O lock evita corrupção, mas não faz milagre: não
  rode dois clusters com o mesmo `authDir`.
- O lock é local (arquivo). Para multi-host, use um lock distribuído (roadmap:
  `actus-api-store-redis` / `actus-api-store-postgres`).
- `profilePictureUrl`, envio de mídia e webhooks ficam nos pacotes satélites.

## Licença

MIT.
