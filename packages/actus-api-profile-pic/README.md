# @diegobelarmino/actus-api-profile-pic

Foto de perfil do WhatsApp, sem as três armadilhas que quebram em produção:

1. **`pps.whatsapp.net` expira e dá 403 no browser.** O pacote baixa e persiste o
   arquivo; você nunca devolve a URL do CDN para o frontend.
2. **Contato `@lid` não responde à query de foto.** O pacote resolve LID → PN
   usando `sock.signalRepository.lidMapping.getPNForLID`.
3. **Cache quebrado.** Cache positivo com TTL + cache negativo para contato sem
   foto, e falha de download **não** vira cache negativo.

Zero dependências de runtime. Node 18+.

## Instalação

> **Status:** ainda não publicado no npm — a primeira publicação é manual e está
> pendente. Enquanto isso, use o pacote a partir do monorepo (`packages/actus-api-profile-pic`).

```bash
npm install @diegobelarmino/actus-api-profile-pic
```

Funciona com qualquer socket que exponha `profilePictureUrl` — o adaptador
padrão é o Baileys.

## Uso rápido

```js
const makeWASocket = require('@whiskeysockets/baileys').default;
const {
  createProfilePicService,
  createLocalStorage,
} = require('@diegobelarmino/actus-api-profile-pic');

const sock = makeWASocket({ /* ... */ });

const service = createProfilePicService({
  getSocket: () => sock,
  storage: createLocalStorage({
    dir: './uploads/profile_pics',
    publicPath: '/uploads/profile_pics',
  }),
});

const foto = await service.get('5511999999999'); // ou '5511...@s.whatsapp.net'
if (foto) {
  console.log(foto.url);        // /uploads/profile_pics/5511..._s.whatsapp.net.jpg
  console.log(foto.contentType);// image/jpeg
  console.log(foto.cached);     // true na segunda chamada
}
```

`get()` devolve `null` quando o contato não tem foto ou esconde a foto — isso é
normal e fica em cache negativo para não martelar o WhatsApp.

## Storage

O pacote traz dois adaptadores e aceita qualquer objeto com a mesma interface:

```js
{
  put(key, buffer, { contentType }) {},
  get(key) {},            // → { buffer, contentType } | null
  has(key) {},            // → boolean
  delete(key) {},         // opcional
  publicUrl(key) {},      // → URL/caminho servível
}
```

- `createMemoryStorage()` — testes e cache curto.
- `createLocalStorage({ dir, publicPath })` — disco.

Para S3/R2, implemente a interface usando seu SDK. Regra de ouro: `publicUrl()`
deve devolver um caminho **servido pelo seu backend**, nunca a URL assinada do
WhatsApp.

## API

### `createProfilePicService({ getSocket, storage, ttlMs?, download?, logger?, now? })`

- `get(jid, { force? })` → `{ jid, url, buffer, contentType, cached } | null`
- `invalidate(jid)` — força nova consulta na próxima chamada.
- `remove(jid)` — apaga memória + storage.
- `ttlMs` — padrão 24h.

### `fetchProfilePictureUrl(sock, jid, { type?, timeoutMs?, resolveLid? })`

Consulta crua. Devolve a URL do CDN ou `null`. Erros de rede são propagados;
`401/403/404` e `item-not-found` viram `null`.

### `downloadImage(url, { fetchImpl?, timeoutMs?, maxBytes?, headers? })`

Valida status, `content-type` (`image/*`) e tamanho. É o que impede salvar uma
página de erro 403 como se fosse `.jpg`.

## Integração com Express

```js
const { createLocalStorage } = require('@diegobelarmino/actus-api-profile-pic');
const storage = createLocalStorage({ dir: './uploads/profile_pics', publicPath: '/api/v1/profile-pics' });

app.get('/api/v1/profile-pics/:file', async (req, res) => {
  const obj = await storage.get(req.params.file);
  if (!obj) return res.status(404).end();
  res.setHeader('Content-Type', obj.contentType || 'image/jpeg');
  res.setHeader('Cache-Control', 'public, max-age=604800');
  res.end(obj.buffer);
});
```

## Decisões de design

- **Nunca persistir URL de CDN.** Ela é assinada, expira e vaza um identificador
  temporário do WhatsApp.
- **LID primeiro.** Em 2026 a maioria dos contatos chega como `@lid`; sem resolver
  para PN a consulta simplesmente não retorna nada.
- **Timeout explícito.** `profilePictureUrl` sem timeout pode pendurar a request
  até o cliente desistir.
- **Falha ≠ ausência.** Um 403 do CDN é transitório; não deve impedir nova
  tentativa por 24h.

## Licença

MIT.
