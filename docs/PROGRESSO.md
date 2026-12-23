# Progresso do Larnape

Atualizado em 23/12/2026.

| Fase | Situação |
|---|---|
| 0 · Plano | Aprovada (`docs/plano-fase-0.md`) |
| **1 · Fundação** | **Pronta, aguardando sua validação** |
| 2 · Motor de aprendizagem | **Em andamento:** **etapas 2.1 a 2.5 prontas; aguardando sua validação** |
| 2B · Modo Trabalho e celular | **Código pronto; falta ligar o Tailscale (com o seu "sim") e testar no seu celular** |
| 3 · Catálogo e conteúdo | **Em andamento:** 60 lições, 755 exercícios e 91 vídeos (ADR 0023); faltam os baralhos completos e os vídeos de 9 lições de inglês |
| 4 · Sandboxes e Bastidores | Não iniciada |
| 5 · Carreira | Não iniciada |
| 6 · Desejáveis | Não iniciada (você escolhe) |
| 7 · Polimento | Não iniciada |

Meta de calendário: Fases 1 a 3 utilizáveis antes de janeiro de 2027.

**Mudanças no planejamento (14/12/2026, depois da Fase 1)**
- O app tem que rodar **no celular, em casa e no trabalho**. A partir da Fase 2, toda tela é conferida em 375 px. O acesso entra na Fase 2B pela opção A do plano §12.1 (rede privada entre os seus aparelhos, pelos dados móveis no trabalho), com nota rápida que funciona sem conexão.
- Novo **modo Trabalho**: anotações em árvore e chamados criados a partir do que você escolher. A ideia evolui a cada tarefa em [`docs/ideias/modo-trabalho.md`](ideias/modo-trabalho.md) e é implementada na Fase 2B.

---

## 23/12/2026: temas à sua escolha, lições e Trabalho simples (ADR 0023)

Você pediu um app mais fácil e prático nas duas abas:
- **Trabalho:** duas abas. Criar chamado pede a sala e o que aconteceu, e o completo abre pelo segundo botão. Anotações é um campo aberto.
- **Estudo:** o app sugere o tema do dia e diz por quê, e os outros ficam logo abaixo. Nada fica trancado.
- **Lições no lugar de episódios:** 60 lições em 11 temas, com perguntas no meio da leitura, prática e resumo.
- **Exercícios:** 755, em 11 tipos. Treino por tema ou misturado, 10 por vez, começando pelo que você errou.
- **Inglês:** aba própria com 10 lições de situações de trabalho, com diálogos em áudio, "Fale junto", ditado e montagem de frase.
- **Vídeos:** 91 do YouTube, depois da leitura e na página do tema. Só carregam com o seu clique.
- **Relatório do dia:** no fim das telas principais dos dois modos, com os dias anteriores e o botão de copiar.
- **Seletor Estudo | Trabalho** no centro. No celular, tema e som foram para "Mais".
- **Saíram:** o Diretor, o travamento por conclusão e as cinco cenas do player.
- **Conferido no navegador** em 1280 px e 375 px, claro e escuro: sugestão, tema, lição até o resumo, vídeo tocando, treino, inglês, chamado simples e completo, anotações e relatório.
- **Achados na conferência e corrigidos:**
  - o vídeo continuava tocando ao ir para a prática;
  - comandos de PowerShell e SQL eram recusados por causa de maiúsculas;
  - um chamado reenviado com a conexão ruim podia virar dois;
  - o título do chamado quebrava no meio da palavra no celular.
- **Revisão independente do código:** 11 achados, todos corrigidos. Os principais:
  - uma lição deixada aberta à noite virava horas de estudo (agora só conta o tempo com a pessoa presente);
  - uma resposta que não chegava ao computador sumia sem aviso (agora é reenviada ou perguntada de novo);
  - "Dominada" olhava só a última visita, e retomar uma lição pagava pontos em dobro;
  - um treino mudava de exercícios ao trocar o tema ou o som;
  - o relatório chamava de "Em andamento" uma lição já concluída.
- **Testes:** `npm run check` passa com 405 testes, e `npm run build` compila.
- **Não testado:** o som das vozes com ouvido humano, e o app num celular de verdade.

---

## 22/12/2026: Fase 2B (modo Trabalho e celular, ADR 0022)

- **Modo Trabalho:** seletor Estudo e Trabalho lembrado no aparelho; anotações em árvore com caixa de entrada, busca, modelos e lixeira; nota rápida (tecla `n`); chamados com prioridade, status e histórico, criados a partir de uma anotação ou de um trecho; texto pronto para copiar.
- **Celular:** pareamento por código, lista de aparelhos com "Desparear", app instalável e nota rápida que espera o computador voltar. Passo a passo em [`celular.md`](celular.md).
- **Backup:** opção sem o modo Trabalho; importar não apaga anotações nem desfaz pareamentos.
- **Conferido no navegador:** as 20 telas do app em 375 px, sem estourar a largura e com alvos de 44 px. Pareamento, computador desligado e nota entregue uma única vez, com um proxy local no papel do Tailscale.
- **Achados na conferência e corrigidos:**
  - a tela "O computador não respondeu" recarregava em laço;
  - a nota demorava até 20 s para sair depois que o computador voltava;
  - a página de estilo quebrava no app em produção (cor `#fff`);
  - fontes pequenas eram barradas pela política de segurança.
- **Revisão por um agente:** nenhum caminho para um celular sem pareamento chegar aos dados. 15 achados, todos corrigidos, com testes para os principais. Os mais sérios:
  - um site malicioso aberto no computador podia usar a API local (DNS rebinding); agora só a página do próprio Larnape pode;
  - a nota rápida se perdia ao trocar de tela durante o envio ou quando o computador voltava;
  - um aparelho gravava por cima do que o outro tinha mudado; agora as duas versões aparecem para você escolher;
  - uma falha ao recarregar fechava o editor com texto não salvo;
  - importar um backup antigo apagava anotações e chamados.
- **`npm run check`:** passa (332 testes).
- **Item conhecido:** as telas de estudo não se atualizam sozinhas quando o outro aparelho muda algo. Recarregar a página resolve.
- **Não testado:** o Tailscale de verdade, a instalação no Android e o service worker num navegador real. Dependem do seu "sim" e do seu celular.

---

## 21/12/2026: Fase 2.5 (Sala de edição, nivelamento, desplugada e sons, ADR 0021)

- **Sala de edição:** o erro vira card nos Ensaios e uma tomada para refazer.
- **Nivelamento:** adaptativo, com o banco de teste escrito por um agente (35 questões novas de SQL, Git, Python e Linux) e a opção de pular episódios.
- **Desplugada:** a sessão sem IA do dia, com XP próprio.
- **Sons:** ao terminar o episódio ou a desplugada, e ao bater a meta do dia.
- **Revisão da 2.4 por um agente:** 10 achados, todos corrigidos. Entre eles:
  - atalhos que mudavam a resposta;
  - Enter que conferia um Parsons intocado;
  - o resumo dizia que salvou sem salvar;
  - aspas curvas do celular davam o comando como errado;
  - acessibilidade.
- **`npm run check`:** passa (253 testes).
- **Conferido no navegador em 375 px:** Sala de edição (refazer com aspas curvas), nivelamento, desplugada e Início.
- **Fase 2 completa: parada para a sua validação** (CLAUDE.md).

---

## 21/12/2026: Fase 2.4 (player e os 9 tipos de exercício, ADR 0020)

- **Conteúdo de teste:** `content/exercicios.yaml` (15 exercícios, nos 9 tipos) e `content/episodios.yaml` (2 episódios, SQL e Git), em português e inglês, sem links. O schema exige feedback em toda alternativa errada, e o servidor confere se todo exercício citado num episódio existe.
- **Correção** (`shared/domain/exercise.ts`): os 9 tipos, com partes que contam (2 de 3 lacunas valem 2/3), notas próprias para erros comuns e embaralhamento com semente.
- **Player** (`/episodio/:id`):
  - as 5 cenas, com os minutos sugeridos pela duração do episódio;
  - contagem de 10 s cancelável entre as cenas (o ajuste virou "Próxima cena automática");
  - confiança, uso de IA e tempo em cada resposta;
  - atalhos: 1 a 4, Enter e Espaço;
  - resumo ao sair, a qualquer momento.
- **Início:** a tela "no ar" oferece o episódio do dia.
- **API:** `GET /api/episodes` e `GET /api/episodes/:id`.
- **Testes:** 14 de correção, 5 de API e 4 de interface. `npm run check` passa (231 testes).
- **Conferido no navegador em 375 px**, no tema escuro: o episódio de SQL inteiro, com teclado, toque e todos os tipos dele, e o resumo com XP vindo do servidor. Também em 1280 px.
- **Achados na conferência e corrigidos:**
  - ao fim da contagem, o player pulava uma cena (um efeito rodava duas vezes no React);
  - depois de clicar numa alternativa, os atalhos paravam de funcionar;
  - a alternativa certa vinha sempre em primeiro;
  - o código mostrava `>=` como "≥" (ligaduras da fonte);
  - o próximo exercício abria fora da tela;
  - o botão do Início ficava oval com o título longo;
  - o resumo dizia que o próximo episódio "já está aberto", o que nem sempre é verdade.
- **Fica para a 2.5:** Sala de edição (erro vira card), nivelamento, sessão desplugada e sons nos marcos.

**Próximo:** 2.5.

---

## 16/12/2026: o app nas cores do logo (ADR 0019)

Você pediu para adaptar o app às cores do logo:
- **Moldura:** o tema claro é o papel do logo, com o texto na tinta. O tema escuro é a tinta, com o texto no papel.
- **Ação principal:** os botões e os links ganharam o azul do logo. No claro, ele é um tom mais fundo (`#2456E6`), para o texto branco ler bem.
- **Foco:** no escuro, o anel de foco é o âmbar do logo.
- **Logo no app:** o cabeçalho e o menu lateral mostram o logo Page-Step, desenhado a partir do gerador. No escuro, a lombada e o nome passam para o papel. O favicon do app é o novo. Saiu a pequena tela de barras de cor.
- **Séries:** as oito barras de cor ficam. Elas ganharam a tinta do logo por cima, e as barras "nuvem" e neutra foram para tons do azul e do papel do logo.
- **Conferido no navegador** nos dois temas, em 1280 px e em largura de celular: Início, onboarding e Baralhos. O teste de contraste passa em tudo, e `npm run check` também.

---

## 16/12/2026: marca nova, "Page-Step" (ADR 0018)

Você pediu um logo com um briefing detalhado. A marca foi desenhada inteira com geometria exata, por um gerador:
- **Símbolo:** a lombada e a primeira página, em tinta, formam a base. A segunda página é azul. A terceira, em âmbar, inclina mais 25°, se solta da lombada e tem o canto dobrado em ponta, como um avião de papel. O vão em volta da página azul desenha um "L".
- **Nome:** "larnape" em letras desenhadas (sans geométrica de peso médio), com o "l" cortado como um marcador de página e o "a" com o canto dobrado.
- **Arquivos** em `docs/marca/`: logo 1:1 (cores, uma cor, invertido e escuro), assinatura horizontal, símbolo, ícone de app e favicon desenhado para 16 px. A folha da marca é o `docs/marca/index.html`.
- **Gerador:** `scripts/logo/`, com `npm run logo:build`. O teste confere as razões, os ângulos e as cores, e que os arquivos batem com o gerador.
- **Conferido no navegador:** todas as versões em largura de computador e de celular, e o favicon ampliado pixel a pixel a 16 e 32 px, no claro e no escuro.
- **Achados na conferência e corrigidos:**
  - girar a página âmbar inteira fazia ela formar um "✓" com a azul; agora ela só inclina, com o topo e a base na horizontal;
  - a página âmbar parecia mais fina; agora tem o mesmo peso das outras;
  - o símbolo ficava pequeno ao lado do nome; agora tem duas alturas de x;
  - a 16 px a lombada ficava cinza; agora tem 2 px exatos.
- **Aplicada no app** na tarefa seguinte (ADR 0019).

---

## 16/12/2026: visual novo, "horário nobre" (ADR 0017)

Você achou o visual sem graça e feio, e pediu algo bonito. O app foi redesenhado inteiro:
- **Conceito:** o Larnape é o seu canal, a semana é a sua grade e o foco de hoje está "no ar". A cor vem das oito barras de cor das séries; a navegação, os botões e as bordas ficam neutros.
- **Início:** abre com uma tela grande na cor da série de hoje, com as linhas finas de uma TV de tubo e o atalho para os Ensaios. Depois vêm a grade da semana em barras de cor (com o foco escrito dentro e um sinal nos dias estudados), o boletim num cartão só, a temporada atual e os próximos marcos.
- **Roteiro:** linha do tempo das temporadas em barras de cor, proporcionais à duração, com a marca de hoje. Cada temporada guarda a sua cor.
- **Ensaios:** o card virou uma tela na cor da série.
- **Também:** a marca com a pequena tela de barras de cor, a claquete listrada, os passos do onboarding nas cores das barras, Pessoas, Configurações e o Styleguide reescrito.
- **Tipos:** Unbounded nos títulos e números grandes; a Courier Prime saiu.
- **Conferido no navegador** em 1280 px e 375 px, escuro e claro. Correções feitas na conferência:
  - na marca, o "rn" grudado se lia "m";
  - o "0" da Unbounded parecia "O" nos títulos das temporadas;
  - links de texto com só 22 px de toque passaram a ter 44;
  - o rótulo "hoje" saía da tela na ponta da linha do tempo;
  - os selos espremiam os títulos das linhas no celular.
- **Contraste:** testado nos dois temas e com a tinta sobre cada barra. O teste pegou a tinta secundária sobre o azul (4,48:1), que foi escurecida.

---

## 16/12/2026: Fase 2.3 (Ensaios com FSRS)

- **Regras** (`shared/domain/review.ts`, com `ts-fsrs` 6, MIT): agendamento FSRS, o que vence hoje (dia inteiro para cards em revisão, minuto exato em aprendizado, com a virada às 3 h), até 10 cards novos por dia (sugestão), os intervalos dos quatro botões e o arquivo do Anki. ADR 0016.
- **Banco:** migração `0005_review.sql` com `card` (agendamento FSRS, origem baralho, próprio ou erro, pausado) e `review_log` (cada resposta, com o agendamento de antes).
- **Conteúdo:** `content/baralhos.yaml` com dois baralhos de amostra (Git, 10 cards; SQL, 8 cards), em português e inglês, só para quem tem interesse em tecnologia. Os 200 cards chegam na Fase 3.
- **API:** `GET /api/review` (fila do dia), `POST /api/review/:id` (responder), `GET /api/cards`, `POST /api/decks/:id/add`, `POST|PATCH|DELETE /api/cards` e `GET /api/cards/anki`.
- **Telas:**
  - `/ensaios`: um card por vez, "Mostrar resposta" (Espaço) e De novo, Difícil, Bom e Fácil com o intervalo de cada um (teclas 1 a 4). Contadores do dia, "Parar por hoje" e quando volta o próximo card.
  - `/ensaios/baralhos`: adicionar baralhos, criar cards próprios, baixar o arquivo para o Anki e pausar ou apagar cards.
- **Revisar conta para o dia:** os minutos dos Ensaios entram na ofensiva (sessão do tipo revisão), sem XP de episódio.
- **Testes:** 10 de regras, 9 de API e 2 de interface. Conferido no navegador em 1280 px e 375 px, escuro e claro, português e inglês, com banco de teste separado (apagado depois).
- **Achados na conferência e corrigidos:** recarregar a página deixava a sessão de revisão aberta (agora fecha no `pagehide` com `keepalive`); "1 respondidos hoje" virou "1 respondido hoje".
- **Fica para depois:** importar do Anki; editar o texto de um card próprio pela tela (a API já aceita); fechar no servidor sessões antigas que ficaram abertas.

**Próximo:** 2.4, os 9 tipos de exercício e o player de episódios.

---

## 15/12/2026: revisão de código e Fase 2.2 (banco e API do motor)

**Revisão de código** (6 achados, todos corrigidos)
- Cancelar o onboarding de uma pessoa nova em inglês deixava a página marcada como inglês e as mensagens de validação em inglês. Agora o idioma volta ao da pessoa ativa.
- A aparência escolhida no onboarding ("texto maior", "menos animação") vazava para a pessoa ativa ao cancelar. Agora volta.
- Mensagens de erro do servidor e do backup não tinham tradução. Viraram chaves com `{valores}`, e o teste de cobertura passou a ler esses arquivos.
- Um backup da Fase 1 não importava mais. Agora um backup de versão antiga passa pelas migrações num banco temporário antes de entrar.
- Um formulário em branco em inglês era guardado como rascunho; o styleguide tinha dois textos sem `t()`.

**Fase 2.2 · Banco e API do motor**
- Migração `0004_engine.sql`: `study_session` (sessões), `attempt` (respostas, com confiança, uso de IA, dicas e tempo), `activity_progress` (concluída, pulada, dominada, melhor nota) e `xp_event` (cada ganho de XP). A ofensiva, o nível e o domínio continuam derivados por replay (ADR 0003).
- Rotas novas (`server/services/progress.ts`): `POST /api/sessions`, `POST /api/attempts`, `POST /api/sessions/:id/finish` (devolve o XP ganho, o nível e se a atividade ficou pronta), `GET /api/progress`, `GET /api/activities` e `POST /api/activities/:id/skip`.
- Regras: o bônus de primeira tentativa vale uma vez por exercício; o XP da meta completa do dia vale uma vez por dia; terminar de novo nunca desfaz "concluída" nem "dominada"; dia de prova usa metade da meta. Uma resposta resolvida pela IA ("solução") fica no histórico, mas não conta para o domínio nem para o XP de primeira tentativa: a IA é professora, não autora.
- Uma sessão de outra pessoa, desconhecida ou já terminada é recusada (404 ou 409).
- **Início:** novo bloco "Boletim da semana" com a ofensiva diária, a ofensiva semanal, o nível e os últimos 14 dias. Cada dia tem formato próprio (não só cor) e texto para leitor de tela. A comparação é só com você mesmo.
- Testes: 9 de API do motor (incluindo backup de ida e volta e dias seguidos com folga) e 2 de interface. Conferido no navegador em 1280 px e 375 px, claro e escuro, português e inglês, com um banco de teste separado (`data/preview`, apagado depois).
- Bug achado na conferência e corrigido: uma resposta vazia (`answer: null`) dava erro 500.

---

## 15/12/2026: Fase 2.1, idioma inglês e visual novo

**Fase 2.1 · Regras do motor** (todas puras e testadas em `shared/domain`)
- `streak.ts`:
  - ofensiva diária por replay, com meta mínima de 1 cena ou cerca de 10 min (5 min em prova);
  - folga neutra, e hoje nunca quebra a ofensiva;
  - protetor ganho a cada 7 dias, no máximo 2;
  - ofensiva semanal proporcional aos dias planejados e à prova;
  - liga contra as suas últimas 4 semanas.
- `xp.ts`: os valores de XP do plano e os 10 níveis da equipe de filmagem (calibráveis com o uso).
- `mastery.ts`: domínio de 0 a 5, que pesa dificuldade e primeira tentativa. Exige 15 respostas para o nível 5 e decai 0,1 por semana depois de 14 dias, nunca mais de 2 abaixo do pico.
- **`progression.ts`: as atividades abrem quando as anteriores ficam prontas, não por data** (ADR 0013). O nivelamento libera o que você já sabe, e as datas viram ritmo sugerido (adiantado ou atrasado).
- `director.ts`: escolhe o episódio do dia **só entre os abertos**, de forma determinística. A ordem de decisão é:
  - a folga;
  - a sessão desplugada no dia dela;
  - o especial no fim de semana;
  - o inglês 3 vezes por semana;
  - a pontuação por ritmo, fraqueza, atraso, cards vencidos e marco próximo, sem repetir o assunto de ontem;
  - no modo prova, a duração cai pela metade.

  Os motivos saem como códigos, para aparecerem em qualquer idioma.

**O app inteiro em inglês** (ADR 0014)
- Idioma por pessoa (migração 0003), escolhido no onboarding (botões "Português | English" em todos os passos) ou em Configurações, com efeito na hora.
- Tudo é traduzido: interface, rótulos, mensagens de validação e da API, os textos que o plano monta, o conteúdo dos YAML e as datas (dia-mês-ano).
- Um teste garante que nenhum texto fica sem tradução e que as traduções mantêm os `{marcadores}`.

**Visual novo: o quadro de produção** (ADR 0015)
- Tiras de cartolina coloridas num quadro de ardósia: o dia de hoje, a semana, as prioridades, os marcos e as pessoas.
- As temporadas aparecem como barras de separação.
- Títulos em Courier Prime, a fonte de roteiro.
- A ação principal na cor de fita crepe.
- No celular, uma barra de navegação embaixo.
- Uma única animação: a aba da tira de hoje.
- Saíram os rótulos em caixa alta, a mono nos títulos, as sombras e o brilho de holofote.

**Defeito corrigido.** Ao escolher uma pessoa, o app às vezes voltava sozinho para a lista de pessoas. O `Root` repassava o estado como propriedade e, numa navegação, uma parte da tela via o valor de uma renderização antes. Agora cada parte lê o estado do cache, e a troca de pessoa grava o estado novo antes de navegar.

**Verificação**
- `npm run check`: 162 testes em 13 arquivos, typecheck, lint e conteúdo, tudo passando.
- Build ok: 694 kB (218 kB com gzip), com o dicionário inglês. Carregar o dicionário sob demanda fica para a Fase 7.
- No navegador, com um banco temporário:
  - Início, Roteiro, Configurações, Pessoas, Trilha, Styleguide e 404, em 1280 px e em 375 px, nos temas escuro e claro;
  - a troca para inglês em Configurações e o onboarding em inglês no celular;
  - nenhuma palavra em português sobrando em inglês e nenhuma rolagem horizontal em 375 px.

**Próximas etapas da Fase 2**
- 2.2: banco e API das tentativas, dos dias de estudo, do XP e dos cards.
- 2.3: Ensaios com FSRS e CSV do Anki.
- 2.4: o motor dos 9 tipos de exercício e o player de 5 cenas.
- 2.5: Sala de edição, nivelamento, sessão desplugada e sons.
## Depois da Fase 1: onboarding para qualquer pessoa (14/12/2026)

**O erro no passo 7.** A prévia do roteiro falhava com "O servidor local não respondeu". A causa provável: o teste do `iniciar-larnape.cmd` abriu uma aba no navegador e o servidor foi desligado logo depois. Os passos 1 a 6 não falam com o servidor, então o problema só aparecia no 7. Correções:
- um aviso fixo aparece quando o servidor para de responder (verificação a cada 20 s e ao voltar para a aba), com "Tentar de novo";
- a prévia tem o próprio botão "Tentar de novo";
- as respostas ficam num rascunho no aparelho e são retomadas ao reabrir ("Continuando de onde você parou");
- a falta de conexão vira um erro próprio (`ServerUnreachableError`), sem ser confundida com outros erros.

**Onboarding para toda pessoa nova** (ADRs 0011 e 0012)
- **Várias pessoas no mesmo Larnape:**
  - tabela `person`;
  - tela "Pessoas" para escolher e adicionar;
  - a escolha fica guardada por aparelho;
  - a pessoa pode ser removida em Configurações;
  - o backup leva todas as pessoas.
- **O formulário começa em branco**, sem os dados do primeiro usuário.
- **Seis passos que se adaptam:**
  - quem é você: estudos e trabalho, só com os campos que se aplicam;
  - para onde você quer ir: objetivo, interesses (inclusive um tema fora de tecnologia) e uma meta opcional;
  - ponto de partida: experiência, nível por fundamento e inglês;
  - do seu jeito: como aprende e o que ajuda, com efeito na hora;
  - tempo;
  - roteiro.
- **O plano se adapta:**
  - prazo conforme a situação;
  - prioridades por fundamento, com o motivo de cada uma;
  - semana sugerida a partir das prioridades;
  - temporadas com linhas pessoais, título da última temporada conforme o objetivo;
  - marcos só para quem se aplicam: quem não estagia não vê marcos de estágio.
- **O primeiro usuário** (estagiário de HelpDesk) continua com o calendário e os marcos do relatório.

**Celular.** Todas as páginas foram conferidas em 375 px, inclusive com texto maior, sem rolagem horizontal. No celular, o topo mostra só ícones (o nome da pessoa fica no rótulo acessível).

**Verificação**
- `npm run check`: 116 testes em 9 arquivos, typecheck, lint e conteúdo (15 regras de marco), tudo passando.
- No navegador (375 px): o onboarding completo de uma pessoa em transição de carreira, a troca entre duas pessoas, o roteiro de um estagiário igual ao da Fase 1, e o servidor derrubado no meio do onboarding (aviso no passo 1 e rascunho retomado).
- O banco real em `data/` não foi tocado: os testes usaram uma pasta temporária. A migração 0002 roda na próxima vez que o app abrir.

---

## Fase 1 · Fundação

### O que foi entregue

**Servidor e banco** (já prontos na transferência, revisados agora)
- Hono em `127.0.0.1:3717`, CSP restrita e entrega do app compilado.
- SQLite embutido no Node com Drizzle e migrações em SQL.
- Rotas de estado, onboarding, plano, perfil, configurações, marcos e backup.
- Nova rota `POST /api/plan/preview`: calcula o roteiro a partir de um perfil **sem gravar nada**, para a prévia do onboarding.
- Mensagens de validação do Zod em português, inclusive as dos campos numéricos e de data.

**Interface**
- `main.tsx` com fontes locais, tema salvo aplicado antes da primeira pintura, QueryClient e Tooltip.
- Rotas: `/onboarding`, `/` (Início provisório), `/roteiro`, `/configuracoes`, `/styleguide`, páginas "em breve" para trilha, ensaios, sala de edição, laboratório, carreira, pilotos e bastidores, e uma página 404.
- Tela de erro amigável (`RouteError`) no lugar da tela branca.
- **AppShell:** link "Pular para o conteúdo", menu lateral (vira gaveta no celular), alternância de tema, botão de som e diálogo de atalhos com `?`. A cada troca de página, o foco vai para o conteúdo.
- **Onboarding em 7 passos:** sobre você, estágio, tempo de estudo, inglês, objetivos, nivelamento (aviso da Fase 2) e prévia do roteiro. Cada passo é um formulário: Enter avança, os erros aparecem num resumo que recebe o foco, e o prazo (formatura ou limite de 2 anos) é calculado ao vivo.
- **Seu roteiro:** temporadas com progresso e "season finale", marcos com contagem regressiva, fonte, status do relatório, estimativa, ressalva, "link não verificado" e "data editada por você". Um diálogo edita data, precisão e notas e marca como feito. O botão "Recalcular a partir do perfil" preserva os marcos que você editou.
- **Configurações:** aparência (tema, movimento e som, salvos na hora); estudo (duração do episódio, dia da desplugada, folgas, ritmo semanal, períodos de prova, virada às 3 h, autoplay); perfil completo; backup (exportar e importar com confirmação).
- **Styleguide:** tabela de contraste calculada ao vivo nos dois temas, cores das séries, tipografia, botões, ícones, selos, avisos, formulários, diálogo, mascote, sons e movimento.

**Execução**
- `iniciar-larnape.cmd` (CRLF): instala as dependências na primeira vez, gera a interface, sobe o servidor e abre o navegador quando a API responde (`scripts/abrir-navegador.cmd`).

**Documentos**
- `CLAUDE.md`, este arquivo, `docs/PENDENCIAS-DE-VERIFICACAO.md`, ADRs 0001 a 0010 em `docs/adr/`, `README.md` (inglês) e `README.pt-BR.md`.

### Verificação feita

- `npm run check`: typecheck, lint, 83 testes em 8 arquivos e validação de conteúdo, tudo passando.
- Testes de interface com Testing Library:
  - `OnboardingPage.test.tsx`: redireciona para o onboarding; os erros bloqueiam o avanço e o resumo recebe o foco; o fluxo inteiro **só com o teclado** até o roteiro, conferindo o que é enviado à API.
  - `shortcuts.test.tsx`: `?` abre o diálogo (mas não enquanto você digita), Esc fecha, o link "Pular para o conteúdo" é o primeiro do Tab e o botão de som grava.
- No navegador (`npm run dev`, porta 5717):
  - onboarding completo só com o teclado; o roteiro gerado com prazo 31/12/2027 pela formatura e 12 marcos;
  - edição de notas de um marco;
  - temas claro e escuro;
  - styleguide com 68 combinações de contraste e nenhuma reprovada nos dois temas;
  - fontes carregadas localmente; páginas "em breve" e 404; nenhum erro novo no console.
- Backup: exportado, importado de volta e comparado byte a byte, sem diferença. Um arquivo com tabela desconhecida é recusado (422).
- Produção: `npm run build` e `npm start` servem tudo em `127.0.0.1:3717`, com fallback da SPA e CSP.
- `iniciar-larnape.cmd`: gerou a interface, aplicou a migração num banco novo, subiu o servidor e abriu o navegador.

### Correções feitas durante a fase

- **Laço de reinício no `npm run dev`:** no Windows, `--watch` com `--env-file` vigiava a pasta toda e cada gravação no banco reiniciava o servidor. Agora o servidor lê o `.env` sozinho e o watch olha só `server/`, `shared/` e `content/` (ADR 0010).
- **Tela quebrava ao digitar uma data:** o campo de data emite anos como `0204` no meio da digitação. As funções de data agora tratam anos com menos de 4 dígitos, a validação aceita só datas entre 2000 e 2100 e a tela de erro evita a tela branca (ADR 0009). Há testes de regressão.
- Primeira execução do lint: ajustes nas regras do react-hooks 7 e permissão para variáveis com `_` (ADR 0008).

### Itens conhecidos (não bloqueiam)

- O build gera um arquivo de cerca de 600 kB (185 kB com gzip). A divisão por rota fica para a Fase 7. O limite de aviso do Vite subiu para 800 kB.
- O `.cmd` gera a interface a cada abertura (poucos segundos), para nunca abrir uma versão desatualizada.
- Num grupo de opções (Radix RadioGroup), as setas movem e marcam a opção no teclado real. Em automação, às vezes só movem o foco; Espaço marca. Não é um problema para quem usa o teclado.
- A API devolve JSON sem `charset` no cabeçalho. Navegadores e o `fetch` leem como UTF-8; o PowerShell 5.1 (`Invoke-RestMethod`) não. Só afeta testes manuais pelo PowerShell.
- O Playwright não foi instalado (precisa da sua autorização, Fase 7).

### O que preciso de você

1. Validar a Fase 1 (roteiro de teste no `README.pt-BR.md` e na mensagem de entrega).
2. Dizer o que significa "MA" na turma "4/MA".
3. Antes de qualquer push: o nome e o e-mail reais para os commits.

---

## Fase 2 · Motor de aprendizagem (o que falta depois da etapa 2.1)

Player com 5 cenas, os 9 tipos de exercício, FSRS (Ensaios) com exportação para o Anki, XP, níveis, ofensiva diária e semanal, protetor, folga, modo prova, domínio com decaimento, o **Diretor** com "Por que este episódio hoje?", Sala de edição, nivelamento e sessão desplugada. Detalhes e aceite em `docs/plano-fase-0.md` §8.

Começa revendo as telas da Fase 1 em 375 px (celular). Todas as telas novas da Fase 2 já nascem conferidas no celular.

Depois: **Fase 2B · Modo Trabalho e celular** (plano §12.3), salvo se você preferir adiantar o conteúdo da Fase 3.
