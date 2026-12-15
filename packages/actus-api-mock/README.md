# @diegobelarmino/actus-api-mock

WhatsApp falso, em memória, para testar bot sem número real, sem QR e sem rede.

> **Status:** ainda não publicado no npm — a primeira publicação é manual e está
> pendente. Enquanto isso, use o pacote a partir do monorepo (`packages/actus-api-mock`).

```bash
npm install --save-dev @diegobelarmino/actus-api-mock
```

## Por quê

Testar envio hoje significa número descartável, QR na tela e espera de conexão.
Com o mock, o teste roda em milissegundos e falha de forma determinística — inclusive
quando você **quer** que o envio falhe.

## Uso

```js
const { createMockSocket } = require('@diegobelarmino/actus-api-mock');
const { createSender } = require('@diegobelarmino/actus-api-send');

const sock = createMockSocket();
const enviar = createSender({ sock, intervaloMs: 0, jitterMs: 0, dormir: async () => {} });

await enviar.texto('11999999999', 'Oi');
sock.enviadas; // [{ id: 'MOCK-1', jid: '5511999999999@s.whatsapp.net', conteudo: { text: 'Oi' }, ... }]
```

## Injetando falha

```js
const sock = createMockSocket();
sock.falharProximas(2, new Error('timed out'));

await enviar.texto('11999999999', 'Oi'); // 3ª tentativa funciona
sock.enviadas.length; // 1
```

O erro permanente também funciona como no real — e o `actus-api-send` não repete:

```js
sock.falharProximas(1, new Error('item-not-found'));
```

## Simulando mensagem recebida

```js
sock.ev.on('messages.upsert', ({ messages }) => {
  console.log(messages[0].message.conversation);
});

sock.receber('5511999999999@s.whatsapp.net', 'bom dia');
```

## API

| Membro | Para que serve |
| --- | --- |
| `sendMessage(jid, conteudo)` | registra e devolve `{ key: { id } }` |
| `enviadas` | histórico em ordem |
| `ultima` | atalho para a última mensagem |
| `receber(jid, texto)` | emite `messages.upsert` como entrada |
| `falharProximas(n, erro?)` | enfileira falhas para as próximas chamadas |
| `profilePictureUrl(jid)` | URL fake, ou `null` com `semFoto` |
| `limpar()` | zera histórico e fila de falhas |

Opções do `createMockSocket`:

| Opção | Padrão | Efeito |
| --- | --- | --- |
| `latenciaMs` | `0` | atraso antes de responder |
| `falhas` | `[]` | falhas iniciais |
| `semFoto` | `false` | `profilePictureUrl` devolve `null` |
| `id` | número fake | `user.id` |
| `delay` | `setTimeout` | troca o mecanismo de espera (teste de tempo) |

## Licença

MIT
