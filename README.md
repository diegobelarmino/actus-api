# Actus API

[![CI](https://github.com/diegobelarmino/actus-api/actions/workflows/ci.yml/badge.svg)](https://github.com/diegobelarmino/actus-api/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/actus-api.svg)](https://www.npmjs.com/package/actus-api)
[![licença](https://img.shields.io/npm/l/actus-api.svg)](./LICENSE)

Um motor de WhatsApp **provider-agnostic** que mantém sessões online — e as
ferramentas que nasceram resolvendo isso em produção.

O adaptador padrão é o [Baileys](https://github.com/WhiskeySockets/Baileys), mas
o núcleo não depende do nome nem da lib: qualquer socket que exponha
`profilePictureUrl`, `sendMessage` e `ev.on` pode ser plugado.

## Pacotes

| Pacote | O que resolve | Status |
| --- | --- | --- |
| [`actus-api`](./packages/actus-api) | Motor de sessões: auth state, lock, reconexão, keepalive, watchdog, health | ✅ [v0.1](https://www.npmjs.com/package/actus-api) |
| [`actus-api-profile-pic`](./packages/actus-api-profile-pic) | Foto de perfil que não quebra (CDN 403, LID, cache) | ✅ [v0.1](https://www.npmjs.com/package/actus-api-profile-pic) |
| [`actus-api-send`](./packages/actus-api-send) | Envio confiável: número normalizado, cadência anti-ban, retry e lote | ✅ [v0.1](https://www.npmjs.com/package/actus-api-send) |
| [`actus-api-mock`](./packages/actus-api-mock) | Testar bots sem número real (fake WhatsApp em memória) | ✅ [v0.1](https://www.npmjs.com/package/actus-api-mock) |
| [`@diegobelarmino/n8n-nodes-actus`](./packages/n8n-nodes-actus) | Nodes do n8n: mensagem, mídia, digitando/gravando e instância | ✅ [v0.1](https://www.npmjs.com/package/@diegobelarmino/n8n-nodes-actus) |
| `actus-api-store-redis` | Auth state e locks em Redis para multi-processo | 📋 planejado |
| `actus-api-store-postgres` | Auth state e locks em Postgres | 📋 planejado |
| `actus-api-webjs-compat` | Camada de migração `whatsapp-web.js` → Actus API | 📋 planejado |
| `actus-api-bot-kit` | Middleware, estado de conversa e plugins | 📋 planejado |
| `actus-api-cli` | Exportar/enviar em lote pela linha de comando | 📋 planejado |
| `actus-api-otel` | Traces/métricas de conexão, reconexão e throughput | 📋 planejado |

## Regras do monorepo

- **Zero dependência de runtime** quando der. `fetch` nativo, `node:fs`, `node:test`.
- **Sem código do CRM.** Só padrões genéricos e reimplementações limpas.
- **CJS + JSDoc** para funcionar em qualquer backend Node (o ecossistema é
  majoritariamente CommonJS).
- Node **>= 18**.
- Cada pacote tem README (problema → solução → exemplo), testes com `node:test`
  e exemplo executável em `examples/` quando faz sentido.

## Começando pelo motor

```bash
npm install actus-api @whiskeysockets/baileys
```

```js
const { createActusApi } = require('actus-api');

const api = createActusApi({ authDir: './auth_states' });

api.on('qr', ({ instanceName, qr }) => console.log(instanceName, qr));
api.on('status', ({ instanceName, status }) => console.log(instanceName, status));

await api.connect('empresa-1');
```

Veja a configuração completa em [`packages/actus-api`](./packages/actus-api).

Mantenha `auth_states/` fora do controle de versão: é lá que ficam as
credenciais da sessão. Para reportar falhas de segurança, use o canal privado do
[`SECURITY.md`](./SECURITY.md).

## Por que isso importa para o programa Claude for Open Source

O programa mede adoção real (downloads/dependentes), não estrelas. Estes pacotes
são publicáveis no npm e resolvem dores que qualquer pessoa que opera WhatsApp
tem. A trilha mais controlável, porém, continua sendo contribuir com PRs em repos
existentes (Baileys, whatsapp-web.js, SDKs MCP).
