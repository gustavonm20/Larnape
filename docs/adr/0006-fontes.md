# 0006. Tipografia e licenças das fontes

- Status: aceito
- Data: 14/12/2026

## Contexto

O app precisa funcionar offline e não pode chamar serviços de terceiros sem necessidade. A leitura longa pede uma fonte muito legível, e o tema de "série" pede uma fonte de roteiro para títulos e códigos.

## Decisão

- **Atkinson Hyperlegible Next** (400 e 700) para o texto, pensada para legibilidade.
- **JetBrains Mono** (500 e 700) para a marca, os "slugs" de cena, códigos e números.
- As duas têm licença **SIL Open Font License 1.1** e vêm pelos pacotes `@fontsource`, importados em `client/src/main.tsx`. Os arquivos entram no build, sem CDN.

**Atualização em 15/12/2026 (ADR 0015):** os títulos de página passaram a usar **Courier Prime** (700), a fonte feita para roteiros, também sob a SIL OFL 1.1, via `@fontsource/courier-prime`. A JetBrains Mono ficou só para código.

**Atualização em 16/12/2026 (ADR 0017):** a Courier Prime saiu. Os títulos e os números grandes usam a **Unbounded** (variável, SIL OFL 1.1), via `@fontsource-variable/unbounded`, só com o pedaço latino carregado.

## Consequências

- Nenhuma requisição externa para fontes. A CSP não precisa liberar outro domínio.
- Só os pesos usados são importados, para manter o build pequeno.
- A OFL permite empacotar e distribuir as fontes junto com o app, desde que não sejam vendidas sozinhas.
