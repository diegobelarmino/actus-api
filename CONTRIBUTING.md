# Contribuindo

Obrigado por ajudar. Este monorepo tem uma regra: **cada pacote resolve uma dor
real e pode ser publicado sozinho**.

## Antes de abrir PR

```bash
npm install
npm test
```

Todos os testes precisam passar em Node 18, 20 e 22.

## Novos pacotes

- Nome: `@diegobelarmino/actus-api-<coisa>` (ex.: `@diegobelarmino/actus-api-mock`).
- Zero dependência de runtime quando possível.
- CommonJS + JSDoc (o ecossistema WhatsApp é majoritariamente CJS).
- README com: problema → solução → exemplo de 10 linhas.
- Teste com `node:test`, sem mocks de rede reais.
- Não copie código do CRM/Actus privado: reimplemente o padrão de forma genérica.

## Commits

Use mensagens curtas e no imperativo:

```
feat(session): add watchdog cooldown
fix(profile-pic): resolve @lid before query
docs(readme): document qr event
```

## Publicação

Cada pacote é publicado individualmente:

```bash
cd packages/actus-api
npm publish --access public
```
