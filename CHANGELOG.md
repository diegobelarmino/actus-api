# Changelog

Mudanças relevantes do monorepo. Cada pacote tem versão própria e é publicado
separadamente no npm.

## [Não lançado]

### Repositório e segurança

- `auth_states/`, `auth_info/` e arquivos de sessão entram no `.gitignore`.
- `SECURITY.md` com canal privado para vulnerabilidades.
- Dependabot semanal para npm e mensal para Actions.
- Templates de issue e pull request.
- Metadados de npm (`homepage`, `bugs`, `author`) nos cinco pacotes.
- Credencial do n8n sem domínio do fornecedor por padrão: `baseUrl` usa
  `https://sua-instancia.exemplo` como placeholder.
- `n8n-workflow` atualizado para `^3.5.3` (remove `form-data@4.0.0` vulnerável).
- `npm audit --omit=dev` limpo; resta um aviso `high` de `zod` que só existe nas
  dependências de desenvolvimento do `n8n-workflow` e será resolvido quando o
  n8n migrar para o zod 4.
- CI passa a conferir o tarball de cada pacote com `npm pack --dry-run`.
- `ROADMAP.md` sincronizado com o estado real de publicação.
- README e ROADMAP corrigidos: apenas `@diegobelarmino/n8n-nodes-actus` está
  publicado no npm; os quatro pacotes principais aguardam a primeira publicação manual.
- Nota de status de publicação adicionada aos READMEs dos quatro pacotes principais.
- Seção interna de estratégia removida do README e do ROADMAP (preservada em `divulgacao/`).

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
