# Política de segurança

## Versões suportadas

Correções de segurança saem na última versão publicada de cada pacote. Versões
anteriores a `0.1.0` não são suportadas.

| Pacote | Suporte |
| --- | --- |
| `@diegobelarmino/actus-api` | `0.1.x` |
| `@diegobelarmino/actus-api-send` | `0.1.x` |
| `@diegobelarmino/actus-api-mock` | `0.1.x` |
| `@diegobelarmino/actus-api-profile-pic` | `0.1.x` |
| `@diegobelarmino/n8n-nodes-actus` | `0.1.x` |

## Como reportar uma vulnerabilidade

**Não abra issue pública para falhas de segurança.** Use o canal privado do
GitHub:

1. Acesse <https://github.com/diegobelarmino/actus-api/security/advisories/new>
2. Descreva o impacto, a versão afetada e um passo a passo de reprodução mínima.

Se preferir, abra um issue **sem detalhes** pedindo contato e combinamos o canal.
Retornamos em até 72 horas úteis.

## Escopo

Estão no escopo, entre outros:

- vazamento de credenciais de sessão (`creds.json`, `keys.json`) ou de chaves de API
- execução de código a partir de entrada não confiável (JID, payload, URL)
- SSRF ou path traversal em `actus-api-profile-pic`
- falhas no lock de instância que permitam dois processos no mesmo socket

Fora do escopo:

- bloqueios e bans aplicados pelo WhatsApp por uso indevido
- engenharia social e ataques físicos
- problemas em dependências de terceiros (reporte ao projeto de origem)

## Segredos neste repositório

- Nenhuma credencial real é versionada: as sessões ficam em `auth_states/`,
  ignorada pelo `.gitignore`; exemplos usam números e chaves fictícios.
- Se você encontrou um segredo commitado, trate como vazado: remova do código,
  rotacione a credencial e reporte pelo canal privado. Remover só do `HEAD` não
  basta — o histórico continua exposto.

## Boas práticas para quem usa os pacotes

- Mantenha `authDir` fora do controle de versão e com acesso restrito ao processo.
- Nunca exponha `X-API-Key` no frontend; o node do n8n guarda a chave como campo
  sensível.
- Não devolva URLs do CDN do WhatsApp para o usuário final — use o storage do
  `actus-api-profile-pic`.
