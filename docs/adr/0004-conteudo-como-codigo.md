# 0004. Conteúdo como código

- Status: aceito
- Data: 14/12/2026

## Contexto

O conteúdo (temporadas, marcos e, nas próximas fases, episódios, exercícios e cards) precisa de fonte, status do relatório e status do link. O briefing proíbe inventar URL, data ou estatística. Um conteúdo com campo faltando ou errado não pode chegar à tela.

## Decisão

- O conteúdo fica em `content/` como YAML (e MDX a partir da Fase 3), versionado no git.
- Os schemas Zod ficam em `shared/schemas/content.ts`.
- O servidor valida tudo ao iniciar (`server/content/load.ts`) e não sobe se algo estiver errado.
- `npm run content:validate` faz a mesma validação e faz parte do `npm run check`.
- Cada item traz `source`, o status no relatório e, quando houver link, `link_verificado`. O que não foi conferido fica `false` e vai para `docs/PENDENCIAS-DE-VERIFICACAO.md`.

## Consequências

- Corrigir uma data ou um link é editar um arquivo, sem mexer no código.
- O conteúdo passa por revisão como código (diff no commit).
- O banco guarda só o progresso. O backup não inclui o conteúdo, que vem do repositório.
