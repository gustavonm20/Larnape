# 0020. Player de episódios e os 9 tipos de exercício

- Status: aceito; as cinco cenas do player foram substituídas pela ADR 0023
- Data: 21/12/2026

## Contexto

A etapa 2.4 da Fase 2 pede o player com 5 cenas e os 9 tipos de exercício do briefing (§7.1 E), com explicação e feedback por distrator, atalhos e registro de confiança, uso de IA e tempo. A API de sessões, respostas e XP já existia (etapa 2.2). Faltavam o conteúdo, a correção e a tela.

## Decisão

**Conteúdo em dois arquivos.**
- `content/exercicios.yaml` tem os exercícios. `content/episodios.yaml` tem os episódios, que apontam para os exercícios pelo id.
- O schema (`shared/schemas/content.ts`) exige:
  - feedback em toda alternativa errada;
  - exatamente uma alternativa certa;
  - cada lacuna `[[n]]` do código com a sua resposta;
  - linhas de Parsons sem repetição.
- Ao carregar, o servidor confere se todo exercício citado num episódio existe. O `content:validate` conta os tipos.
- O texto vem em português e inglês, como os cards (ADR 0016). O código fica igual nos dois.
- O conteúdo desta etapa é de **teste**: 2 episódios (SQL e Git) e 15 exercícios que cobrem os 9 tipos, sem links. Os episódios de verdade, com recursos conferidos, chegam na Fase 3.

**A correção é pura e roda na tela.** `shared/domain/exercise.ts` corrige os 9 tipos:
- **Partes contam:** duas de três lacunas valem 2/3, e o domínio do fundamento anda em degraus.
- **Respostas digitadas:** espaços extras não contam. Maiúsculas só contam quando o exercício diz.
- **Quase-acertos:** um erro comum ("git commit notas.md", "HAVING") tem uma nota própria.
- **Verdadeiro ou falso com justificativa:** metade da nota para cada parte.
- **Resposta aberta:** você compara com uma resposta modelo e marca os itens de uma rubrica. Dois terços da rubrica contam como certo.
- **Ordem das alternativas e linhas de Parsons:** embaralhadas com uma semente (o id do exercício). A certa não fica sempre em primeiro, e a ordem não muda ao recarregar. Um Parsons nunca começa resolvido.

**O player** (`/episodio/:id`):
- **As cenas:** Anteriormente em… (recap e objetivos), Ensaio (aquecimento), Conteúdo, Prática e Corte final. Cada cena mostra os minutos sugeridos para a duração do seu episódio (`sceneMinutes`; metade no modo prova).
- **Sessão:** abre em "Começar" e fecha ao terminar, ao sair ou ao fechar a página (`pagehide` com `keepalive`, como nos Ensaios).
- **Entre as cenas:** contagem de 10 s, que dá para cancelar ("Esperar aqui"). Ela não roda quando "Próxima cena automática" (Configurações) está desligado.
- **Cada resposta:** registra a confiança (1 a 5, opcional), o uso de IA (nenhum, conceito, dica ou solução) e o tempo. Mostra o certo, o porquê e a nota de cada escolha errada.
- **Atalhos:**
  - 1 a 4 escolhem uma alternativa;
  - Enter confere ou segue para o próximo exercício;
  - Espaço vai para a próxima cena.

  Rádios e caixas de marcar não contam como "digitando", então os atalhos funcionam depois de um clique.
- **Sair:** a qualquer momento leva a um resumo, com cenas, acertos e XP. Ninguém é cobrado por parar.

**No Início**, a tela "no ar" oferece o episódio do dia: o primeiro não concluído do tema de hoje (pelo ritmo) ou, se não houver, o primeiro não concluído.

## Consequências

- Na conferência, código em JetBrains Mono trocava `>=` por "≥" (ligaduras). Em código, as ligaduras ficaram desligadas, porque quem aprende precisa ver o que digita.
- A Sala de edição, com o erro virando card, fica para a etapa 2.5. Os erros já ficam salvos em `attempt`, com a resposta dada.
- O Diretor ainda não escolhe o episódio do Início. Ele entra quando houver episódios suficientes (Fase 3).
- O tipo "digitar um comando" só confere o texto. O terminal simulado (ADR 0005) chega na Fase 4.
