# 0002. SQLite com `node:sqlite`, Drizzle pelo `sqlite-proxy` e migrações em SQL

- Status: aceito
- Data: 14/12/2026

## Contexto

O briefing exige que o app instale no Windows sem compilador nativo (sem node-gyp). Bibliotecas como `better-sqlite3` dependem de binários nativos. O plano previa gerar as migrações com o `drizzle-kit`, mas o esbuild antigo que ele traz quebrava o `npm install` no Windows com ENOENT ou EBUSY.

## Decisão

- Usar o SQLite **embutido no Node** (`node:sqlite`, `DatabaseSync`).
- Usar o **Drizzle ORM pelo driver `sqlite-proxy`**, com um adaptador curto em `server/db/database.ts` que repassa as consultas ao `node:sqlite`.
- **Remover o `drizzle-kit`.** As migrações são arquivos SQL escritos à mão em `server/db/migrations/NNNN_nome.sql`. Na inicialização, o servidor aplica os que faltam, em ordem, e registra cada um na tabela `schema_migrations`.
- Usar WAL e `foreign_keys = ON`.

## Consequências

- `npm install` não compila nada.
- O schema existe em dois lugares: o SQL da migração e `server/db/schema.ts`. O teste `server/db/database.test.ts` confere que os dois batem. Quem mudar um precisa mudar o outro.
- O backup leva a versão da última migração aplicada.
- Plano C, se o `node:sqlite` mudar de forma incompatível: `@libsql/client`, que tem binário pré-compilado para Windows.
