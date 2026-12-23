# Modo Trabalho (documento vivo)

Ideia pedida em 14/12/2026: além do modo Estudo, o app tem um modo **Trabalho**. Nele você faz anotações do seu trabalho, com subdivisões, e cria chamados a partir do que escolher.

**Regra deste documento:** ao final de cada tarefa do Claude neste projeto, esta ideia é revisada e melhorada, com uma entrada nova em [Evolução](#evolução). O MVP foi feito na **Fase 2B** (ADR 0022).

Situação: **MVP implementado em 22/12/2026.** O acesso pelo celular ainda depende de ligar o Tailscale.

---

## 1. Para que serve

- Registrar o dia a dia do HelpDesk sem perder nada: o que aconteceu, o que você tentou e o que resolveu.
- Transformar anotações soltas em **chamados bem escritos**. Escrever bons tickets é uma habilidade que o plano já trata como prioridade na Temporada 1.
- Guardar provas do seu trabalho para o **Reel** e para as conversas de efetivação (R2 e R3).
- Funcionar bem no **celular**, que é onde você vai anotar durante o expediente.

## 2. Princípios

- **Seus dados não saem dos seus aparelhos.** O modo Trabalho nunca envia anotações nem chamados a serviço nenhum. O Mentor IA (Fase 6) só lê dados do modo Trabalho se você ligar isso de forma explícita.
- **Discreto.** No trabalho, a tela pode ser vista por colegas. O modo Trabalho tem visual sóbrio: sem mascote, sem sons por padrão, sem XP na tela e sem termos de série. Usa os nomes comuns: "Anotações" e "Chamados".
- **Captura em segundos.** Anotar tem que ser mais rápido que abrir o bloco de notas: um toque (ou a tecla `n`) abre uma nota rápida que cai na caixa de entrada.
- **Organizar depois.** Primeiro você anota; organizar na árvore e virar chamado pode ser feito no fim do dia.
- **Cuidado com dados sensíveis.** Não guardar senhas nem dados pessoais de usuários (LGPD). O app avisa quando o texto parece ter uma senha, um CPF ou um número de cartão, e sugere mascarar.
- **Sem cobrança.** Nada de "você não anotou hoje". O modo Trabalho não mexe na ofensiva de estudo.

## 2b. Para cada pessoa, conforme o perfil

Desde o onboarding para qualquer pessoa (ADRs 0011 e 0012), o modo Trabalho segue o perfil de quem está usando:
- **De quem é:** as anotações e os chamados pertencem a cada pessoa (`person_id`). Trocar de pessoa troca o caderno inteiro.
- **Quando aparece:**
  - para quem estagia, trabalha ou é freelancer, o seletor Estudo | Trabalho aparece desde o início;
  - para quem só estuda ou procura vaga, ele fica em Configurações como "Caderno de projetos" (mesma árvore e mesmos chamados, usados para projetos pessoais e do portfólio).
- **Categorias de chamado conforme a área do trabalho:**
  - HelpDesk e infraestrutura: hardware, software, rede, acesso e conta, impressora, e-mail;
  - desenvolvimento e QA: bug, melhoria, deploy, revisão de código;
  - dados: relatório, carga de dados, acesso a dados, qualidade do dado.

  As categorias continuam editáveis.
- **Cadernos iniciais:** o texto "O que você faz no trabalho" do perfil vira uma sugestão de cadernos para o primeiro uso (você aceita, muda ou descarta).
- **As particularidades valem aqui também:**
  - quem pediu ajuda para manter o foco vê a nota rápida em destaque e um passo por vez ao abrir um chamado;
  - quem usa leitor de tela não tem nada mudando sozinho na tela (a fila de envio avisa por texto).

## 3. Como se troca de modo

- Um seletor **Estudo | Trabalho** no topo, sempre visível, e um atalho de teclado (a definir, sem colidir com os da Fase 2).
- O modo fica lembrado **por aparelho**: o celular pode abrir direto no Trabalho e o PC no Estudo.
- Cada modo tem seu próprio menu e sua própria tela inicial. O acento de cor muda (a cor da série "Sistemas", ligada a infra e suporte) e o rótulo do modo aparece por escrito, para a cor não ser o único sinal.
- A busca do modo Trabalho procura só nos dados do Trabalho.
- **Aba discreta:** no Trabalho, a aba do navegador mostra o título "Anotações" e o símbolo da marca em uma cor (ADR 0018), sem o âmbar. A marca em cores fica para o Estudo.
- **Cores:** o botão principal mantém o azul da marca nos dois modos (ADR 0019). A ficha de prioridade usa as cores das séries, nunca o âmbar ou o azul da marca, e sempre vem com o texto.

## 4. Anotações com subdivisões

- **Árvore de anotações.** Cada anotação pode ter sub-anotações, sem limite fixo de níveis (a interface recomenda até 5). Os itens do primeiro nível funcionam como cadernos, por exemplo: "Chamados do dia", "Procedimentos", "Equipamentos", "Reuniões", "Aprendizados".
- **Conteúdo:** título, texto em Markdown, listas de verificação, etiquetas e datas de criação e alteração.
- **Organizar:**
  - arrastar e soltar no PC;
  - no teclado: `Alt+↑/↓` para mudar a ordem, `Tab` e `Shift+Tab` para descer ou subir um nível;
  - no celular, um menu "Mover para…".
- **Caixa de entrada** para as notas rápidas que ainda não foram organizadas.
- **Modelos** (templates):
  - Diário do turno: o que chegou, o que resolvi, o que ficou pendente, o que aprendi.
  - Procedimento: passo a passo que vira base de conhecimento.
  - Reunião: pauta, decisões e próximos passos.
- **Busca** por texto e etiqueta.
- **Arquivar e Lixeira** com 30 dias para recuperar. Nada é apagado de uma vez sem confirmação.

## 5. Chamados

- **Criar a partir do que você escolher:**
  - uma anotação inteira;
  - um trecho selecionado de uma anotação (vira a descrição, com referência à nota de origem);
  - um item de uma lista de verificação;
  - outro chamado (desdobramento);
  - um marco do roteiro ou um episódio de estudo (por exemplo, uma melhoria que você quer propor).

  O chamado já nasce com título e descrição sugeridos, e a ligação com a origem fica nos dois lados.
- **Campos:**
  - título e descrição;
  - tipo: atendimento, tarefa sua ou melhoria;
  - solicitante (texto livre; sem dados pessoais desnecessários);
  - categoria: hardware, software, rede, acesso e conta, impressora, e-mail, outro (editável);
  - impacto e urgência, que geram a prioridade pela matriz 3×3 usada em service desk (ITIL);
  - status: novo, em andamento, aguardando usuário, aguardando terceiro, resolvido, fechado;
  - passos para reproduzir, o que já foi tentado, solução e causa;
  - tempo gasto (opcional).
- **Histórico:** cada mudança de status e cada atualização vira um item na linha do tempo do chamado.
- **Modelos por categoria**, como "Sem internet", com uma lista de diagnóstico (ipconfig, ping, nslookup). Os comandos são para você rodar na máquina, nunca pelo app (ADR 0005).
- **Copiar para o sistema da empresa:** botão que gera o texto do chamado em formato limpo para colar no sistema oficial. O Larnape **não se conecta** ao sistema de chamados da empresa.
- **Revisão da escrita:** uma checklist curta antes de fechar (o título diz o problema? dá para reproduzir? a solução está clara?). É o mesmo critério dos exercícios de escrita de tickets da Temporada 1.

## 6. Ligações com o resto do app

- **Reel:** chamado resolvido com impacto vira sugestão de entrada no Reel (Fase 5), que você aceita ou descarta.
- **Base de conhecimento:** chamado resolvido pode virar uma anotação de procedimento.
- **Diretor (Fase 2):** se muitos chamados da semana forem de rede, o Diretor pode sugerir reforçar redes nos estudos e explicar o porquê. Só usa contagem por categoria, nunca o texto.
- **Casos (Fase 5):** situações reais (sem dados identificáveis) podem inspirar novos Casos.
- **Ensaios (Fase 2.3):** um passo de um procedimento pode virar card ("Criar card" com o texto selecionado já na frente). Esse card leva a etiqueta `trabalho` e fica **fora da exportação para o Anki** por padrão, com uma opção explícita para incluir, porque o Anki pode sincronizar com a nuvem (AnkiWeb).

## 7. No celular, durante o expediente

Decidido em 14/12/2026: você usa o celular também no trabalho, pelos dados móveis, acessando o PC de casa pela rede privada entre os seus aparelhos (plano §12.1, opção A).

- **Tela inicial do Trabalho no celular:**
  - um botão grande de **Nota rápida**, ao alcance do polegar;
  - os chamados abertos, ordenados por prioridade, com o status visível sem abrir;
  - o diário do turno de hoje.
- **Nota rápida sem conexão:**
  - se o PC não responder, a nota fica numa fila no próprio celular e vai sozinha quando a conexão voltar;
  - cada nota nasce com um identificador próprio, então reenviar nunca cria nota duplicada;
  - a tela mostra "2 notas aguardando envio", e nada some sem aviso;
  - o celular apaga a cópia depois que o PC confirma o recebimento.
- **Consulta sem conexão:** o celular guarda uma cópia só para leitura dos chamados abertos e das anotações marcadas com estrela. Assim, dá para consultar um procedimento no meio de um atendimento mesmo sem acesso ao PC. A cópia é atualizada a cada conexão e some quando a pessoa sai ou é removida.
- **Ditado:** para anotar falando, use o ditado do teclado do celular. O Larnape não grava áudio no modo Trabalho.
- **Discrição na tela:** opção "esconder prévias", que mostra só os títulos na lista até você tocar. Útil quando alguém está olhando por cima do ombro.
- **Proteção do aparelho:** o app recomenda deixar a tela do celular com bloqueio, já que ele vai guardar anotações do trabalho. Remover um aparelho pareado corta o acesso dele na hora.
- **Conexão:** o indicador no topo mostra "Conectado ao PC" ou "Sem conexão: notas ficam no celular", com texto e ícone, não só com cor.
- **Ícone:** instalado no celular, o app usa o ícone da marca, o símbolo num quadrado de papel e sem o nome. A versão em uma cor fica como opção.

## 8. Dados (rascunho)

| Tabela | Campos principais |
|---|---|
| (todas) | `person_id`, com `ON DELETE CASCADE`, como as tabelas da migração 0002 |
| `work_note` | id, parent_id, posição, título, corpo (Markdown), etiquetas, na caixa de entrada, arquivada em, apagada em, criada em, alterada em |
| `ticket` | id, título, descrição, tipo, solicitante, categoria, impacto, urgência, prioridade, status, passos, tentativas, solução, causa, minutos, criado em, resolvido em |
| `ticket_event` | ticket_id, tipo (status, atualização, nota), de, para, texto, quando |
| `work_link` | origem (tipo e id), destino (tipo e id), trecho citado |

- `work_note.id` é gerado no aparelho que cria a nota (UUID). É o que permite a fila do celular reenviar sem duplicar.

- Entram no backup como as outras tabelas. Na hora de exportar, uma opção **"sem o modo Trabalho"** gera um backup só de estudo, para levar a outro PC ou mostrar a alguém sem levar anotações do trabalho. Um backup antigo, sem essas tabelas, continua importando: ele passa pelas mesmas migrações antes (como já acontece desde a etapa 2.2).
- O modo Trabalho **não grava nada no motor de estudo** (`study_session`, `attempt`, `xp_event`, `streak_day`). Trabalhar não dá XP nem conta para a ofensiva: estudo e trabalho ficam separados, e o modo continua discreto.
- O texto colado nos campos segue a regra das respostas dos exercícios (`attempt.answer`): é guardado como texto, nunca interpretado nem executado.
- Busca: avaliar a busca de texto completo do SQLite (FTS5) no `node:sqlite`. Se não estiver disponível, usar `LIKE` (ver pendências).

## 9. MVP (Fase 2B) e depois

**MVP**
- Seletor de modo; árvore de anotações com nota rápida e caixa de entrada; chamados com campos, status e histórico; criar chamado a partir de anotação ou trecho; copiar o texto do chamado; busca simples; backup.
- Tudo funcionando bem no celular, com a tela inicial do §7, a fila de notas sem conexão e a opção "esconder prévias".

**Depois**
- Modelos editáveis; sugestões para o Reel; base de conhecimento; detector de dados sensíveis mais completo; anexar fotos tiradas no celular (por exemplo, a etiqueta de patrimônio de um equipamento), guardadas em `data/`; relatório semanal ("o que fiz esta semana") que ajuda no relatório semestral do estágio.

## 10. Perguntas em aberto (para você)

1. Qual sistema de chamados a empresa usa? Serve para o texto copiado sair no formato certo. O app não vai se conectar a ele.
2. A empresa permite anotar informações do trabalho num aparelho pessoal? Vale confirmar com o gestor antes de usar com dados reais.
3. Quais categorias de chamado mais aparecem no seu dia a dia?

Respondidas:
- Onde o celular é usado: em casa e no trabalho (14/12/2026).
- O celular é Android (21/12/2026).
- Os chamados são os dois: os que você atende e as suas tarefas (21/12/2026).

---

## Evolução

### v14 · 23/12/2026
Você achou o modo Trabalho complexo demais. Ele ficou com duas abas (ADR 0023):
- **Criar chamado:** a sala, em texto livre, e o que aconteceu. Quem pediu e "é urgente" são opcionais, e o título sai do próprio texto. As salas já usadas viram sugestão.
- **Criar chamado completo:** o segundo botão, na hora de criar. Abre prioridade, passos, solução e histórico, como antes.
- **Anotações:** um campo aberto e as últimas notas embaixo. Pastas, arquivo e lixeira ficam em "Organizar em pastas".
- **Resolver com um toque** na lista de abertos, com "Desfazer" por alguns segundos.
- **Relatório do dia** no fim das duas abas, com o botão de copiar. Ele cumpre a ideia "Fechar o turno" da v13 sem pedir que você preencha nada.
- **Chamado repetido não duplica:** cada um nasce com um id do aparelho, como as notas.

Ideias para depois do uso real:
- **Chamado sem o computador:** hoje só a anotação espera numa fila. Como o chamado já tem id próprio, ele pode usar a mesma fila.
- **O que mais acontece em cada sala:** ao digitar a sala, mostrar os últimos chamados dela. Ajuda a ver um problema que se repete.

Motivo: no corredor, com alguém esperando, cada campo a mais é um motivo para não registrar.

### v13 · 22/12/2026
O MVP saiu do papel. O que mudou da ideia para o app:
- **Aviso de dado sensível** ao escrever: o app mostra que o texto parece ter senha, CPF ou número de cartão, e a decisão é sua.
- **Backup sem o modo Trabalho**, para levar só o estudo a outro computador.
- **Nota recusada não some:** fica no aparelho com o motivo.
- **Duas versões lado a lado** quando o celular e o computador mudam o mesmo texto. Ninguém grava por cima sem você ver.

Ideias que a implementação trouxe, para depois do uso real:
- **Escrever um comentário no chamado sem o computador** (§7). Hoje só a nota rápida funciona sem conexão, e é no atendimento que a conexão falta.
- **Fechar o turno** (§7): um botão no diário que junta os chamados mexidos no dia e o que ficou pendente.

Motivo: as duas nascem do momento em que o celular está na mão e o computador está longe.

### v12 · 21/12/2026
A Sala de edição e a desplugada trazem duas ideias:
- **Chamado reaberto vira "tomada para refazer"** (§5). Um chamado que voltou depois de fechado aparece numa lista própria, com o que foi tentado, como na Sala de edição. Sem culpa: é só o que falta resolver.
- **Revisão sem consulta dos procedimentos** (§6). Uma vez por semana, um Parsons sem consulta com um procedimento do trabalho, só no aparelho e fora do XP.

Motivo: os mesmos motores, sem misturar trabalho e estudo.

### v11 · 21/12/2026
A etapa 2.4 trouxe o player e os 9 tipos de exercício. Três ideias entram aqui:
- **Do procedimento ao Parsons** (§6). Um procedimento da base de conhecimento (por exemplo, "liberar acesso a uma pasta") pode virar um exercício "ponha em ordem" com os passos dele. É o jeito mais rápido de fixar uma sequência que se repete. Como o card do trabalho, esse exercício fica só no aparelho e leva a etiqueta `trabalho`.
- **Comando sem rodar** (§5). Os modelos de chamado com lista de diagnóstico (ipconfig, ping, nslookup) podem ter um "digite o comando" para treinar antes do atendimento. O app confere o texto e nunca executa nada (ADR 0005), a mesma regra do player.
- **Confiança na hora do chamado** (§5). Ao fechar um chamado, um campo opcional "quão seguro você está da causa?" (1 a 5), como no player. Com o tempo, dá para ver se a sensação bate com a causa confirmada. Fica só no aparelho e não entra no XP.

Motivo: o player mostrou que treinar sequências e comandos com correção imediata funciona no celular. O modo Trabalho pode usar o mesmo motor para o que se repete no expediente, sem misturar trabalho e estudo.

### v10 · 16/12/2026
O app passou para as cores do logo (ADR 0019): papel e tinta na moldura, azul na ação principal e âmbar no foco do tema escuro. Para o modo Trabalho, isso muda duas coisas:
- **Prioridade sem brigar com a marca** (§3 e v8). A ficha de prioridade alta não usa o âmbar nem o azul, porque eles agora são da marca e da ação principal. Usa as cores das séries, sempre com o texto ao lado ("alta", "média", "baixa").
- **Acento do Trabalho** (§3). A troca de modo continua mudando o acento para a cor da série "Sistemas". O azul do botão principal fica igual nos dois modos, para o botão "Criar chamado" ser achado sem pensar.

Motivo: com a marca em toda a interface, o modo Trabalho precisa de sinais próprios que não se confundam com ela, e o que é ação continua com a mesma cara em todo o app.

### v9 · 16/12/2026
Chegou a proposta de marca nova ("Page-Step", ADR 0018). Ela é mais chamativa que a antiga: tem o âmbar da página que se solta. Também tem versões em uma cor e um favicon que segue o modo claro ou escuro. Duas ideias entram aqui:
- **Aba discreta** (§3). No Trabalho, a aba do navegador usa o título "Anotações" e o símbolo em uma cor. Quem olha a barra de abas por cima do seu ombro não vê um app de estudo colorido, e você continua achando a aba pelo desenho.
- **Ícone no celular** (§7). Se o app for instalado no celular, o ícone é o quadrado de papel com o símbolo, sem o nome. A versão em uma cor fica como opção para quem quer o celular mais sóbrio no expediente.

Motivo: a discrição do modo Trabalho não pode parar na tela do app. A aba e o ícone também aparecem para os colegas.

### v8 · 16/12/2026
O app ganhou um visual novo ("horário nobre", ADR 0017), e a v5 deste documento (chamados como tiras de cartolina) ficou para trás. O modo Trabalho passa a usar a mesma regra do resto do app: **moldura neutra e cor só no conteúdo**. Isso combina com o princípio de ser discreto no trabalho:
- **Sem tela "no ar" e sem barras de cor no topo.** O modo Trabalho abre direto na lista, com a moldura neutra, e nada chama a atenção de quem passa atrás de você.
- **Cor só onde ajuda a decidir.** Cada chamado é uma linha com uma ficha. A cor da ficha diz a prioridade (alta, média ou baixa, sempre com o texto ao lado), e não a categoria. Assim, o que é urgente salta à vista e o resto fica quieto. A categoria vai como texto.
- **Status pela forma, não só pela cor.** "Aguardando usuário" ou "aguardando terceiro" usam a borda tracejada de "ainda não aberto", como as linhas pendentes do app.
- **No celular,** o conteúdo da direita (status, prazo) desce para baixo do título, como nas linhas do app. O título do chamado fica sempre inteiro.

Motivo: o modo Trabalho tem que ser legível com uma olhada e discreto na frente dos colegas. Com a moldura neutra, a cor fica para a única coisa que importa num chamado aberto, a prioridade.

### v7 · 16/12/2026
A etapa 2.3 trouxe os Ensaios (flashcards com FSRS e exportação para o Anki). Duas ideias entram aqui:
- **Do procedimento para o card** (§6). Decorar o passo a passo de um procedimento que se repete é o tipo de coisa que a revisão espaçada resolve bem. Mas um card do trabalho não pode sair do aparelho sem você decidir: por isso fica fora do arquivo do Anki, a menos que você marque a opção.
- **Nada se perde ao fechar a página** (§7). Na conferência desta etapa, recarregar a página deixava uma sessão aberta. O conserto (enviar no `pagehide` com `keepalive`) é o mesmo de que a fila de notas rápidas do celular vai precisar: ao trocar de app ou bloquear a tela, a nota ainda não enviada sai na hora, e o que não sair continua na fila do aparelho.

Motivo: aproveitar os Ensaios para o que se repete no trabalho sem quebrar a regra de que dados do trabalho não saem dos seus aparelhos, e levar para o modo Trabalho uma lição prática desta etapa.

### v6 · 15/12/2026
A etapa 2.2 criou o banco do motor de estudo (sessões, respostas, XP e progresso por atividade), e três aprendizados dela entram aqui (§8):
- **Trabalho não vira XP.** O motor deriva ofensiva, nível e domínio do histórico de estudo. Misturar chamados nessa conta faria o app premiar volume de trabalho e mostrar números do trabalho no Início. Por isso o modo Trabalho não grava nada nas tabelas do motor.
- **Backup sem o modo Trabalho.** O backup leva tudo de todas as pessoas. Como as anotações do trabalho nunca devem sair dos seus aparelhos sem você querer, a exportação ganha a opção de deixá-las de fora.
- **Backups antigos continuam valendo.** A revisão de código desta tarefa achou que um backup da Fase 1 não importava mais. Agora o backup antigo passa pelas migrações antes de entrar. Quando as tabelas do modo Trabalho chegarem (migração nova), os backups de hoje vão continuar importando.

Motivo: manter o modo Trabalho discreto e separado do jogo do estudo, e garantir que os dados dele fiquem sob o seu controle.

### v5 · 15/12/2026
Três decisões de hoje mudam o modo Trabalho:
- **Visual (ADR 0015):** cada chamado vira uma tira do quadro de produção. A cor é a da categoria, o número fica na coluna da esquerda e o status na da direita. Só os chamados de prioridade alta ganham a cartolina colorida; os outros ficam em cartolina neutra com a aba colorida, como as prioridades do roteiro. Os cadernos de anotações são separados por barras de separação, e "aguardando usuário" ou "aguardando terceiro" usam a borda tracejada de "ainda não aberto".
- **Idioma (ADR 0014):** a interface do modo Trabalho segue o idioma da pessoa. As categorias, os status e os modelos (diário do turno, procedimento) entram no dicionário. O que a pessoa escreve nunca é traduzido. O texto gerado para colar no sistema da empresa sai no idioma escolhido para aquele chamado (novo campo "idioma do texto copiado"), porque o app pode estar em inglês e a empresa usar português, ou o contrário.
- **Progressão por conclusão (ADR 0013):** um chamado pode depender de outro ("só dá para fechar depois de A"), usando a mesma regra `requires` das atividades. Um chamado bloqueado mostra "aguardando A" em vez de um prazo.

Motivo: o modo Trabalho ganha o mesmo vocabulário visual e as mesmas regras do resto do app, sem um sistema à parte para aprender.

### v4 · 14/12/2026
Entrou a consulta sem conexão (seção 7): uma cópia somente leitura, no celular, dos chamados abertos e das anotações com estrela. Motivo: a v2 resolveu anotar sem conexão, mas no atendimento também é preciso consultar (um procedimento, o histórico de um chamado) quando o PC de casa não responde. A cópia é pequena e só de leitura, então não cria conflito de edição.

### v3 · 14/12/2026
O Larnape agora serve a qualquer pessoa, com várias pessoas no mesmo app. Entrou a seção 2b:
- o modo Trabalho pertence a cada pessoa;
- ele aparece conforme a situação de trabalho; quem não trabalha usa a mesma ferramenta como "Caderno de projetos";
- as categorias de chamado partem da área do trabalho;
- o "O que você faz no trabalho" do perfil sugere os primeiros cadernos;
- as particularidades (foco, leitor de tela) também valem aqui.

Motivo: um caderno de trabalho genérico serviria mal a quem é de dados ou de desenvolvimento, e misturar anotações de pessoas diferentes quebraria a privacidade.

### v2 · 14/12/2026
Você confirmou que vai usar o celular também no trabalho. Entrou a seção 7:
- tela inicial pensada para o polegar;
- nota rápida que funciona sem conexão, com fila e sem duplicar (por isso o id da nota passa a ser gerado no aparelho);
- ditado pelo teclado do celular, sem o app gravar áudio;
- opção de esconder prévias e indicador de conexão.

Também entrou a pergunta sobre Android ou iPhone. Motivo: no expediente, o PC de casa pode ficar inacessível, e anotar não pode depender disso.

### v1 · 14/12/2026
Primeira versão, a partir do pedido: alternância de modo, árvore de anotações, chamados criados a partir de qualquer item, princípios de privacidade e discrição, modelo de dados, MVP e perguntas em aberto.
