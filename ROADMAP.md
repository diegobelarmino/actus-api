# Roadmap — Actus API

Ordem pensada para **adoção real**, não para volume de código. Cada pacote é
publicável sozinho no npm e resolve uma dor que já apareceu em produção.

## 1. `actus-api` (motor de sessões) ✅ v0.1

**Dor:** manter N instâncias online sem Bad MAC, sem dois processos no mesmo
socket, com reconexão, keepalive, watchdog e shutdown limpo.

**Entregue:**
- `createActusApi({ authDir, session, store })`
- auth state em disco (multi-file) com store plugável
- lock por instância (arquivo)
- reconexão com backoff + jitter
- keepalive e health check
- watchdog de instância crítica
- eventos `qr`, `status`, `error`, `reconnect`
- shutdown gracioso

**Próximos:**
- [ ] store Redis e Postgres
- [ ] métricas prontas para OpenTelemetry
- [ ] exemplo de servidor HTTP com QR (hoje é só trecho no README)
- [x] publicar `0.1.0` no npm

---

## 2. `actus-api-profile-pic` ✅ v0.1

**Dor:** foto do WhatsApp some, dá 403, LID não resolve, cache quebrado.

**Entregue:** LID→PN, download validado, storage memória/disco, cache
positivo/negativo, TTL, `invalidate`/`remove`.

**Próximos:**
- [ ] adaptador R2/S3 oficial
- [ ] exemplo executável em `examples/`
- [x] CI em Node 18/20/22
- [ ] release automático via Trusted Publishing (hoje é manual)

---

## 3. `actus-api-mock` ✅ v0.1

**Dor:** testar bot exige número real; testes são flaky e podem banir conta.

**Entregue:**

```js
const { createMockSocket } = require('@diegobelarmino/actus-api-mock');

const sock = createMockSocket({ latenciaMs: 0 });
await sock.sendMessage('5511...@s.whatsapp.net', { text: 'oi' });
sock.enviadas.length; // 1
sock.receber('5511...@s.whatsapp.net', 'bom dia');
```

- socket fake com `sendMessage`, `profilePictureUrl` e `ev.on`
- eventos `messages.upsert` (envio e recebimento)
- injeção de falha com `falharProximas(n, erro)`
- helpers de asserção (`enviadas`, `ultima`, `limpar`)
- `node:test` nos testes do próprio pacote

**Próximos:**
- [ ] fixtures de imagem, áudio e documento
- [ ] eventos de `connection.update`
- [ ] receita de integração com Vitest

---

## 4. `actus-api-store-redis` / `actus-api-store-postgres` 📋

**Dor:** SaaS com N empresas e N instâncias precisa isolar auth state, rotacionar
sessão, mapear empresa → instância e limpar sessão órfã.

**Entregáveis:**
- interface `SessionStore` (get/set/delete/lock)
- adaptadores Redis e Postgres
- TTL e limpeza de órfãs
- criptografia opcional do `creds.json`
- migração de `auth_info` em disco

---

## 5. `actus-api-webjs-compat` 📋

**Dor:** quem usa `whatsapp-web.js` quer migrar sem reescrever tudo.

**API alvo:**

```js
const client = createCompatClient(sock);
await client.sendMessage('5511...@c.us', 'oi');
client.on('message', handler);
```

**Entregáveis:**
- shim de `Client`, `Message`, `Chat`
- conversão `@c.us` ↔ `@s.whatsapp.net`
- eventos equivalentes
- guia de migração

---

## 6. `actus-api-bot-kit` 📋

**Dor:** todo bot reimplementa middleware, estado de conversa, comandos e plugins.

**API alvo:**

```js
const bot = createBot(sock);
bot.use(logger());
bot.command('ping', (ctx) => ctx.reply('pong'));
bot.on('message', (ctx) => {});
```

**Entregáveis:** middleware chain, sessão por contato, comandos, plugins, rate
limit e deduplicação.

---

## 7. `actus-api-cli` 📋

**Dor:** operações em lote sempre viram script solto.

```bash
actus export --instance ativo_1 --chat 5511... --format json
actus send --instance ativo_1 --to 5511... --text "oi"
actus status --instance ativo_1
```

---

## 8. `actus-api-otel` 📋

**Dor:** produção sem visibilidade de reconexão, latência de envio e falhas de
sessão.

**Entregáveis:** spans de conexão/envio/recebimento, métricas
`wa.connected`, `wa.reconnect.count`, `wa.send.duration`, atributos sem PII.

---

## Checklist de publicação (todos)

- [x] licença MIT no pacote
- [x] README com problema → solução → exemplo de 10 linhas
- [x] `node --test` no CI (18/20/22)
- [x] `npm publish --access public` (0.1.0 em 2026-12-04)
- [x] GitHub topics: `whatsapp`, `whatsapp-api`, `baileys`, `actus-api`
- [x] issue/PR templates + `CONTRIBUTING.md` + `SECURITY.md`
- [ ] responder issues em < 48h (isso gera os 20+ contribuidores)

## Como isso conversa com o Claude for Open Source

| Pacote | Critério que pode destravar |
| --- | --- |
| `actus-api` / `profile-pic` / `mock` | 500+ dependentes ou 200k downloads/mês |
| stores / webjs-compat | "ecossistema depende silenciosamente" (trilha discricionária) |
| todos | 20+ contribuidores externos no repo (community builder) |

A trilha mais controlável continua sendo **100+ PRs mergeados em repos alheios**
(Baileys, whatsapp-web.js, SDKs MCP) — os pacotes são o segundo cavalo.
