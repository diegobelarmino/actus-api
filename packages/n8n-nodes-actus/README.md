# @diegobelarmino/n8n-nodes-actus

Nodes do [n8n](https://n8n.io) para a **Actus API**: envio de WhatsApp, status de
digitando/gravando e consulta de instância — sem `HTTP Request` montado à mão, sem
copiar `X-API-Key` em cada node.

## Instalação

No n8n: **Settings → Community Nodes → Install** e informe:

```text
@diegobelarmino/n8n-nodes-actus
```

Em instalação self-hosted via linha de comando:

```bash
cd ~/.n8n
npm install @diegobelarmino/n8n-nodes-actus
```

Depois reinicie o n8n.

## Credencial

Crie uma credencial **Actus API**:

| Campo | Exemplo |
| --- | --- |
| URL da API | `https://app.actussistemas.com` (sem `/api/v1`) |
| API Key | a chave enviada no header `X-API-Key` |

O teste da credencial chama `GET /api/v1/whatsapp/instances`.

## Operações

| Operação | Rota usada | Corpo |
| --- | --- | --- |
| Enviar Texto | `POST /api/v1/whatsapp-async/instances/{id}/send-message` | `{ chatId, message, messageType: "text" }` |
| Enviar Imagem | `POST /api/v1/whatsapp-async/instances/{id}/send-media` | `{ chatId, url, mediaType: "image", caption }` |
| Enviar Vídeo | idem | `mediaType: "video"` |
| Enviar Áudio | idem | `mediaType: "audio"` |
| Enviar Documento | idem | `mediaType: "document"`, `fileName` |
| Status Digitando | `POST /api/v1/whatsapp/instances/{id}/typing` | `{ chatId, delay, presence: "composing" }` |
| Status Gravando | idem | `{ chatId, delay, presence: "recording" }` |
| Consultar Instância | `GET /api/v1/whatsapp/instances/{id}/health` | — |
| Requisição Personalizada | caminho livre | método + JSON |

Cada item devolve `{ operacao, sucesso, resposta }`.

### Equivalência com o workflow antigo

O node substitui exatamente os dois `HTTP Request` do fluxo:

```text
POST {{baseUrl}}/api/v1/whatsapp/instances/{{id}}/typing
     { "chatId": "{{numero}}", "delay": 1000, "presence": "composing" }
POST {{asyncSendEndpoint}}
     { "chatId": "{{numero}}", "message": "...", "messageType": "text" }
```

## Operações que não têm rota confirmada

`Marcar como Lido`, `Enviar Localização`, `Enviar Contato`, `Listar Conversas` e
`Buscar Mensagens` existem em integrações antigas, mas não têm rota pública
documentada na Actus. Em vez de inventar endpoint, use **Requisição
Personalizada** — quando a rota for confirmada, essas operações entram como
primeira classe.

## Desenvolvimento

```bash
npm install
npm run build     # gera dist/
npm run typecheck
```

O pacote é TypeScript compilado para CommonJS. O n8n lê os caminhos declarados em
`package.json` → `n8n`. O `dist/` não é versionado: o build roda no
`prepublishOnly`.

## Licença

MIT
