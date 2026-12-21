# 0021. Sala de edição, nivelamento e sessão desplugada

- Status: aceito
- Data: 21/12/2026

## Decisão

- **Sala de edição** (`/sala-de-edicao`): uma resposta errada vira um card nos Ensaios (origem `mistake`), uma vez só. O texto do card vem do exercício, no idioma atual da pessoa. A tomada fica para refazer até a última resposta dar certo. Respostas de nivelamento não contam como erro.
- **Nivelamento** (`/nivelamento`), em `shared/domain/placement.ts`:
  - de 5 a 8 questões, começando na dificuldade 2, que sobe um nível após um acerto e desce após um erro;
  - o nível é o mais alto acertado que não passe de um nível errado;
  - fica salvo em `placement_result` (migração 0006);
  - os episódios abaixo do nível podem ser pulados (campo `level` nos episódios), se a pessoa quiser;
  - banco de teste: SQL, Git, Python e Linux, com 11 ou mais questões cada.
- **Desplugada** (`/desplugada`):
  - 6 exercícios do dia, sem IA, sem dicas e sem correção na hora;
  - as respostas ficam marcadas `unplugged`, e o fim dá o XP da desplugada;
  - no dia da desplugada, a tela "no ar" do Início oferece a sessão.
- **Sons:** um ao terminar o episódio ou a desplugada, outro ao bater a meta do dia.
- **Sessões** (`useStudySession`):
  - esperam as respostas a caminho antes de fechar;
  - mandam a resposta sem sessão se ela não abrir;
  - reabrem a sessão quando a página volta pelo botão de voltar;
  - nunca dizem que salvaram quando não salvaram.
