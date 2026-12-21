# 0019. O app nas cores do logo

- Status: aceito (atualiza a cor do ADR 0017; o resto do horário nobre continua)
- Data: 16/12/2026

## Contexto

Com o logo Page-Step (ADR 0018), você pediu: "adapte o app a essas cores da logo". O logo tem quatro cores: tinta `#0F1B33`, azul `#2E6BFF`, âmbar `#FFAE34` e papel `#F7F4EE`. O app usava um azul-noite (`#14162e`), um cinza-azulado de dia e botões sem cor própria.

## Decisão

**A moldura vira a tinta e o papel do logo.**
- **Tema claro:** fundo papel `#F7F4EE`, cartões brancos e texto na tinta `#0F1B33`.
- **Tema escuro:** fundo na tinta `#0F1B33` e texto no papel `#F7F4EE`.
- As bordas e os tons secundários saem da mesma família.

**A ação principal ganha o azul do logo.** Os botões primários e os links deixam de ser neutros:
- **Claro:** botão `#2456E6` com texto branco (5,9:1). O azul exato do logo daria 4,50:1 com o branco, no limite do mínimo, por isso o botão usa um tom um pouco mais fundo. Links em `#1F4FD8`.
- **Escuro:** botão `#5A85FF` com texto na tinta (5,1:1) e links em `#8FB0FF`.

**O âmbar marca onde você está.** No tema escuro, o anel de foco é o âmbar do logo (9,3:1 sobre a tinta). No claro, o âmbar sobre o papel não chega a 3:1, então o foco usa a tinta.

**O logo entra no app.**
- O `Wordmark` desenha o logo com os caminhos que `npm run logo:build` gera em `client/src/components/brand/logo-art.ts`.
- A lombada, a primeira página e o nome usam a cor do texto: tinta no claro, papel no escuro. O azul e o âmbar ficam.
- O favicon do app é o favicon do ADR 0018.
- Sai a pequena tela de barras de cor (`ColorBars`).

**O conteúdo continua com as séries.** As oito barras de cor ficam, porque elas dizem qual é a série e o app precisa de oito cores distintas. Mudaram só três coisas:
- a tinta por cima das barras virou a tinta do logo;
- a barra "nuvem" virou um tom claro do azul do logo (`#8FB0FF`);
- a barra neutra virou um tom do papel (`#D9D4C8`).

## Consequências

- `tokens.node.test.ts` confere o contraste nos dois temas: passa em tudo.
- O teste do logo também confere que `logo-art.ts` e `client/public/favicon.svg` batem com o gerador. Para mudar o logo do app, mude `scripts/logo/spec.ts` e rode `npm run logo:build`.
- A regra "moldura neutra" do ADR 0017 passa a ser "moldura na tinta e no papel do logo, ação principal no azul". O resto (no máximo uma tela por página, sem caixa alta, sem sombra em cartões, um só movimento automático) continua.
- Conferido no navegador nos dois temas, em 1280 px e em largura de celular: Início, onboarding e Baralhos.
