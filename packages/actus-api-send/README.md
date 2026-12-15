# @diegobelarmino/actus-api-send

Envio de WhatsApp que não perde mensagem e não queima o número.

Complemento do [`@diegobelarmino/actus-api`](../actus-api/README.md): normaliza o
número, respeita uma cadência entre envios, tenta de novo quando a falha é de rede
e devolve relatório por item no lote. Zero dependência de runtime.

## Instalação

> **Status:** ainda não publicado no npm — a primeira publicação é manual e está
> pendente. Enquanto isso, use os pacotes a partir do monorepo
> (`packages/actus-api-send` e `packages/actus-api`).

```bash
npm install @diegobelarmino/actus-api-send @diegobelarmino/actus-api
```

## Uso rápido

```js
const { createActusApi } = require('@diegobelarmino/actus-api');
const { createSender } = require('@diegobelarmino/actus-api-send');

const api = createActusApi({ authDir: './auth_states' });
await api.connect('empresa-1');
await api.waitForOpen('empresa-1');

const enviar = createSender({
  api,
  instancia: 'empresa-1',
  intervaloMs: 1200, // 50/min com folga
  jitterMs: 400,
  tentativas: 3,
  aoTentarDeNovo: ({ tentativa, jid, erro }) =>
    console.log(`retry ${tentativa} ${jid}: ${erro.message}`),
});

await enviar.texto('+55 (11) 99999-9999', 'Pedido confirmado.');
```

Também aceita socket direto, útil quando você já tem o `sock` na mão:

```js
const enviar = createSender({ sock });
```

## O que ele resolve

| Problema | Como |
| --- | --- |
| Número com máscara, `+`, sem DDI | `paraJid()` normaliza e valida |
| Número inválido no meio do lote | erro por item no relatório, sem derrubar o resto |
| Queda de socket no meio do envio | retry com backoff exponencial + jitter |
| Erro que não adianta repetir (401/403, número inexistente) | não tenta de novo |
| Rajada de envios | cadência serial com jitter, nunca fura a fila |
| "Enviei?" | cada item volta com `ok`, `tentativas`, `mensagemId` |

## API

### `createSender(opcoes)`

| Opção | Padrão | Descrição |
| --- | --- | --- |
| `sock` | — | socket Baileys (ou qualquer objeto com `sendMessage`) |
| `api` + `instancia` | — | alternativa ao `sock`: resolve via `actus-api` |
| `intervaloMs` | `1200` | intervalo mínimo entre envios |
| `jitterMs` | `400` | variação aleatória somada ao intervalo |
| `tentativas` | `3` | tentativas por mensagem |
| `backoffMs` | `800` | base do backoff exponencial |
| `backoffMaxMs` | `15000` | teto do backoff |
| `aoTentarDeNovo` | — | callback a cada nova tentativa |

### `enviar.texto(destino, texto, extras?)`

```js
const { id, jid, tentativas } = await enviar.texto('11999999999', 'Oi');
```

### `enviar.conteudo(destino, conteudo, extras?)`

Passa qualquer payload do Baileys — imagem, áudio, botão, lista:

```js
await enviar.conteudo('120363000000000000@g.us', {
  image: { url: './comprovante.png' },
  caption: 'Seu comprovante',
});
```

### `enviar.lote(itens, { concorrencia })`

```js
const relatorio = await enviar.lote([
  { id: 'pedido-1', para: '11999999999', texto: 'Saiu para entrega' },
  { id: 'pedido-2', para: '11888888888', texto: 'Entregue' },
]);

// [{ id: 'pedido-1', para: '5511999999999@s.whatsapp.net', ok: true, tentativas: 1, mensagemId: '...' }, ...]
```

Falha em um item não interrompe os outros. Passe `continuarEmErro: false` para
parar no primeiro erro.

## Utilitários

```js
const { paraJid, ehGrupo, numeroDe } = require('@diegobelarmino/actus-api-send');

paraJid('+55 (11) 99999-9999'); // '5511999999999@s.whatsapp.net'
paraJid('120363000000000000@g.us'); // devolve igual
ehGrupo('120363000000000000@g.us'); // true
numeroDe('5511999999999@s.whatsapp.net'); // '5511999999999'
```

## O que ele **não** faz

- Não gerencia sessão nem QR — isso é do `actus-api`.
- Não interpreta webhook de status de entrega.
- Não decide política de opt-in. Enviar para quem não pediu é problema seu
  (e do seu número).

## Regras do pacote

- CJS + JSDoc, sem build, sem dependência de runtime
- Teste com `node:test` — `npm test`
- `actus-api` é peer opcional: dá para usar só com um socket

## Licença

MIT
