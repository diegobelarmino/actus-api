# Changelog

Mudanças relevantes do monorepo. Cada pacote tem versão própria e é publicado
separadamente no npm.

## [Não lançado]

## 0.1.0 — 2026-12-04

Primeira versão dos quatro pacotes.

### `actus-api`

- Motor de sessões provider-agnostic, com adaptador Baileys.
- Auth state em disco (`useMultiFileAuthState`), lock por instância, reconexão com
  backoff exponencial e jitter, keepalive, health check e watchdog.
- Logout (401/403) libera o lock em vez de reconectar em loop.
- Configuração por objeto ou por variáveis de ambiente (`configFromEnv`).

### `actus-api-profile-pic`

- Busca de foto de perfil resiliente a CDN 403, LID e cache.

### `actus-api-send`

- Envio com número normalizado (DDI, máscara, JID de grupo).
- Cadência serial com jitter, retry com backoff e limite de tentativas.
- Lote com relatório por item e concorrência configurável.
- Erro permanente (401/403/`item-not-found`) não é repetido.

### `actus-api-mock`

- Socket falso em memória: `sendMessage`, eventos, latência e injeção de falha.
- Integra com `actus-api-send` para testar retry sem número real.

### `@diegobelarmino/n8n-nodes-actus`

- Node do n8n com envio de texto, mídia, status digitando/gravando, consulta de
  instância e requisição personalizada.
- Credencial `Actus API` com `baseUrl` e `X-API-Key`.
