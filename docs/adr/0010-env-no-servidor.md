# 0010. O servidor lê o `.env` sozinho

- Status: aceito
- Data: 14/12/2026

## Contexto

Os scripts usavam `node --watch --env-file-if-exists=.env`. No Windows, essa combinação faz o `--watch` vigiar a pasta inteira do projeto. Cada gravação no banco (`data/larnape.db-wal` e `-shm`) reiniciava o servidor, que gravava de novo ao subir, num laço sem fim.

## Decisão

- `server/main.ts` lê o `.env` opcional com `process.loadEnvFile`, se o arquivo existir.
- O script `dev:server` vigia só o que importa: `--watch-path=server --watch-path=shared --watch-path=content`.
- O `npm start` também não passa mais `--env-file`.

## Consequências

- Gravar no banco não reinicia mais o servidor em desenvolvimento.
- Mudar o `.env` em desenvolvimento pede reiniciar o `npm run dev` à mão.
- O `.env` continua opcional e fora do git. O `.env.example` documenta as variáveis.
