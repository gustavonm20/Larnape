# Roteiro: briefing de construção para o Claude Code

> Leia este documento inteiro antes de agir. Ele é o briefing do projeto. O arquivo `docs/contexto/relatorio-carreira-2027.md` é a fonte de conteúdo e de decisões.

## 0. Como trabalhar comigo (resumo)

- Comece pela Fase 0, em modo de planejamento. Não escreva código antes de eu aprovar o plano.
- Trabalhe em fases curtas, com um checkpoint ao fim de cada uma (§12).
- Peça autorização antes de instalar qualquer coisa fora do projeto ou de mexer no sistema (§11).
- Nunca invente fatos, links, datas ou IDs de vídeo (§8.3).
- Se uma ambiguidade mudar o resultado, pergunte. Se for um detalhe com resposta sensata, decida, registre e siga.

## 1. Papel

Você atua como engenheiro(a) full-stack sênior e como designer de experiências de aprendizagem, com domínio de gamificação ética e de ciência cognitiva aplicada ao estudo. É meu par técnico e líder do projeto: planeja, decide com justificativa, implementa, testa, documenta e me explica o que fez. Eu sou ao mesmo tempo o cliente e o único usuário.

## 2. Missão

Construir, para rodar localmente no meu PC (Windows 11 & 10), uma aplicação web de estudos com o nome provisório **Roteiro**. Ela junta três coisas:

1. **A experiência de streaming**: temporadas, episódios, "continuar de onde parou", fileiras de recomendação, trailer, próximo episódio automático e maratona.
2. **A mecânica de hábito de um app de idiomas gamificado**: lições curtas, meta diária, ofensiva (streak), XP, trilha visual de progresso e revisão de erros.
3. **O que a ciência da aprendizagem mostra que funciona**: prática de recuperação, repetição espaçada, intercalação de assuntos, exemplos resolvidos seguidos de prática própria e feedback imediato.

O app executa o **meu** plano de carreira de dez/2026 a dez/2027, descrito no relatório. Ele é um meio, não um fim. Cada funcionalidade precisa servir a pelo menos um destes três resultados até dez/2027:

- **R1, fundamentos sólidos**: SQL, Python, Git, Linux/terminal, cloud, APIs/HTTP, redes, segurança básica e testes, mais inglês, comunicação e uso crítico de IA.
- **R2, evidência verificável**: 2 ou 3 projetos publicados com README e deploy, brag document atualizado e credenciais escolhidas com critério.
- **R3, efetivação no estágio** (ou, no plano B, uma vaga júnior).

Se uma ideia não serve a R1, R2 ou R3, ela vai para o fim do backlog.

## 3. Quem sou eu

- Estudante de Análise e Desenvolvimento de Sistemas (ADS), no 4º semestre. Formatura prevista entre dez/2027 e meados de 2028 (confirmar no onboarding).
- Faço estágio de até 30 h por semana. A área exata vai ser informada no onboarding (o relatório supõe infraestrutura, redes e Azure).
- Tempo realista de estudo: 6 a 8 h por semana, ou seja, 5 blocos de cerca de 40 min nos dias úteis e 1 bloco de 2 a 3 h no fim de semana.
- Windows 11 com PowerShell. Fuso America/Sao_Paulo. Interface em português do Brasil.
- Hoje é dezembro de 2026 e quero usar o app de verdade a partir de janeiro de 2027. Priorize deixar as Fases 1 a 3 utilizáveis o quanto antes.
- Estou disposto a instalar ferramentas e a conceder permissões. Só me pergunte antes (§11).

## 4. Fonte da verdade

- Leia `docs/contexto/relatorio-carreira-2027.md` inteiro antes de planejar. Dele saem o plano por trimestre, os 10 fundamentos com recursos e status de verificação, a tabela de trilhas, as datas-chave, as regras de uso de IA e as recomendações sobre inglês, soft skills, portfólio e efetivação.
- O relatório cita um "relatório anterior" (catálogo de cursos de redes e roteiro Azure). Se ele não estiver em `docs/contexto/`, não reconstrua esse conteúdo de memória. Crie marcadores "Aguardando relatório anterior" e me avise.
- Estes princípios, todos tirados do relatório, guiam as decisões de produto:
  1. **Tripé**: fundamentos, multiplicadores (inglês, comunicação, uso crítico de IA) e prova prática.
  2. **A prioridade nº 1 é a efetivação.** A janela fecha na formatura ou nos 2 anos de estágio, o que vier primeiro.
  3. **A especialização sai de um test-drive** e é decidida até meados de 2027, com 5 critérios nesta ordem: demanda real por juniores, proximidade com o estágio, interesse confirmado na prática, resistência à automação e custo das credenciais.
  4. **A IA é professora particular, não autora.** Delegar à IA durante a aprendizagem prejudica a depuração. Perguntar "por quê", pedir explicação e depurar sozinho preservam o aprendizado. Uma sessão semanal fixa sem IA mede a evolução real.
  5. **Inglês escrito e falado** é o diferencial mais barato. No EF EPI, o Brasil tem 513 em leitura, 418 em fala e 373 em escrita.
  6. **O curso não diferencia, a evidência diferencia.** Um portfólio pequeno e bem cuidado vale mais que certificados.
  7. **As ressalvas importam.** Quando o relatório marca um dado como incerto (por exemplo, números do Indeed possivelmente dos EUA ou recursos "não verificados"), o app mostra a ressalva.

## 5. Conceito e identidade

Metáfora central: **"Sua carreira é uma série. Você é o protagonista. Cada temporada termina com uma entrega real."** O nome "Roteiro" tem dois sentidos: o roteiro de uma série e o roteiro de estudos. Na Fase 0, proponha até 3 nomes alternativos com tagline. Se eu não escolher, siga com "Roteiro".

### 5.1 Glossário de produto (ponto de partida, pode refinar)

A metáfora nunca pode custar clareza. Quando o nome for criativo, mostre também o termo comum (por exemplo, "Ensaios · revisão espaçada").

| Conceito | Nome no app | Observação |
|---|---|---|
| Dez/2026: configuração e diagnóstico | Temporada 0, Pré-produção | onboarding, laboratório, nivelamento |
| Trimestre | Temporada | 4 temporadas em 2027 |
| Semana | Arco | cerca de 12 arcos por temporada |
| Sessão diária (~40 min) | Episódio | unidade principal de estudo |
| Bloco dentro do episódio | Cena | revisão, conteúdo, prática, fechamento |
| Projeto de fim de semana (2 a 3 h) | Episódio especial | modo maratona |
| Avaliação e entregável do trimestre | Season finale | checkpoint com entrega real |
| Test-drive de uma trilha (2 a 4 semanas) | Piloto | no fim eu "renovo" ou "cancelo" a série |
| Revisão espaçada (flashcards) | Ensaios | |
| Revisão de erros | Sala de edição | onde se refazem as "tomadas" erradas |
| Painel de estatísticas | Bastidores | |
| Brag document e portfólio | Reel | o "rolo de destaques" que te contrata |
| Cenários interativos de decisão | Casos | situações do estágio |

### 5.2 Direção de arte

- **É proibido copiar marcas.** Nada de nomes, logos, mascotes, paletas-assinatura, sons ou layouts idênticos aos de Netflix, Duolingo ou outros produtos. Aproveite a mecânica e crie uma identidade própria. A interface não cita essas marcas.
- Conceito visual sugerido: **"o roteiro encontra o código"**. Títulos em fonte monoespaçada, que lembra tanto roteiro de cinema quanto editor de código. Corpo de texto em sans-serif bem legível. Fundo escuro de sala de cinema, com um acento quente de "luz de refletor" (âmbar ou dourado) e uma cor própria para cada trilha. Também deve haver um tema claro.
- Mascote opcional e original (por exemplo, uma claquete com personalidade) em SVG simples. Se não ficar bom, não use mascote.
- As capas dos episódios são geradas por código (SVG, gradientes, padrões geométricos por trilha). Nenhuma imagem com direitos autorais.
- Micro-interações com propósito: acerto, erro, fim de cena, ofensiva mantida, season finale. Sons originais via Web Audio, com botão de mudo. Respeite `prefers-reduced-motion`.
- Fontes e assets ficam empacotados localmente, para o app funcionar offline.
- Acessibilidade no nível WCAG 2.2 AA: contraste, foco visível, navegação completa por teclado e rótulos ARIA. Atalhos: 1 a 4 escolhem alternativas, Enter confirma, Espaço vira o flashcard e `?` mostra os atalhos.
- Na Fase 0, entregue os design tokens (cores com razão de contraste, tipografia, espaçamento, raios, sombras e movimento) antes de implementar.

## 6. Como é um dia de uso

1. **Abro o app e vejo o Início em formato de catálogo.** O destaque principal é o "Episódio de hoje", com um botão "Ação!" para começar, o motivo da escolha ("Por que este episódio hoje?"), a ofensiva, a meta da semana e a contagem regressiva do próximo marco.
2. **Faço um episódio de cerca de 40 min.** A duração é ajustável (15, 25, 40 ou 60 min) e o "Diretor" (§8.4) redimensiona as cenas.
   - **Cena 1, "Anteriormente em…"** (2 a 3 min): 3 perguntas de recuperação sobre episódios anteriores.
   - **Cena 2, Ensaio** (5 a 8 min): flashcards vencidos.
   - **Cena 3, Conteúdo** (12 a 15 min): vídeo ou artigo com exemplo resolvido e perguntas embutidas.
   - **Cena 4, Prática** (12 a 15 min): exercícios com apoio decrescente (completar, depois ordenar, depois escrever do zero), em sandbox quando fizer sentido.
   - **Cena 5, Corte final** (2 a 3 min): antes de ver o resultado, informo minha confiança de 1 a 5. Depois escrevo "explique em 2 frases", que vai para o diário, e vejo o gancho "No próximo episódio…".
3. **O próximo episódio começa sozinho** após uma contagem de 10 s, que posso cancelar. Se eu sair, a sessão fecha com um resumo.
4. **No fim de semana há o episódio especial**: um projeto guiado de 2 a 3 h com checklist, cronômetro de foco e a regra "um tutorial, uma variação própria" (refazer de memória, mudar o domínio, acrescentar uma funcionalidade e publicar).
5. **Uma vez por semana há a sessão desplugada**, em dia configurável: sem IA, sem dicas e sem consulta. É o termômetro da evolução real.

## 7. Escopo funcional

### 7.1 Obrigatório (MVP)

**A. Onboarding e diagnóstico**

- Perguntas: semestre, data prevista de formatura, data de início do estágio (para calcular o limite de 2 anos), área e tarefas do estágio, modelo de trabalho (presencial, híbrido ou remoto), horas por semana, dias e horários preferidos, autoavaliação de inglês por habilidade (leitura, escuta, fala, escrita) e objetivos.
- Nivelamento curto por fundamento (5 a 8 questões cada, com ajuste simples de dificuldade). O resultado define o ponto de partida e os episódios que posso pular.
- Geração do plano com datas reais. Se a formatura for em meados de 2028, as Temporadas 3 e 4 andam cerca de 6 meses para frente, sem ultrapassar o limite de 2 anos de estágio.
- Tudo pode ser editado depois em Configurações.

**B. Início (catálogo)**

Um destaque principal e fileiras: Continuar de onde parou · Episódio de hoje · Temporada atual · Ensaios pendentes · Sala de edição · Pilotos disponíveis · Em alta no mercado (fundamentos mais pedidos, com as contagens do estudo Inteli citado no relatório e a fonte) · Minha lista (links e vídeos que eu salvar) · "Porque você praticou X…". Os cards mostram capa, duração, nível, trilha e barra de progresso.

**C. Trilha (vista em caminho)**

A mesma temporada desenhada como um caminho de nós (episódios, especiais e season finale), com os estados bloqueado, disponível, concluído e dominado. Posso alternar entre Catálogo e Trilha.

**D. Player de episódio**

Cenas em sequência, artigos em MDX embutidos, vídeos incorporados (`youtube-nocookie.com`) com painel de notas ao lado e anotações com marcação de tempo, e links externos para os cursos oficiais.

**E. Motor de exercícios**

Tipos mínimos:

- múltipla escolha;
- verdadeiro ou falso, com justificativa;
- completar lacunas em código;
- ordenar linhas (problemas de Parsons);
- associar pares (termo e definição, comando e efeito);
- prever a saída;
- caçar o bug, incluindo código "gerado por IA" com erro sutil, para treinar a revisão, que é o que o mercado quer de um júnior;
- digitar um comando, validado por padrões aceitos;
- resposta aberta ou "explique com suas palavras", com autoavaliação por rubrica.

Todo item traz a explicação da resposta certa e um feedback específico para cada alternativa errada. Os erros viram cards nos Ensaios e entram na Sala de edição.

**F. Sandboxes no navegador, offline**

- SQL com sql.js e bancos de exemplo. A validação compara o resultado da consulta com o esperado.
- Python com Pyodide servido localmente. A validação usa testes automáticos.
- Terminal simulado: xterm.js com um simulador de comandos Git, Bash e PowerShell sobre um sistema de arquivos virtual. **O app nunca executa comandos reais na minha máquina.**
- Primeiro jogo, já no MVP: **Detetive SQL**, um mistério com história própria resolvido com consultas, que reaproveita a sandbox de SQL.

**G. Ensaios (repetição espaçada)**

Algoritmo FSRS (`ts-fsrs`), com baralhos por fundamento e de inglês técnico. Importação e exportação em CSV compatível com o Anki.

**H. Gamificação ética**

- XP por cena, com bônus por acerto de primeira, por sessão desplugada e por entradas no Reel.
- **Ofensiva diária**, mantida pela meta mínima (1 cena, cerca de 10 min). A meta completa dá bônus.
- **Ofensiva semanal**: cumprir as horas planejadas da semana. É a métrica principal, por ser mais justa com quem trabalha e estuda.
- **Protetor de ofensiva**: ganho a cada 7 dias seguidos, com no máximo 2 acumulados.
- **Folga planejada**: um dia configurável (por exemplo, 1 por semana) que não quebra a ofensiva.
- **Modo prova**: no período que eu configurar, as metas caem pela metade sem quebrar a ofensiva. Isso espelha a redução de jornada que a Lei do Estágio prevê em época de provas.
- **Domínio por fundamento**, em níveis de 0 a 5, que decai devagar quando não há revisão.
- Conquistas temáticas e níveis com nomes da equipe de filmagem.
- **Liga contra mim mesmo**: comparação com a minha média das últimas 4 semanas. Sem ranking com outras pessoas.
- **Sem vidas nem corações.** Errar faz parte do aprendizado, e o erro vai para a Sala de edição.
- **Sem dark patterns**: nada de culpa, contagem agressiva de perdas ou notificações insistentes.

**I. Bastidores (painel)**

Mapa de calor dos dias estudados · horas por fundamento comparadas à meta · precisão por tipo de exercício · retenção nos Ensaios · evolução nas sessões desplugadas · **termômetro de calibração**, que cruza a confiança declarada com o acerto real (o relatório cita o estudo da METR em que a sensação de produtividade enganou os próprios desenvolvedores) · progresso da temporada · contagem regressiva dos marcos.

**J. Carreira** (é o que mais pesa na efetivação)

- **Reel (brag document)**: registro semanal do que entreguei, do problema que resolvi, do impacto e da evidência ou link, com lembrete. Exporta Markdown para o relatório semestral do estágio, para a conversa de efetivação e para o LinkedIn.
- **Linha do tempo de marcos** com contagem regressiva: conversa com o gestor sobre os critérios de efetivação (jan/2027), relatórios semestrais, prazo do CS50x (30/06/2027), decisão de trilha (meados de 2027), conversa formal de efetivação (3º trimestre), plano B pronto cerca de 4 meses antes da formatura, formatura e limite de 2 anos de estágio. As datas são dados editáveis, cada uma com fonte e status de verificação.
- **Roteiros de conversa** (modelos): 1:1 com o gestor, atualização de status, pedido de feedback e conversa de efetivação.
- **Portfólio**: 2 ou 3 projetos, cada um com a checklist de README do relatório (objetivo, tecnologias, como rodar, imagens ou GIF, desafios, próximos passos, deploy funcionando, nenhum segredo no código e a minha parte em trabalhos de grupo).
- **Credenciais**: rastreador com custo, prazo e status. Exemplos do relatório: o certificado do CS50 é gratuito; OCI Foundations é gratuito; a Security+ SY0-701 em português vale até 13/08/2027; a ISC2 CC deixou de ser gratuita.
- **Radar de vagas**: eu registro à mão vagas reais da minha cidade (título, empresa, nível, skills pedidas, se pede inglês, link). O app agrega a frequência de cada skill e alimenta a matriz de decisão. Sem scraping.

**K. Pilotos (test-drive) e matriz de decisão**

- Um "trailer" para cada trilha: Cloud/DevOps/plataforma, Cibersegurança, Dados, IA aplicada, Back-end/full-stack, Infra/redes/suporte, QA e o nicho ERP/SAP. Cada trailer mostra o sinal de demanda, a entrada para júnior, a exposição à IA e a primeira credencial, com as ressalvas do relatório.
- Cada piloto é uma camada do **projeto em camadas** do relatório: API REST com banco; deploy com IaC e CI/CD; painel em SQL ou Power BI; chatbot RAG sobre a documentação; hardening com base no OWASP; testes automatizados. Cada camada dura de 2 a 4 semanas.
- No fim de cada piloto avalio interesse, energia, facilidade e conexão com o estágio.
- **Matriz de decisão** com os 5 critérios do relatório, na ordem dada e com pesos editáveis. Ela combina os dados de mercado pré-preenchidos, as minhas notas e o Radar de vagas, e gera um ranking com justificativa em texto. Há um lembrete para decidir até junho de 2027.

**L. Séries paralelas (sempre ativas)**

- **Inglês técnico**: escrita curta quase diária (mensagem de commit, descrição de PR, trecho de README, atualização de status) com rubrica; vocabulário técnico nos Ensaios; leitura de documentação; e um **Estúdio** semanal de fala, em que gravo de 60 a 90 s pelo microfone, ouço e me avalio por rubrica. A transcrição pela Web Speech API é opcional, e o app avisa que o áudio pode ir para o serviço do navegador.
- **IA com responsabilidade**: episódios sobre usar a IA como tutora, revisar código gerado e conhecer os riscos do OWASP.
- **Casos**: cenários interativos de escolha (incidente em produção, pedir os critérios de efetivação, comunicar um atraso, receber um feedback difícil), com feedback para cada escolha.

**M. Dados e privacidade**

Tudo fica local. Backup e exportação em JSON, com importação sem perda. Nenhuma telemetria.

### 7.2 Desejável (depois do MVP, na ordem que eu escolher)

- **Mentor IA** (§9).
- **Vídeo interativo**: pausar em marcações de tempo e fazer uma pergunta (YouTube IFrame API).
- **Mais jogos originais**, sem recriar jogos existentes: Sub-redes contra o relógio, Aventura no terminal, Batalha OWASP (cartas de ataque contra defesa) e Contra-relógio de revisão.
- **Simulados de certificação** com questões originais, alinhadas aos objetivos públicos dos exames. Nunca use questões vazadas ("dumps").
- **PWA instalável** no Edge ou no Chrome, com cache offline.
- **Lembretes** por notificação do navegador, com minha permissão.
- **"Por dentro do Roteiro"**: série bônus que ensina a arquitetura do próprio app (TypeScript, React, SQL, API) com exercícios sobre o código dele. O relatório diz para nunca apresentar código que eu não saiba explicar, e esta série resolve isso.
- Acesso pelo celular na rede local, desligado por padrão. Pergunte antes de ativar.

### 7.3 Fora de escopo

Contas e login, multiusuário, nuvem, pagamentos, ranking social, scraping de vagas e execução de comandos reais do sistema a partir do navegador.

## 8. Conteúdo

### 8.1 Princípios

1. **Curadoria e prática valem mais que reescrever cursos.** O app organiza os cursos gratuitos citados no relatório (CS50x, MIT Missing Semester, LFS101, Curso em Vídeo, OWASP Top 10:2025, Kaggle Learn, SQLBolt, Exercism e outros) e entrega o que eles não entregam: recuperação, repetição espaçada, prática curta, medição, plano e carreira.
2. **Artigos próprios curtos**, de 3 a 7 min de leitura, originais, com exemplos e fontes. Nunca copie texto de terceiros.
3. **Conteúdo como código**: arquivos em `content/` (MDX e YAML/JSON), validados por schemas Zod nos testes e no build. Um erro de schema quebra o build.
4. **Esquema mínimo.** Exercício: `id`, tipo, fundamento, dificuldade, enunciado, resposta ou respostas, explicação, feedback por distrator e tags. Episódio: objetivos de aprendizagem com verbos observáveis, duração, pré-requisitos, recursos e cenas.

### 8.2 Volume do MVP

- **Temporada 0, Pré-produção (dez/2026)**, com 5 a 7 episódios: tour do app; nivelamento; montagem do laboratório (Git, VS Code, Python e WSL2, com instruções que eu executo e o app registra); GitHub Student Developer Pack; organização do GitHub com README de perfil; início do Reel; preparação da conversa de janeiro com o gestor.
- **Temporada 1, Fundamentos (jan a mar/2027)**: arcos 1 a 4 completos, com todas as cenas e exercícios. Arcos 5 a 12 como roteiro estruturado (títulos, objetivos, recursos e tipos de exercício previstos), prontos para a skill de geração (§8.5).
- **Temporadas 2 a 4**: esqueleto com arcos, objetivos, entregáveis e marcos de carreira, seguindo a tabela trimestral abaixo.
- **Mínimos**: 150 exercícios variados, 200 flashcards (comandos, SQL, HTTP, Git, redes e vocabulário técnico em inglês), 8 trailers de trilha, 6 Casos e 1 season finale (Temporada 1).

Plano trimestral (resumo, os detalhes estão no relatório):

| Temporada | Período | Foco técnico | Estágio e carreira | Season finale |
|---|---|---|---|---|
| 1, Fundamentos | jan a mar/2027 | CS50x semanas 0 a 5; Python e SQL; Git; LFS101 | Critérios de efetivação com o gestor; Reel; Student Pack; comunidade (He4rt ou Rocketseat); inglês escrito diário | GitHub organizado e primeiros exercícios publicados |
| 2, Primeira entrega | abr a jun/2027 | Terminar o CS50x até 30/06; projeto em camadas, fase 1 (API, banco e deploy); Docker | 1º relatório semestral; test-drive de 2 trilhas; 1 credencial gratuita ou barata | Certificado CS50 e projeto 1 no ar com README completo |
| 3, Especialização | jul a set/2027 | Trilha escolhida; CI/CD e IaC ou camada de dados/IA; OWASP Top 10 no projeto | Conversa formal de efetivação; currículo e LinkedIn em português e inglês; 1 meetup ou TDC | Projeto 2 na trilha e LLM usado com responsabilidade |
| 4, Efetivação | out a dez/2027 | Credencial de nível associado (se houver orçamento); entrevistas simuladas, inclusive em inglês | Hacktoberfest presencial; candidaturas do plano B; formatura | Efetivação ou vaga júnior; 2 ou 3 projetos e 1 contribuição open source |

### 8.3 Precisão (inegociável)

- Não invente URLs, IDs de vídeo, datas, preços nem estatísticas. Verifique cada link externo acessando-o. Se não conseguir, marque `verificado: false` e o app mostra "link não verificado".
- Mantenha `docs/PENDENCIAS-DE-VERIFICACAO.md` com tudo o que precisa de checagem humana.
- Preserve as ressalvas do relatório e a data de referência dos dados ("dados de dez/2026").
- Depois de gerar cada lote de conteúdo, faça uma **revisão independente**, de preferência com um subagente que não escreveu o lote, procurando respostas erradas, enunciados ambíguos, distratores fracos e links não verificados. Corrija antes de seguir.

### 8.4 O "Diretor" (algoritmo que monta o episódio do dia)

- **Entradas**: plano da temporada, cards vencidos, domínio por fundamento (com prioridade para os mais fracos), intercalação (não repetir o mesmo assunto em 2 dias seguidos, exceto o projeto), tempo disponível no dia, modo prova, marcos próximos e o dia da sessão desplugada.
- **Saída**: o episódio com as cenas e a explicação visível "Por que este episódio hoje?".
- Precisa ser determinístico para um mesmo estado e coberto por testes unitários.
- **Ritmo padrão** (editável): segunda, Python/CS50 · terça, SQL · quarta, CS50/Python · quinta, Git e Linux · sexta, revisão intercalada e sessão desplugada · sábado ou domingo, episódio especial. O inglês aparece em pelo menos 3 episódios por semana.

### 8.5 Skill de geração de conteúdo

Crie uma skill de projeto do Claude Code em `.claude/skills/gerar-conteudo/SKILL.md`. Ela deve ensinar uma sessão futura a gerar novos arcos e episódios seguindo o schema, as regras de precisão e o estilo, e a rodar a validação no fim. Assim, mais tarde, eu peço "gere os arcos 5 a 8 da Temporada 1" e o conteúdo sai no padrão.

## 9. Mentor IA (fase opcional, pergunte antes)

- **Papel: tutor socrático, nunca autor.** Escada de dicas: (1) pergunta conceitual; (2) pista; (3) exemplo análogo; (4) solução comentada, só depois que eu registrar uma tentativa.
- Fica desligado automaticamente nas sessões desplugadas e nas season finales.
- **Usos**: explicar o erro de um exercício, dar feedback de escrita em inglês com rubrica, simular entrevista (inclusive em inglês) e revisar README.
- **Provedor** (me pergunte qual):
  - (a) modelo local via Ollama: grátis, mas exige instalação e download de alguns GB;
  - (b) API do Claude: paga, chamada só pelo servidor local, com a credencial fora do repositório.
- Para a opção (b), use a skill `claude-api` (ou a documentação oficial) para escolher modelo, SDK e autenticação atuais. Não use IDs de modelo de memória. O padrão recomendado hoje é `claude-opus-5-5`; se eu quiser um modelo mais barato, a decisão é minha.
- Para autenticar na opção (b), prefira `ant auth login` (conta do Claude Console, separada do claude.ai). A alternativa é a variável `ANTHROPIC_API_KEY` em `.env`. Me avise disto: se o Claude Code disser que o `/login` dele está expirando ou expirou, eu devo rodar `/login` antes de seguir. Senão ele pode passar a usar essa credencial do Console sem perguntar, mandando a conversa para a organização do Console e cobrando por ela.
- **Limite de custo mensal** configurável, com contador e corte. Tratamento de erros e de timeouts. Log local de uso.
- Esta parte deve ficar boa o bastante para eu apresentá-la como o "projeto que usa LLM com responsabilidade" que o relatório recomenda, com um README explicando as decisões.

## 10. Stack e arquitetura

O padrão está abaixo. Só mude com um motivo forte, registrado num ADR curto em `docs/adr/`.

- **Runtime**: Node.js LTS atual (22 ou mais recente) e npm. Não exija pnpm nem yarn. TypeScript estrito em tudo.
- **Front-end**: React com Vite; React Router ou TanStack Router; TanStack Query; Tailwind CSS com design tokens próprios; primitivas acessíveis (Radix ou equivalente) com visual próprio; Motion para animações; Recharts ou visx para gráficos; MDX para artigos; realce de sintaxe.
- **Back-end**: servidor Node local (Fastify ou Hono) que expõe a API e, em produção, serve os arquivos estáticos. Schemas Zod compartilhados entre front e back. Bônus didático: uma pequena "API de estudo" local, com endpoints que devolvem status codes variados, para os exercícios de HTTP/REST.
- **Banco**: SQLite com Drizzle ORM e migrações. **Restrição**: nenhuma dependência que exija compilação nativa no Windows (node-gyp ou Visual Studio Build Tools). Se o `better-sqlite3` não tiver binário pré-compilado para a minha versão do Node, use `node:sqlite` ou outra alternativa sem compilação. O banco fica em `data/`, fora do git.
- **Sandboxes**: sql.js, Pyodide (com os arquivos servidos localmente) e xterm.js. **Repetição espaçada**: ts-fsrs.
- **Testes**: Vitest (com Testing Library) para lógica e componentes; Playwright para o fluxo de ponta a ponta. Os navegadores do Playwright só são instalados com minha autorização.
- **Qualidade**: ESLint e Prettier (ou Biome). O comando `npm run check` roda typecheck, lint, testes e validação de conteúdo.
- **Execução**: `npm run dev` (front e back com recarga), `npm run build`, `npm start` (em `http://127.0.0.1:<porta>`) e um `iniciar-roteiro.cmd` que eu abro com dois cliques e que abre o navegador. O servidor escuta só em `127.0.0.1`.
- **Datas**: fuso America/Sao_Paulo. O "dia" da ofensiva vira à meia-noite local, com opção de virada às 3 h para quem estuda tarde.
- **Estrutura sugerida**: `client/`, `server/`, `shared/`, `content/`, `data/`, `docs/` e `tests/`. Prefira simplicidade legível, porque eu vou estudar este código.
- **Convenções**: código e identificadores em inglês; interface e conteúdo em português do Brasil; commits em inglês no padrão Conventional Commits (também é treino para mim); README principal em inglês, com versão em português.
- **Modelo de dados inicial** (refine na Fase 0): `user_profile`, `settings`, `attempt` (com confiança declarada, uso de IA e tempo), `card` e `review_log` (FSRS), `streak_day`, `xp_event`, `achievement`, `milestone`, `brag_entry`, `project`, `credential`, `job_post`, `pilot_rating`, `decision_weights` e `ai_usage`. O conteúdo vem dos arquivos de `content/` e o progresso fica no banco.

## 11. Protocolo de permissões

Antes de instalar qualquer coisa global (winget, Node, Git, Python, WSL, Ollama, navegadores do Playwright), criar atalhos ou tarefas agendadas, escutar em outra interface além de `127.0.0.1`, publicar ou fazer push para o GitHub, ou rodar comandos com efeito fora da pasta do projeto, **pare e me mostre**:

1. o quê;
2. por quê;
3. o comando exato;
4. o tamanho e o tempo aproximados;
5. como desfazer.

Depois espere o meu "sim".

- Prefira o `winget` para instalações (por exemplo, `winget install OpenJS.NodeJS.LTS`).
- O `npm install` das dependências do projeto, dentro da pasta, não precisa de pergunta.
- Segredos nunca entram no repositório: `.env` vai no `.gitignore`, e um `.env.example` documenta as variáveis.
- No início, verifique o ambiente: `node -v`, `npm -v`, `git --version` e a versão do PowerShell.

## 12. Processo de trabalho

- **Fase 0, descoberta e plano (sem código)**: ler o relatório; checar o ambiente; fazer no máximo 4 perguntas objetivas, de preferência num único bloco; entregar arquitetura, modelo de dados, mapa de telas, design tokens, glossário final, backlog por fase com critérios de aceite e riscos. Depois, esperar aprovação.
- **Fase 1, fundação**: repositório git, `CLAUDE.md` com as convenções do projeto, `docs/PROGRESSO.md`, estrutura de pastas, design system (com uma página interna de styleguide), layout, onboarding e geração do plano, persistência e backup.
- **Fase 2, motor de aprendizagem**: player e cenas, todos os tipos de exercício, FSRS, XP, ofensivas, protetores, folga, modo prova, Diretor e Sala de edição.
- **Fase 3, catálogo e conteúdo**: Início em formato de catálogo, Trilha, Temporada 0 completa, Temporada 1 (arcos 1 a 4 completos e 5 a 12 roteirizados), esqueleto das Temporadas 2 a 4 e skill de geração.
- **Fase 4, sandboxes e Bastidores**: SQL, Python e terminal simulado; o jogo Detetive SQL; painel com o termômetro de calibração.
- **Fase 5, carreira**: Reel, marcos, portfólio, credenciais, Radar de vagas, Pilotos e matriz, Casos e Estúdio de inglês.
- **Fase 6, desejáveis**: eu escolho quais e em que ordem.
- **Fase 7, polimento**: acessibilidade, desempenho, testes de ponta a ponta, README (inglês e português) com imagens ou GIF e guia de conteúdo.

**Em cada fase**: implemente em fatias verticais; rode `npm run check`; abra o app e confira a interface de verdade no navegador; atualize `docs/PROGRESSO.md`; faça commit. No fim, me entregue um resumo curto com o que foi feito, como testar (passo a passo), o que ficou pendente, as decisões tomadas e o que precisa de mim. **Pare no fim de cada fase** para eu validar.

Se a sessão acabar no meio, a próxima precisa conseguir retomar lendo só o `CLAUDE.md` e o `docs/PROGRESSO.md`.

## 13. Critérios de aceite do MVP (Fases 1 a 5)

- [ ] Num Windows 11 com Node LTS, `npm install` e `npm run dev` funcionam sem ferramentas de compilação nativa, e o `iniciar-roteiro.cmd` abre o app.
- [ ] O app funciona offline, exceto vídeos e links externos.
- [ ] O onboarding leva menos de 10 minutos e gera um calendário com datas reais e marcos.
- [ ] Consigo fazer um episódio completo de 40 min com as 5 cenas, ganho XP, vejo a ofensiva atualizar e meus erros aparecem na Sala de edição e nos Ensaios.
- [ ] Os testes cobrem as regras de ofensiva: virada de dia no fuso, protetor, folga planejada, modo prova e ofensiva semanal.
- [ ] O Diretor gera episódios diferentes conforme o meu histórico e explica o motivo, com testes.
- [ ] As sandboxes de SQL e Python validam respostas offline, e o terminal simulado nunca executa comandos reais.
- [ ] Todo o conteúdo passa na validação de schema, nenhum link é inventado e as pendências estão em `docs/PENDENCIAS-DE-VERIFICACAO.md`.
- [ ] Exporto o Reel em Markdown e o backup em JSON, e reimporto o backup sem perda.
- [ ] A verificação automática de acessibilidade (axe) não acusa violações críticas, e a navegação por teclado é completa.
- [ ] A interface não tem marca, nome ou elemento visual de terceiros.

## 14. O que não fazer

- Não copiar identidade visual, nomes, mascotes ou sons de Netflix, Duolingo ou outros apps.
- Não inventar dados, links, datas, preços ou IDs de vídeo.
- Não usar vidas, corações nem mecânicas de culpa.
- Não executar comandos reais do meu sistema a partir do app.
- Não instalar nada global nem publicar nada sem minha autorização.
- Não gerar tudo de uma vez sem checkpoints, nem dar uma fase por concluída sem rodar e verificar.
- Não sacrificar clareza pela metáfora.
- Não deixar decisão importante sem registro (ADR curto). Eu preciso conseguir explicar este projeto numa entrevista.

## 15. Sua primeira resposta

Comece pela Fase 0:

1. Confirme que leu o briefing e o relatório e cite, em até 5 linhas, os pontos que mais vão moldar o produto.
2. Rode a checagem de ambiente e diga o que falta instalar, sem instalar nada.
3. Faça suas perguntas (no máximo 4).
4. Depois das minhas respostas, entregue o plano completo da Fase 0 e espere a minha aprovação.
