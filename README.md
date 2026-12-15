# Actus API

[![CI](https://github.com/diegobelarmino/actus-api/actions/workflows/ci.yml/badge.svg)](https://github.com/diegobelarmino/actus-api/actions/workflows/ci.yml)
[![licença](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

Um motor de WhatsApp **provider-agnostic** que mantém sessões online — e as
ferramentas que nasceram resolvendo isso em produção.

O adaptador padrão é o [Baileys](https://github.com/WhiskeySockets/Baileys), mas
o núcleo não depende do nome nem da lib: qualquer socket que exponha
`profilePictureUrl`, `sendMessage` e `ev.on` pode ser plugado.

## Pacotes

| Pacote | O que resolve | Status |
| --- | --- | --- |
| [`@diegobelarmino/actus-api`](./packages/actus-api) | Motor de sessões: auth state, lock, reconexão, keepalive, watchdog, health | 🚧 v0.1 pronto — 1ª publicação no npm pendente |
| [`@diegobelarmino/actus-api-profile-pic`](./packages/actus-api-profile-pic) | Foto de perfil que não quebra (CDN 403, LID, cache) | 🚧 v0.1 pronto — 1ª publicação no npm pendente |
| [`@diegobelarmino/actus-api-send`](./packages/actus-api-send) | Envio confiável: número normalizado, cadência anti-ban, retry e lote | 🚧 v0.1 pronto — 1ª publicação no npm pendente |
| [`@diegobelarmino/actus-api-mock`](./packages/actus-api-mock) | Testar bots sem número real (fake WhatsApp em memória) | 🚧 v0.1 pronto — 1ª publicação no npm pendente |
| [`@diegobelarmino/n8n-nodes-actus`](./packages/n8n-nodes-actus) | Nodes do n8n: mensagem, mídia, digitando/gravando e instância | ✅ [v0.1 no npm](https://www.npmjs.com/package/@diegobelarmino/n8n-nodes-actus) |
| `@diegobelarmino/actus-api-store-redis` | Auth state e locks em Redis para multi-processo | 📋 planejado |
| `@diegobelarmino/actus-api-store-postgres` | Auth state e locks em Postgres | 📋 planejado |
| `@diegobelarmino/actus-api-webjs-compat` | Camada de migração `whatsapp-web.js` → Actus API | 📋 planejado |
| `@diegobelarmino/actus-api-bot-kit` | Middleware, estado de conversa e plugins | 📋 planejado |
| `@diegobelarmino/actus-api-cli` | Exportar/enviar em lote pela linha de comando | 📋 planejado |
| `@diegobelarmino/actus-api-otel` | Traces/métricas de conexão, reconexão e throughput | 📋 planejado |

## Regras do monorepo

- **Zero dependência de runtime** quando der. `fetch` nativo, `node:fs`, `node:test`.
- **Sem código do CRM.** Só padrões genéricos e reimplementações limpas.
- **CJS + JSDoc** para funcionar em qualquer backend Node (o ecossistema é
  majoritariamente CommonJS).
- Node **>= 18**.
- Cada pacote tem README (problema → solução → exemplo), testes com `node:test`
  e exemplo executável em `examples/` quando faz sentido.

## Começando pelo motor

> **Status de publicação:** o `@diegobelarmino/n8n-nodes-actus` já está no npm.
> Os quatro pacotes principais (`actus-api`, `actus-api-send`, `actus-api-mock` e
> `actus-api-profile-pic`) ainda aguardam a primeira publicação manual no npm.
> Até lá, use o checkout local:

```bash
git clone https://github.com/diegobelarmino/actus-api
cd actus-api
npm install --ignore-scripts
npm test
```

Quando os pacotes estiverem publicados, a instalação será:

```bash
npm install @diegobelarmino/actus-api @whiskeysockets/baileys
```

```js
const { createActusApi } = require('@diegobelarmino/actus-api');

const api = createActusApi({ authDir: './auth_states' });

api.on('qr', ({ instanceName, qr }) => console.log(instanceName, qr));
api.on('status', ({ instanceName, status }) => console.log(instanceName, status));

await api.connect('empresa-1');
```

Veja a configuração completa em [`packages/actus-api`](./packages/actus-api).

Mantenha `auth_states/` fora do controle de versão: é lá que ficam as
credenciais da sessão. Para reportar falhas de segurança, use o canal privado do
[`SECURITY.md`](./SECURITY.md).

## GitHub Packages

Os pacotes também podem ser publicados no GitHub Packages (registry
`npm.pkg.github.com`) pelo workflow manual `publish-github.yml`. O npm exige
autenticação mesmo para pacotes públicos:

```bash
# .npmrc do projeto (ou ~/.npmrc)
# @diegobelarmino:registry=https://npm.pkg.github.com
# //npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
npm install @diegobelarmino/actus-api
```

O `GITHUB_TOKEN` precisa de `read:packages` (um PAT classic ou fine-grained com
permissão de leitura de pacotes). A publicação é feita pelo workflow
`publish-github.yml` (Actions → "Publicar pacote no GitHub Packages"), por pacote.

## Documentação

- [ROADMAP.md](./ROADMAP.md) — o que está pronto e os próximos pacotes
- [CHANGELOG.md](./CHANGELOG.md) — histórico de versões
- [CONTRIBUTING.md](./CONTRIBUTING.md) — como rodar os testes e enviar mudanças
- [SECURITY.md](./SECURITY.md) — como reportar vulnerabilidades
