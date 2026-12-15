# AGENTS.md

Instruções para agentes que trabalharem neste monorepo.

## Comandos

```bash
npm install --ignore-scripts     # instala as workspaces
npm test                         # roda os testes de todos os pacotes
npm pack -w <pacote> --dry-run   # confere o tarball antes de publicar
```

## Regras

- **CJS + JSDoc**, sem build, salvo o pacote do n8n (TypeScript → `dist/`).
- **Zero dependência de runtime** nos pacotes de WhatsApp; `node:test` para testes.
- `actus-api` é peer **opcional**: os pacotes devem funcionar com um socket qualquer.
- Todo pacote tem README, teste e exemplo executável.
- Nada de código do CRM: só padrões genéricos e reimplementações limpas.
- Node >= 18.
- Publicação no npm é por pacote; a primeira versão precisa de aprovação manual
  (staged publishing) e as seguintes saem por Trusted Publishing. Estado atual:
  `n8n-nodes-actus` está publicado em 0.1.0; os quatro pacotes principais ainda
  aguardam a primeira publicação manual.

## Estrutura

```text
packages/actus-api/                motor de sessões + adaptador Baileys
packages/actus-api-profile-pic/    foto de perfil resiliente
packages/actus-api-send/           envio com cadência, retry e lote
packages/actus-api-mock/           socket falso para testes
packages/n8n-nodes-actus/          nodes do n8n (TypeScript)
```

## Armadilhas conhecidas

- Socket fechado no meio do envio: retry só para erro transitório.
- `-` não existe aqui, mas JID de grupo (`@g.us`) não pode ser normalizado como telefone.
- O node do n8n lê `dist/`; esqueça o build e ele não carrega.
- `publishConfig.provenance` quebra publish local; provenance só via OIDC no CI.
