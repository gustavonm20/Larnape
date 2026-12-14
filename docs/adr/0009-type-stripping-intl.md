# 0009. Type stripping do Node e `Intl` no lugar do date-fns

- Status: aceito (muda o plano da Fase 0, que previa `date-fns` e `@date-fns/tz`)
- Data: 14/12/2026

## Contexto

O servidor é TypeScript. Rodar `.ts` costumava exigir `tsx`, `ts-node` ou um build. O Node 26 remove os tipos sozinho (*type stripping*). Para datas, o plano previa `date-fns` com fuso, mas o app só precisa de datas ISO, somar dias, meses e anos, achar o dia local em America/Sao_Paulo e formatar em pt-BR.

## Decisão

- O servidor roda direto com `node server/main.ts`, sem build e sem carregador extra.
  - Só sintaxe que pode ser apagada: sem `enum`, `namespace` nem propriedades de parâmetro (`erasableSyntaxOnly`).
  - Imports relativos com a extensão `.ts` (`allowImportingTsExtensions`) e `import type` para tipos (`verbatimModuleSyntax`).
- As datas são strings ISO (`YYYY-MM-DD` e `YYYY-MM`) com aritmética em UTC em `shared/domain/calendar.ts`. O dia local e a formatação em pt-BR usam `Intl.DateTimeFormat` com o fuso `America/Sao_Paulo`.
- O app aceita datas **entre 2000 e 2100** (`isAppDate` e `isAppMonth`). O campo de data do navegador produz anos como `0204` enquanto você digita, e a validação recusa esses valores em vez de quebrar a tela.

## Consequências

- Uma dependência a menos e nenhum passo de build no servidor.
- O cliente passa pelo Vite, que também remove os tipos.
- As funções de data são poucas e testadas, inclusive para anos com menos de 4 dígitos, que o `Date.UTC` trataria como 1900+.
- Se surgir uma necessidade de datas mais complexa (recorrência, fusos diversos), reavaliar o `date-fns`.
