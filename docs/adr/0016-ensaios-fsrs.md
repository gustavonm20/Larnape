# 0016. Ensaios com FSRS, cards bilíngues e exportação para o Anki

- Status: aceito
- Data: 16/12/2026

## Contexto

A etapa 2.3 traz os Ensaios: revisão espaçada de flashcards. O plano já tinha escolhido o `ts-fsrs` e pedia exportação compatível com o Anki, mas faltava decidir três coisas: onde fica o texto dos cards (o app tem dois idiomas, ADR 0014), o que é "vencido hoje" e como as revisões contam para o dia.

## Decisão

- **Agendamento:** `ts-fsrs` 6 (MIT; a dependência `srs-kit` é BSD-3-Clause), com a retenção desejada padrão de 90% e uma pequena variação aleatória (*fuzz*) para os cards adicionados juntos não voltarem sempre juntos. O app só envolve a biblioteca em `shared/domain/review.ts`, com funções puras e o "agora" como parâmetro.
- **Vencido hoje:** um card em revisão vence no dia inteiro da sua data (respeitando a virada às 3 h), como no Anki. Um card em aprendizado volta no minuto exato. Quando não sobra mais nada, os cards em aprendizado que voltam em até 20 minutos aparecem antes.
- **Novos por dia:** até 10, marcado como sugestão (`NEW_CARDS_PER_DAY`). Poucos novos por dia mantêm leves as revisões das semanas seguintes.
- **Texto dos cards:**
  - Os cards de baralho ficam em `content/baralhos.yaml` já nos dois idiomas (`pt` e `en`), fora do dicionário da interface.
  - No banco, um card de baralho guarda só de onde veio (`deck_id`, `source_id`) e o agendamento. O texto é lido do conteúdo na hora de mostrar, então uma correção no baralho chega a todos sem perder o histórico.
  - Os cards próprios (e, na 2.5, os erros que viram card) guardam o texto que a pessoa escreveu e podem ser editados. Os de baralho não.
- **Histórico:** cada resposta vai para `review_log` com o agendamento de antes. Isso permite recalcular ou otimizar os parâmetros do FSRS no futuro.
- **Revisar conta para o dia:** os Ensaios abrem uma sessão de estudo do tipo `review` na primeira resposta e a fecham ao parar, sair da tela ou fechar a página (`pagehide` com `keepalive`). Os minutos contam para a ofensiva, mas uma sessão de revisão não dá XP de cena nem de episódio: só o da meta completa do dia, se for o caso.
- **Anki:** arquivo de texto com os cabeçalhos do Anki 2.1.54+ (`#separator:Tab`, `#html:false`, `#columns`, `#tags column:3`, `#tags:larnape`), conferidos na documentação oficial em 16/12/2026. Campos com tab, aspas ou quebra de linha vão entre aspas, com as aspas dobradas. O progresso das revisões não vai junto.

## Consequências

- A Fase 3 escreve os baralhos completos já nos dois idiomas, e o schema recusa um card sem tradução.
- Tirar um card do conteúdo não apaga o card de quem já o tinha: ele só deixa de aparecer, e o histórico fica.
- O Diretor (Fase 2) pode usar `dueByTopic` ("12 cards vencidos de SQL").
- Importar do Anki para o Larnape fica para depois. Só a exportação existe por enquanto.
