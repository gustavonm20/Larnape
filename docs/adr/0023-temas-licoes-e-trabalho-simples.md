# 0023. Temas à sua escolha, lições no lugar de episódios e Trabalho simples

- Status: aceito
- Data: 22/12/2026
- Substitui: o Diretor do plano §6, o travamento da ADR 0013 e as cinco cenas da ADR 0020

## Contexto

O pedido do usuário: não ser obrigado a estudar o tema que o app decide, ter mais conteúdo e mais
exercícios que ajudem a fixar, não tratar lição como episódio, ter vídeos onde eles ajudam, aulas de
inglês num lugar próprio, criar um chamado só com sala e descrição, e ver um resumo do dia nos dois
modos.

## Decisão

**Estudo**
- O app **sugere, nunca escolhe**. `shared/domain/recommend.ts` ordena todos os temas pelo que vale
  mais hoje e diz o motivo: lição começada, ritmo da semana, prioridade, revisão vencida, inglês três
  vezes por semana. O tema de ontem e o que não tem lição nova descem na lista.
- **Nada fica trancado.** A ordem das lições é sugestão. O módulo de travamento por conclusão saiu.
- **Lição** (`content/licoes/<tema>.yaml`) tem três passos: Aprender, Praticar e Resumo. A leitura traz
  perguntas no meio, porque lembrar logo depois de ler ajuda a fixar.
- **Treino** por tema ou misturado: 10 exercícios por rodada. Primeiro o que foi errado, depois o que
  foi estudado e nunca respondido, depois o que foi acertado há mais tempo.
- **Inglês** tem aba própria, com diálogos, ditado e montagem de frase. A voz é a do próprio
  navegador, e uma voz que manda o texto para a internet só é usada se a pessoa ligar.
- O menu mostra só o que já funciona. O resto fica em `/em-breve`.

**Vídeos** (`content/videos.yaml`)
- Ficam **depois da leitura e antes da prática**, como outra explicação para quem ficou com dúvida, e
  na página do tema. Não abrem a lição, para não virar aula assistida sem praticar.
- Cada um foi aberto no YouTube no dia de `verifiedOn`. `npm run videos:check` confere de novo.
- Nada é pedido ao YouTube antes do clique. O vídeo toca pelo `youtube-nocookie.com` ou abre em outra
  aba.

**Trabalho**
- Duas abas: **Criar chamado** (sala e o que aconteceu) e **Anotações** (um campo aberto). O chamado
  completo, com prioridade, passos e histórico, abre pelo segundo botão na hora de criar.
- O chamado ganhou `room` (migração 0009).

**Relatório do dia** (`/api/report`)
- Fica no fim das telas principais dos dois modos. É calculado do que já está guardado: nada para
  preencher.

**Seletor Estudo | Trabalho** no centro do cabeçalho. No celular, tema e som foram para "Mais".

## Consequências

- O ajuste "minutos por episódio" virou a meta de estudo por dia. O nome interno (`episodeMinutes`)
  continua, para não mexer nos dados guardados.
- O motor de XP continua contando cinco cenas. Os três passos da lição valem 2, 4 e 5.
- As lições de Cloud ensinam só conceitos. O roteiro Azure e o catálogo de cursos de redes continuam
  esperando o relatório anterior.
- Vídeo é conteúdo de terceiros: pode sair do ar ou mudar. O app avisa que precisa de internet.
