# Larnape: plano da Fase 0

> Fase 0 entregue em 11/12/2026. Ainda não há código. Este documento vira `docs/plano-fase-0.md` no primeiro commit da Fase 1.

## Contexto

Você quer um app local de estudos que execute o plano de carreira de dez/2026 a dez/2027 do relatório. Ele junta a experiência de streaming, a mecânica de hábito e o que a ciência da aprendizagem mostra que funciona. Toda funcionalidade precisa servir a R1 (fundamentos), R2 (evidência verificável) ou R3 (efetivação). A meta é deixar as Fases 1 a 3 utilizáveis antes de janeiro de 2027.

**Decisões vindas das suas respostas**

| Tema | Decisão |
|---|---|
| Nome | **Larnape** (de *Learn Up*). Tagline: **"Sua carreira é uma série. Aprenda para subir, um episódio por vez."** A palavra "Roteiro" continua no app como nome do calendário gerado ("Seu roteiro até dez/2027"). |
| Instalação | Autorizada: Node 26.15.0 LTS, Git 2.56.1 e GitHub CLI 2.107.0 via winget, como primeiro passo da Fase 1. |
| GitHub | **Só local por enquanto.** Repositório git local com commits em cada fase e nenhum push. O `gh` fica instalado para quando você decidir. |
| Estágio | Estagiário de **HelpDesk dentro de uma equipe de Infra**, cursando ADS no 4º semestre. Anotei "4/MA" como você escreveu e confirmo o sentido de "MA" no onboarding. Efeito no conteúdo: PowerShell, redes práticas (ipconfig, ping, nslookup, tracert, DNS e DHCP) e escrita de tickets entram já na Temporada 1. Os Casos usam o dia a dia do suporte. Pelo relatório, o caminho natural é infra/suporte → administração cloud → plataforma/DevOps ou segurança em nuvem, mas quem decide é a matriz (Fase 5). |
| Relatório anterior | Não está disponível. Cloud (fundamento 5), o catálogo de cursos de redes e o roteiro Azure recebem o marcador **"Aguardando relatório anterior"**. Os conceitos gerais de redes saem do capítulo de redes do LFS101, já verificado no relatório, e de artigos originais. |

---

## 1. Arquitetura

Monorepo com um único `package.json` (sem workspaces) para ser fácil de estudar. TypeScript estrito em tudo.

```
larnape/
├─ client/            React + Vite (UI)
│  └─ src/
│     ├─ app/         rotas, providers, layout, atalhos
│     ├─ features/    onboarding, home, trail, player, exercises, review (ensaios),
│     │               editing-room, stats, career, pilots, cases, english, lab, settings, styleguide
│     ├─ components/ui/   primitivas com visual próprio (sobre Radix)
│     ├─ lib/         api (TanStack Query), audio (Web Audio), covers (SVG), shortcuts
│     └─ styles/      tokens.css (temas escuro e claro)
├─ server/            Hono em @hono/node-server, escutando só em 127.0.0.1
│  ├─ routes/         /api/... (perfil, tentativas, cards, ofensiva, reel, backup...)
│  ├─ study-api/      /estudo/... endpoints didáticos com status 200/201/204/301/400/401/403/404/409/422/429/500
│  ├─ db/             schema Drizzle, migrações, conexão node:sqlite
│  └─ content/        carrega e valida content/ na inicialização
├─ shared/
│  ├─ schemas/        Zod: conteúdo, DTOs da API, backup
│  └─ domain/         regras puras e testáveis: ofensiva, XP, domínio, Diretor, plano, datas
├─ content/           conteúdo como código (YAML e MDX), validado por Zod
├─ data/              larnape.db e backups/ (fora do git)
├─ docs/              contexto/, adr/, PROGRESSO.md, PENDENCIAS-DE-VERIFICACAO.md, plano-fase-0.md
├─ tests/e2e/         Playwright (Fase 7)
├─ scripts/           validate-content.ts, copy-vendor.ts (Pyodide e sql.js para uso offline)
├─ .claude/skills/gerar-conteudo/SKILL.md
└─ iniciar-larnape.cmd
```

**Escolhas**, cada uma com um ADR curto em `docs/adr/`:

| Camada | Escolha | Por quê |
|---|---|---|
| Runtime | Node 26.15.0 LTS + npm | LTS atual, conferido em nodejs.org hoje. |
| Front | React + Vite, **React Router**, TanStack Query | O React Router é o roteador mais comum nas vagas, e a API é simples. |
| Estilo | Tailwind CSS v4 com tokens em CSS variables (`@theme`) | Os temas escuro e claro trocam só as variáveis. |
| Acessibilidade | Primitivas Radix (Dialog, Tabs, RadioGroup, Tooltip, Progress) + ESLint `jsx-a11y` | Foco, teclado e ARIA corretos de saída. |
| Animação e gráficos | Motion; Recharts (o mapa de calor é SVG próprio) | Recharts tem a API mais simples para estudar. |
| Artigos | MDX via `@mdx-js/rollup`, realce com Shiki no build | Sem custo de realce em tempo de execução. |
| Editor de código | CodeMirror 6 (SQL e Python) | Leve, acessível e funciona offline. |
| Back | **Hono** | API baseada em Request/Response padrão da web, código curto e legível; validação com `@hono/zod-validator`. |
| Banco | SQLite via **`node:sqlite`** (embutido no Node, sem compilação) + Drizzle ORM + migrações SQL geradas pelo drizzle-kit | Cumpre a restrição de não depender de node-gyp. Se o Drizzle estável não tiver driver para `node:sqlite`, uso o `sqlite-proxy` com um adaptador de cerca de 30 linhas. Confiro com `npm view` no início da Fase 1. |
| Datas | `date-fns` + `@date-fns/tz` (America/Sao_Paulo) | Funções puras com relógio injetado, testáveis. |
| SRS | `ts-fsrs` | Algoritmo pedido no briefing. |
| Sandboxes | sql.js, Pyodide num Web Worker com timeout, `@xterm/xterm` + simulador próprio em TS | Tudo local. O worker é encerrado em caso de laço infinito. |
| Qualidade | ESLint + Prettier, Vitest + Testing Library, Playwright (Fase 7, com sua autorização) | `npm run check` = typecheck + lint + testes + validação de conteúdo. |
| Fontes | `@fontsource` (arquivos locais) | Funciona offline. |

**Fluxo de dados.** O conteúdo vem de `content/`: o servidor valida e serve os arquivos YAML, e o cliente compila o MDX. O progresso fica no SQLite. As regras de jogo ficam em `shared/domain`, como funções puras que o servidor executa a cada gravação (por exemplo, `POST /api/attempts` grava a tentativa, recalcula XP e domínio e devolve a ofensiva atualizada). A ofensiva é **derivada** pelo replay do histórico de dias, nunca guardada como contador mutável. Assim, ela é sempre consistente e testável.

**Garantias de segurança:**
- O servidor só faz `listen` em `127.0.0.1`.
- `child_process` é proibido por regra de lint em `server/` e por um teste que varre o código.
- O terminal do app é um interpretador simulado sobre um sistema de arquivos virtual em memória.
- O CSP só permite iframe de `www.youtube-nocookie.com`.
- Nenhuma telemetria.

**Execução.**
- `npm run dev`: Vite (5717) com proxy `/api` para o Hono (3717), ambos com recarga.
- `npm run build`, depois `npm start`, que serve tudo em `http://127.0.0.1:3717`.
- `iniciar-larnape.cmd`: faz o build se ainda não houver, sobe o servidor e abre o navegador.
- As portas podem ser trocadas no `.env`.

---

## 2. Modelo de dados (SQLite)

O conteúdo fica nos arquivos e o banco guarda só o progresso. As chaves de dia (`local_day`, no formato `YYYY-MM-DD`) já levam em conta o fuso e a virada configurada (0 h ou 3 h).

| Grupo | Tabela | Campos principais |
|---|---|---|
| Perfil | `user_profile` (1 linha) | semestre, turma ("4/MA"), formatura prevista, início do estágio, área e tarefas, modelo (presencial, híbrido ou remoto), horas por semana, dias e horários, inglês por habilidade (1 a 5), objetivos, `onboarded_at` |
| | `settings` (1 linha) | tema, som, movimento, hora da virada (0 ou 3), dia da desplugada, dias de folga, períodos de modo prova (JSON), duração padrão do episódio, ritmo semanal (JSON), autoplay, `ai_enabled` |
| | `placement_result` | fundamento, acertos, nível sugerido, episódios puláveis, data |
| Aprendizagem | `episode_progress` | episode_id, status (bloqueado, disponível, em andamento, concluído, dominado, pulado no nivelamento), cena atual, datas, melhor nota |
| | `attempt` | exercise_id, episode_id, cena, fundamento, tipo, correto, nota 0 a 1, **confiança 1 a 5**, **uso de IA** (nenhum, conceito, dica, solução), dicas usadas, tempo em ms, resposta (JSON), desplugada, primeira tentativa, `local_day` |
| | `card` | origem (baralho ou erro), baralho, fundamento, frente, verso, exercise_id, campos FSRS (due, stability, difficulty, elapsed_days, scheduled_days, reps, lapses, state, last_review), suspenso |
| | `review_log` | card_id, rating, estado, campos FSRS do log, duração |
| | `mastery` | fundamento, nível base 0 a 5 (real), evidências, último treino (o decaimento é calculado na leitura) |
| | `journal_entry` | episode_id, texto do "explique em 2 frases", confiança, data |
| | `note` | episode_id, recurso, segundo do vídeo, texto |
| | `saved_item` | tipo (link, vídeo ou episódio), título, url, `link_verificado` |
| | `focus_session` | tipo (episódio, especial ou desplugada), início, fim, minutos |
| Hábito | `streak_day` | `local_day`, minutos, cenas, meta mínima cumprida, meta completa cumprida, marcação (folga, prova) |
| | `xp_event` | tipo, valor, ref_id, `local_day` |
| | `achievement` | código, `unlocked_at` |
| Carreira | `milestone` | título, data, tipo, fonte, `status_relatorio`, `link_verificado`, editável, concluído em, notas |
| | `brag_entry` | semana ISO, entrega, problema, impacto, evidência ou link, tags |
| | `project` | nome, camada do piloto, repo, deploy, checklist do README (JSON), status |
| | `credential` | nome, emissor, custo (texto e fonte), prazo, status, `status_relatorio` |
| | `job_post` | título, empresa, nível, cidade, skills (JSON), pede inglês, url, data |
| | `pilot_rating` | trilha, interesse, energia, facilidade, conexão com o estágio, notas, decisão (renovar ou cancelar) |
| | `decision_weights` | critério, ordem, peso |
| | `case_run` | case_id, caminho de escolhas, data |
| Inglês | `writing_entry` | prompt, texto, autoavaliação por rubrica (JSON) |
| | `studio_take` | prompt, duração, rubrica, transcrição opcional, `audio_path` opcional (em `data/audio/`) |
| Trabalho (Fase 2B) | `work_note`, `ticket`, `ticket_event`, `work_link` | anotações em árvore, chamados, histórico e ligações; rascunho em `docs/ideias/modo-trabalho.md` §8 |
| IA (Fase 6) | `ai_usage` | provedor, modelo, tokens, custo estimado, finalidade, data |

**Backup.** JSON com `schema_version` e todas as tabelas. A importação valida com Zod e roda numa transação, e um teste de ida e volta garante que exportar → apagar → importar → exportar produz o mesmo resultado.

**Esquema mínimo do conteúdo** (Zod):
- **Exercício:** `id`, `tipo`, `fundamento`, `dificuldade` 1 a 5, `enunciado`, `resposta(s)`, `explicacao`, `feedback` por distrator, `tags` e campos específicos do tipo.
- **Episódio:** `objetivos` que começam com um verbo observável de uma lista fechada (identificar, explicar, executar, escrever, comparar, depurar...), `duracao_min`, `prerequisitos`, `recursos` e `cenas`.
- **Recurso:** `{titulo, url, tipo, status_relatorio: verificado | nao_verificado | incerto, link_verificado: bool, verificado_em}`.

---

## 3. Mapa de telas

| Rota | Tela | Fase |
|---|---|---|
| `/onboarding` | Assistente: perfil → estágio → horas e dias → inglês → objetivos → nivelamento → "Seu roteiro" gerado | 1 (nivelamento: 2) |
| `/` | **Início** em catálogo: destaque "Episódio de hoje" (Ação!, por que hoje, ofensiva, meta da semana, próximo marco) e as fileiras | 3 |
| `/trilha` | A temporada como caminho de nós (bloqueado, disponível, concluído, dominado), com alternância Catálogo/Trilha | 3 |
| `/temporada/:id` | Arcos, objetivos, entregáveis e season finale | 3 |
| `/episodio/:id` | **Player**: 5 cenas, cronômetro, painel de notas, contagem de 10 s para o próximo e resumo ao sair | 2 |
| `/especial/:id` | Maratona: checklist, foco e a regra "um tutorial, uma variação própria" | 2 |
| `/desplugada` | Sessão sem IA, sem dicas e sem consulta | 2 |
| `/ensaios` e `/ensaios/baralhos` | Revisão FSRS, baralhos e CSV para o Anki | 2 |
| `/sala-de-edicao` | Erros para refazer | 2 |
| `/bastidores` | Painel com calor, horas, precisão, retenção, desplugadas e calibração | 4 |
| `/laboratorio/sql`, `/python`, `/terminal` | Sandboxes livres | 4 |
| `/jogos/detetive-sql` | Detetive SQL | 4 |
| `/carreira` → reel, marcos, conversas, portfolio, credenciais, radar | Carreira | 5 |
| `/pilotos` e `/pilotos/matriz` | Trailers, avaliação e matriz de decisão | 5 |
| `/casos` e `/casos/:id` | Cenários de escolha | 5 |
| `/ingles` | Escrita diária e Estúdio de fala | 5 |
| `/minha-lista` | Links e vídeos salvos | 3 |
| `/trabalho`, `/trabalho/anotacoes(/:id)`, `/trabalho/chamados(/:id)` | **Modo Trabalho**: anotações em árvore, nota rápida e chamados | 2B |
| `/configuracoes` | Perfil, ritmo, folga, modo prova, virada às 3 h, tema, som, backup (e, na 2B, aparelhos pareados) | 1 |
| `/styleguide` | Página interna do design system | 1 |
| Sobreposições | `?` atalhos · resumo da sessão · contagem de autoplay | 1 e 2 |

Navegação lateral: Início · Trilha · Ensaios · Sala de edição · Laboratório · Carreira · Pilotos · Bastidores · Configurações. Todas as telas têm um link "pular para o conteúdo".

---

## 4. Design tokens

Conceito: **"o roteiro encontra o código"**. Fundo de sala de cinema e um acento âmbar de refletor. Os títulos em monoespaçada usam caixa alta no estilo dos cabeçalhos de cena de roteiro (`EP. 03 · SQL — TERÇA, NOITE`).

### 4.1 Cores (as razões de contraste foram calculadas pela fórmula WCAG 2.2)

**Tema escuro (padrão)**

| Token | Hex | Contraste | Uso |
|---|---|---|---|
| `bg` | #0F1115 | (base) | fundo |
| `surface` | #171A21 | (base) | cards |
| `raised` | #20242D | (base) | menus, diálogos |
| `text` | #EEEBE3 | 15,86 · 14,62 · 13,04 | texto principal |
| `text-muted` | #AEB2BD | 8,91 · 8,21 · 7,33 | texto secundário |
| `text-subtle` | #9196A3 | 6,38 · 5,88 · 5,25 | legendas |
| `accent` (refletor) | #F5B841 | 10,63 · 9,80 · 8,74 | ação principal, destaque |
| `on-accent` | #1A1204 | 10,44 sobre o accent | texto em botão âmbar |
| `focus` | #FFD37A | 13,36 · 12,31 · 10,99 (mín. 3) | anel de foco de 2 px com afastamento |
| `border-strong` | #6B7282 | 3,92 · 3,61 (mín. 3) | bordas de campos e controles |
| `border-subtle` | #2B303B | decorativa | divisórias |
| `success` | #5CCB8F | 9,35 · 8,62 · 7,69 | acerto |
| `danger` | #FF8F85 | 8,57 · 7,89 · 7,04 | erro, num coral suave e sem tom de alarme |
| `info` | #7DB7FF | 9,08 · 8,36 · 7,46 | dicas |

Valores na ordem bg · surface · raised. O mínimo é 4,5 para texto e 3 para foco e bordas.

**Tema claro ("papel de roteiro")**

| Token | Hex | Contraste (bg · surface · sunken) |
|---|---|---|
| `bg` | #F6F4EE | (base) |
| `surface` / `raised` | #FFFFFF | (base) |
| `sunken` | #EDEAE2 | (base) |
| `text` | #1A1B20 | 15,63 · 17,19 · 14,30 |
| `text-muted` | #4F5461 | 6,88 · 7,57 · 6,30 |
| `text-subtle` | #626775 | 5,14 · 5,65 · 4,70 |
| `accent` (preenchimento) | #F5B841 + texto #1A1204 | 10,44; o botão ganha borda #875700 (6,19) porque o âmbar sobre branco tem só 1,78 |
| `accent-text` / `focus` | #875700 | 5,63 · 6,19 · 5,15 |
| `border-strong` | #7C818C | 3,55 · 3,91 |
| `success` / `danger` / `info` | #1D7548 / #B23A34 / #1F5FBF | ≥ 4,73 em todos os fundos |

**Cores de série** (cor de cada trilha e fundamento; padrão geométrico próprio por fundamento nas capas)

| Série | Fundamentos e trilhas | Escuro (mín. sobre bg/surface/raised) | Claro (mín. sobre bg/surface/sunken) |
|---|---|---|---|
| Dados | SQL · trilha Dados | #3DCCC4 (7,87) | #0B7570 (4,61) |
| Código | Python, testes e algoritmos · Back-end | #6AAEFF (6,74) | #1F5FBF (5,07) |
| Ferramentas | Git, Docker e CI/CD · QA | #F39A62 (7,11) | #A94914 (4,79) |
| Sistemas | Linux/terminal, redes · Infra/redes/suporte | #84CF72 (8,25) | #2D7526 (4,74) |
| Nuvem | Cloud, HTTP/APIs · Cloud/DevOps | #9AA6FF (6,86) | #4A55C9 (5,09) |
| Segurança | Segurança básica · Cibersegurança | #F27FA0 (6,15) | #B3285A (5,19) |
| Idiomas | Inglês, comunicação · IA aplicada | #C49BF7 (6,94) | #7442C2 (5,29) |
| Carreira | Reel, Casos, marcos · ERP/SAP | #F5B841 (8,74) | #875700 (5,15) |

A cor nunca é o único sinal: cada série tem também um ícone e um rótulo. O texto sobre as capas usa uma faixa escura (scrim) que garante pelo menos 4,5:1.

### 4.2 Tipografia (OFL, empacotada localmente)

- **Títulos, código e números:** JetBrains Mono (500, 700). **Corpo:** Atkinson Hyperlegible Next (400, 700), pensada para legibilidade. Confiro a disponibilidade no `@fontsource` na Fase 1. A alternativa é Inter.
- **Escala** (1,25, base 16 px): 12 · 14 · 16 · 20 · 25 · 31 · 39 · 49.
- **Altura de linha:** 1,6 no corpo e 1,2 nos títulos. Medida máxima de 72 caracteres nos artigos.

### 4.3 Espaço, raios, sombras e movimento

- **Espaço** (base 4): 0, 2, 4, 8, 12, 16, 24, 32, 48, 64, 96.
- **Raios:** `sm` 6 · `md` 10 (cards) · `lg` 16 (destaque) · `pill` 999.
- **Sombras:**
  - escuro: `0 8px 24px rgb(0 0 0 / .45)`, mais a "luz de refletor" (radial âmbar a 12% de opacidade) só no destaque;
  - claro: `0 1px 2px rgb(26 27 32 / .08), 0 8px 24px rgb(26 27 32 / .08)`.
- **Movimento:**
  - durações de 120 ms (hover), 200 ms (padrão), 320 ms (entrada) e 560 ms (celebração);
  - easing padrão `cubic-bezier(.2,.8,.2,1)`; com efeito de mola só em celebrações;
  - com `prefers-reduced-motion`, só fades de no máximo 120 ms, sem deslocamento nem confete.
- **Sons:** tons sintetizados via Web Audio (sem amostras de terceiros) para acerto, erro, fim de cena, ofensiva mantida e season finale. Há um botão de mudo global.
- **Mascote:** uma claquete original em SVG, testada no styleguide. Se não ficar boa, sai.

---

## 5. Glossário final

| Termo comum | No Larnape |
|---|---|
| Configuração e diagnóstico (dez/2026) | **Temporada 0 · Pré-produção** |
| Trimestre | **Temporada** (1 a 4) |
| Semana | **Arco** (cerca de 12 por temporada) |
| Sessão diária (~40 min) | **Episódio** |
| Bloco do episódio | **Cena**: Anteriormente em… · Ensaio · Conteúdo · Prática · Corte final |
| Projeto de fim de semana | **Episódio especial · maratona** |
| Entrega do trimestre | **Season finale · entrega real** |
| Test-drive de trilha | **Piloto** (renovar ou cancelar) |
| Calendário gerado | **Seu roteiro · plano até dez/2027** |
| Repetição espaçada | **Ensaios · revisão espaçada** |
| Revisão de erros | **Sala de edição · revisão de erros** |
| Estatísticas | **Bastidores · painel** |
| Brag document e portfólio | **Reel · brag document** |
| Cenários de decisão | **Casos · situações do estágio** |
| Sessão sem IA | **Sessão desplugada · sem IA nem consulta** |
| Níveis (nomes de função, neutros) | Figuração · Claquete · Continuidade · Som direto · Câmera · Montagem · Roteiro · Fotografia · Produção · Direção |

Na interface, o termo criativo aparece sempre acompanhado do termo comum.

---

## 6. Regras de jogo e o Diretor (em `shared/domain`, 100% testadas)

**Dia local.** `localDay(instante, 'America/Sao_Paulo', viradaHora)` usa o fuso IANA. Com a virada às 3 h, as 2h59 ainda contam como o dia anterior. O relógio sempre é injetado, nunca vem de `Date.now()`.

**Ofensiva diária.**
- O dia conta com a meta mínima: 1 cena ou cerca de 10 min.
- Dias de folga planejada são neutros: não quebram nem somam.
- No modo prova, a meta cai para 5 min e a semanal para 50%, sem quebrar a ofensiva.
- **Protetor:** ganha-se 1 a cada 7 dias seguidos estudados, com no máximo 2 acumulados. Ele é consumido automaticamente quando um dia útil fica sem estudo.

**Ofensiva semanal (a métrica principal).** A semana vai de segunda a domingo. Ela conta quando os minutos estudados atingem as horas planejadas, proporcionais nas semanas com modo prova ou folga.

**XP inicial** (calibrável com o uso):

| Evento | XP |
|---|---|
| Cena concluída | 10 |
| Acerto de primeira, por item | +2 |
| Episódio completo | +20 |
| Meta completa do dia | +15 |
| Sessão desplugada | +30 |
| Entrada no Reel | +25 |
| Episódio especial | +50 |
| Season finale | +100 |

Os níveis usam limites de 0 a 24.000 XP, pensados para chegar a "Direção" perto de dez/2027 no ritmo de 6 a 8 h por semana.

**Domínio 0 a 5 por fundamento.** Usa média móvel do acerto, ponderada pela dificuldade e pela primeira tentativa. Depois de 14 dias sem prática, decai 0,1 por semana e nunca cai mais de 2 níveis abaixo do pico.

**Liga contra você mesmo.** Compara a semana atual com a média das últimas 4. Não há ranking.

**Diretor** (determinístico para o mesmo estado):
1. Se hoje é o dia da desplugada, o episódio é a desplugada. Se for fim de semana e o especial da semana ainda não foi feito, o especial vira o destaque, mas você pode escolher o episódio comum.
2. Os candidatos são o próximo episódio do arco mais os episódios de reforço dos fundamentos mais fracos.
3. Cada candidato recebe uma pontuação: ritmo do dia (seg Python/CS50, ter SQL, qua CS50/Python, **qui Git + Linux/PowerShell + redes**, sex revisão intercalada) + fraqueza (5 − domínio) + atraso no arco + cards vencidos do fundamento + marco a até 14 dias.
4. Penalidades: o mesmo fundamento de ontem fica fora, exceto em projeto. O desempate é pelo id, para garantir o determinismo.
5. Dimensionamento das cenas por duração:

| Duração | Anteriormente | Ensaio | Conteúdo | Prática | Corte |
|---|---|---|---|---|---|
| 15 min | 1 | 3 | 5 | 5 | 1 |
| 25 min | 2 | 4 | 8 | 9 | 2 |
| 40 min | 3 | 6 | 13 | 15 | 3 |
| 60 min | 3 | 8 | 20 | 25 | 4 |

   No modo prova, a duração cai pela metade.
6. O inglês aparece em pelo menos 3 episódios por semana (o Diretor conta a semana).
7. A saída traz o episódio, as cenas e os **motivos legíveis com códigos testáveis**. Exemplo: "Terça é dia de SQL no seu ritmo · SQL está no nível 1 de 5, o mais baixo · 12 cards vencidos · Ontem foi Python, então hoje intercalamos".

---

## 7. Conteúdo do MVP

**Regras:**
- Curadoria e prática, não cópia. Artigos próprios de 3 a 7 min.
- Cada recurso traz o status do relatório e o status do link. Links que não consegui abrir ficam com `link_verificado: false` e o app mostra "link não verificado".
- Nenhum ID de vídeo entra sem verificação. Na dúvida, o app manda para a página oficial do curso.
- Dados de mercado aparecem com a fonte e o aviso "dados de dez/2026". Os números atribuídos ao Indeed aparecem com a ressalva de que podem ser dos EUA.
- Cada lote passa por **revisão independente** feita por um subagente antes do commit.

**Temporada 0 · Pré-produção (dez/2026), 7 episódios:**
1. Tour do app.
2. Nivelamento.
3. Laboratório: Git, VS Code, Python e WSL2. Você executa e o app registra a checklist.
4. GitHub Student Developer Pack.
5. GitHub organizado e README de perfil.
6. Início do Reel, com as primeiras entradas a partir do HelpDesk.
7. Preparação da conversa de janeiro com o gestor sobre os critérios de efetivação.

**Temporada 1 · Fundamentos, arcos 1 a 4 completos** (5 episódios + 1 especial por arco):

| Arco | Seg/Qua (CS50x / Python) | Ter (SQL) | Qui (Git + terminal + redes) | Especial |
|---|---|---|---|---|
| 1 | Lógica e pensamento computacional (CS50 sem. 0) | SELECT e WHERE | init/add/commit · navegar em Bash e PowerShell | README de perfil |
| 2 | Tipos, condicionais e laços (sem. 1), em C e o equivalente em Python | ORDER BY, LIMIT, agregações | log, diff, restore · arquivos e permissões | Repositório de exercícios |
| 3 | Arrays e strings (sem. 2) | GROUP BY e HAVING | branch e merge · **redes para o suporte**: IP, máscara, gateway, DNS, `ipconfig`, `ping`, `nslookup` | Checklist de diagnóstico de rede em PowerShell (você roda na sua máquina, não no app) |
| 4 | Algoritmos e busca/ordenação (sem. 3) | JOINs | GitHub remoto, push/pull e PR · processos, pipes e grep | Detetive SQL, capítulo 1 |

- Os **arcos 5 a 12** saem como roteiro: títulos, objetivos, recursos e tipos de exercício (CS50 sem. 4 e 5, Python a fundo, modelagem SQL, LFS101, HTTP, inglês) e a season finale "GitHub organizado e primeiros exercícios publicados".
- As **Temporadas 2 a 4** ficam em esqueleto, seguindo a tabela trimestral do relatório.
- **Mínimos:**
  - ≥ 150 exercícios, nos 9 tipos;
  - um banco de nivelamento com 6 a 8 questões por fundamento;
  - 200 flashcards: 60 de comandos (Bash, PowerShell, Git), 40 de SQL, 30 de HTTP, 30 de redes e 40 de inglês técnico;
  - 8 trailers de trilha;
  - 6 Casos: incidente em produção, pedir os critérios de efetivação, comunicar um atraso, feedback difícil, ticket mal descrito, escalonar um chamado;
  - 1 season finale.
- O tema exato de cada semana do CS50x vai para a lista de pendências até eu conferir na página oficial. O relatório só confirma a semana 7 (SQL) e as semanas 8 e 9.
- **"Em alta no mercado":** contagens do estudo Inteli (19.655 anúncios) citadas no relatório. Exemplos: Python 4.800, SQL 4.300, AWS 5.380, Azure 4.370, Linux 3.980, CI/CD 4.000, Git 2.482.
- **Marcos semeados** (editáveis, cada um com fonte):

| Marco | Data | Fonte |
|---|---|---|
| Conversa com o gestor | jan/2027 | recomendação do relatório |
| Relatórios semestrais | calculados a partir do início do estágio | Lei 11.788/2008, citada no relatório |
| Prazo do CS50x | 30/06/2027 | CS50x FAQ |
| Decisão de trilha | jun/2027 | relatório |
| Conversa formal de efetivação | 3º trimestre | relatório |
| Plano B pronto | formatura menos ~4 meses | estimativa do relatório, marcada como estimativa |
| Formatura | informada no onboarding | |
| Limite de 2 anos de estágio | início + 2 anos | lei |
| Recesso | após 1 ano de estágio | lei |
| Security+ SY0-701 em português | até 13/08/2027 | credencial |

---

## 8. Backlog por fase com critérios de aceite

**Fase 1 · Fundação.** É a primeira coisa depois da sua aprovação.
1. Instalar Node, Git e gh via winget (autorizado) e conferir as versões.
2. Pedir **nome e e-mail para os commits**. Sugiro o e-mail *noreply* do GitHub, por privacidade. A configuração fica só no repositório, sem mexer na global.
3. Fazer `git init` e criar `.gitignore` (`data/`, `node_modules/`, `dist/`, `.env`) e `.env.example`. Copiar o briefing e o relatório para `docs/contexto/`.
4. Criar `CLAUDE.md`, `docs/PROGRESSO.md`, `docs/PENDENCIAS-DE-VERIFICACAO.md` e os ADRs 0001 a 0006.
5. Montar a estrutura base: Vite + React + Hono + shared, Tailwind com os tokens, ESLint/Prettier/jsx-a11y, Vitest, scripts `dev`, `build`, `start` e `check`.
6. Configurar o banco com `node:sqlite` + Drizzle, migrações e as tabelas de perfil, settings, marco e `streak_day`.
7. Construir o design system:
   - as primitivas;
   - a página `/styleguide` com a tabela de contraste e os dois temas;
   - o layout com navegação e "pular para o conteúdo";
   - a sobreposição de atalhos `?`;
   - o botão de mudo.
8. Fazer o onboarding (sem o nivelamento) e a **geração do plano** em `shared/domain/plan.ts`, com datas reais, o deslocamento para meados de 2028 limitado aos 2 anos de estágio, e os marcos.
9. Criar o backup e a importação em JSON, Configurações e o `iniciar-larnape.cmd`.
- **Aceite:**
  - `npm install` e `npm run dev` funcionam sem ferramentas de compilação nativa;
  - o `.cmd` abre o app;
  - o onboarding leva menos de 10 min e gera o calendário com marcos;
  - o backup faz a ida e volta sem perda;
  - o plano tem testes para formatura em dez/2027 e em meados de 2028, e para o caso em que o limite de 2 anos vem antes;
  - o `check` passa sem erros, a interface foi conferida no navegador e há um commit.

**Fase 2 · Motor de aprendizagem**
- Player com 5 cenas, duração de 15, 25, 40 ou 60 min, contagem de 10 s cancelável e resumo ao sair.
- Os 9 tipos de exercício, com explicação e feedback por distrator.
- Atalhos: 1 a 4, Enter, Espaço e `?`.
- Registro de confiança, uso de IA e tempo.
- FSRS, com CSV compatível com o Anki (o cabeçalho do Anki fica para verificação).
- XP, níveis, conquistas, ofensiva diária e semanal, protetor, folga, modo prova e virada às 3 h.
- Domínio com decaimento, o **Diretor** com "Por que este episódio hoje?" e a Sala de edição (o erro vira card).
- Motor de nivelamento com ajuste de dificuldade e sessão desplugada.
- Sons e `prefers-reduced-motion`.
- O conteúdo desta fase é de teste.
- **Aceite:**
  - um episódio completo de 40 min dá XP e atualiza a ofensiva, e os erros aparecem na Sala de edição e nos Ensaios;
  - há testes para virada de dia no fuso, protetor, folga, modo prova e ofensiva semanal;
  - o Diretor produz saídas diferentes para históricos diferentes e tem testes de determinismo.

**Fase 3 · Catálogo e conteúdo**
- Início em catálogo com todas as fileiras, Trilha em caminho e capas SVG geradas.
- T0 completa, T1 com os arcos 1 a 4 completos e os 5 a 12 roteirizados, e o esqueleto de T2 a T4.
- Exercícios, cards, nivelamento e "Em alta no mercado".
- Skill `.claude/skills/gerar-conteudo/SKILL.md`.
- Verificação dos links e revisão independente de cada lote.
- **Aceite:**
  - os mínimos de volume foram atingidos e todo o conteúdo passa no Zod;
  - nenhum link ou ID foi inventado e as pendências estão registradas;
  - você consegue usar o app a partir de janeiro.

**Fase 4 · Sandboxes e Bastidores**
- SQL com sql.js, bancos de exemplo e validação por comparação do resultado.
- Python com Pyodide local num Worker, com testes automáticos e timeout.
- Terminal com xterm.js e simulador de Bash, Git e PowerShell sobre um sistema de arquivos virtual. Inclui `ipconfig`, `ping` e `Test-Connection` simulados para o suporte.
- Jogo Detetive SQL.
- Painel Bastidores com mapa de calor, horas por meta, precisão por tipo, retenção, desplugadas, **termômetro de calibração**, progresso da temporada e contagem dos marcos.
- **Aceite:**
  - as sandboxes validam offline;
  - um teste prova que o terminal não executa nada real.

**Fase 5 · Carreira**
- Reel com lembrete semanal dentro do app e exportação em Markdown.
- Linha do tempo de marcos com contagem regressiva, fonte e status.
- Roteiros de conversa (1:1, atualização de status, pedido de feedback, efetivação).
- Portfólio com a checklist de README do relatório.
- Credenciais.
- Radar de vagas manual com frequência de skills.
- 8 trailers e 6 camadas de piloto, avaliação ao fim de cada piloto e **matriz de decisão** (5 critérios na ordem do relatório, pesos editáveis, ranking com justificativa em texto e lembrete para junho de 2027).
- 6 Casos.
- Inglês: escrita diária com rubrica e Estúdio de fala via MediaRecorder. A transcrição pela Web Speech API é opcional e vem com o aviso de que o áudio pode ir para o serviço do navegador.
- **Aceite:**
  - o Reel exporta em Markdown;
  - a matriz gera um ranking explicado;
  - a checklist de MVP do §13 do briefing está toda marcada.

**Fase 2B · Modo Trabalho e celular** (incluída em 14/12/2026; detalhes no §12): acesso pelo celular, revisão de todas as telas em 375 px e o MVP do modo Trabalho.

**Fase 6 · Desejáveis** (você escolhe quais e em que ordem): Mentor IA (pergunto o provedor antes), vídeo interativo, mais jogos, simulados, lembretes, "Por dentro do Larnape" e um app independente no celular com sincronização (opção C do §12.1). O PWA e o acesso pelo celular foram para a Fase 2B.

**Fase 7 · Polimento**
- Verificação com axe e auditoria de teclado.
- Desempenho.
- Playwright: peço autorização antes de baixar os navegadores.
- README em inglês e em português com GIF.
- Guia de conteúdo.

Ao fim de cada fase: `npm run check`, conferência da interface no painel de navegador do app **na largura do computador e em 375 px (celular)**, atualização do PROGRESSO, uma nova versão de `docs/ideias/modo-trabalho.md`, um commit em Conventional Commits (em inglês) e **parada para você validar**.

---

## 9. Riscos

| Risco | Mitigação |
|---|---|
| Volume de conteúdo (≥ 150 exercícios e 200 cards) com qualidade | Lotes pequenos, schema Zod, revisão independente por subagente e foco em T0 e nos arcos 1 a 2 primeiro, para você começar em janeiro |
| Links e IDs de vídeo não verificáveis (o relatório não traz URLs) | Abro cada link; o que falhar fica marcado como `link_verificado: false` e vai para as pendências. Sem ID verificado, o app não incorpora vídeo e manda para a página oficial |
| Drizzle sem driver para `node:sqlite` | Adaptador `sqlite-proxy`. Plano C: `@libsql/client`, que tem binário pré-compilado para Windows. Registro num ADR |
| Node 26 muito recente para alguma dependência | Conferir com `npm view <pkg> engines` na Fase 1. Plano B: Node 24 LTS (Krypton, 24.24.0) |
| Erros de fuso e virada do dia | Domínio puro com relógio injetado e testes nas bordas: 23h59, 00h00, 02h59, 03h00 e trocas de semana |
| Tamanho do Pyodide e cache offline | Copiar só o núcleo e a biblioteca padrão para `client/public/vendor`, medindo o tamanho na Fase 4 |
| Falta do relatório anterior (Cloud, catálogo de redes, Azure) | Marcadores "Aguardando relatório anterior". Ao receber o arquivo, rodo a skill de conteúdo |
| Datas e ofertas que mudam (Student Pack, credenciais, CS50) | Cada dado tem fonte, data de referência e status, e fica editável no app |
| Escopo grande para quem estuda 6 a 8 h por semana | O Diretor limita o dia ao tempo disponível. Ideias fora de R1, R2 e R3 vão para o fim do backlog |
| Sentido de "4/MA" e data de formatura | Confirmo no onboarding. O plano se ajusta sozinho |

---

## 10. ADRs iniciais (`docs/adr/`)

1. Hono como servidor local.
2. SQLite com `node:sqlite` e Drizzle, sem compilação nativa.
3. Regras de jogo puras em `shared/domain` e ofensiva derivada por replay.
4. Conteúdo como código: YAML + MDX + Zod, com build que quebra em erro de schema.
5. Terminal simulado, sem processo real (regra de lint + teste).
6. Tipografia e licenças das fontes (OFL, empacotadas).
7. React Router e TanStack Query.
8. ESLint + Prettier em vez de Biome, para ter o plugin `jsx-a11y`.

## 11. Verificação

- `npm run check` em cada fase (typecheck, lint, Vitest e validação de conteúdo).
- Os testes de domínio cobrem `plan.ts`, ofensiva, protetor, folga, modo prova, virada às 3 h, ofensiva semanal, XP, decaimento de domínio, Diretor (determinismo e variação por histórico) e o backup de ida e volta.
- Abro o app em `http://127.0.0.1:5717` (dev) e em `:3717` (start) no painel de navegador do app e percorro o fluxo da fase só com o teclado.
- Na Fase 7: axe sem violações críticas e Playwright de ponta a ponta (com sua autorização para os navegadores).
- `iniciar-larnape.cmd` testado com dois cliques no Windows.
- A partir da Fase 2: o fluxo da fase também é conferido em 375 px de largura (celular) e com toque. Depois da Fase 2B, também num celular de verdade.

---

## 12. Adendo de 14/12/2026: celular e modo Trabalho

Pedido seu depois da Fase 1: o app tem que rodar **no celular** e ter um **modo Trabalho** para anotações e chamados. O modo Trabalho é uma ideia que evolui a cada tarefa, num documento próprio: [`docs/ideias/modo-trabalho.md`](ideias/modo-trabalho.md).

### 12.1 Celular (vale para todas as fases)

**Requisitos de interface a partir da Fase 2**
- Toda tela funciona em 375 px de largura sem rolagem horizontal, com toque e com o teclado virtual aberto (o campo em foco não fica escondido).
- Alvos de toque com pelo menos 44 × 44 px (WCAG 2.2, critério 2.5.5, nível AAA). Nada depende de passar o mouse por cima.
- Os atalhos de teclado continuam, mas toda ação também tem um botão.
- O player, os Ensaios e as notas rápidas são pensados para uso com uma mão.
- As telas da Fase 1 são revistas em 375 px no começo da Fase 2.

**Como o celular chega ao app.** O app continua rodando no seu PC, e o celular acessa. A escolha é feita na Fase 2B, e qualquer instalação ou porta aberta passa pelo protocolo §11 (mostro o quê, o comando, o tamanho e como desfazer, e espero o seu "sim").

| Opção | Como funciona | A favor | Contra |
|---|---|---|---|
| **A. Rede privada entre os seus aparelhos** (Tailscale) | Instalado no PC e no celular. O servidor continua só em 127.0.0.1, e o Tailscale repassa o acesso apenas para os seus aparelhos, com HTTPS | Funciona fora de casa; o HTTPS permite instalar o Larnape como app no celular (PWA); não abre porta na rede | Instalar um programa e criar uma conta; o plano gratuito e os recursos precisam ser conferidos; o PC precisa estar ligado; a rede da empresa pode bloquear |
| **B. Mesmo Wi-Fi** | O servidor passa a escutar também no IP da rede de casa, só enquanto você deixar ligado, com código de pareamento | Não instala nada | Só funciona em casa; sem HTTPS, não dá para instalar como app; abre uma porta (regra no firewall do Windows) |
| **C. App independente no celular** | PWA com banco próprio no celular e sincronização com o PC | Funciona sem internet e com o PC desligado | Bem mais trabalho; conflitos de edição; também precisa de HTTPS para instalar |

**Decisão (14/12/2026):** você vai usar o celular **em casa e no trabalho**. A opção B só funciona em casa, então a escolha é a **A**. A instalação ainda depende da conferência do Tailscale (pendências) e do seu "sim" pelo protocolo §11 na Fase 2B. A C fica para a Fase 6, se o uso mostrar que faz falta.

**O que isso implica**
- **Use os dados móveis (4G/5G) do celular para o Larnape no trabalho, não o Wi-Fi da empresa.** Assim o acesso não passa pela rede da empresa, que pode bloquear ou monitorar esse tipo de conexão.
- **O PC de casa precisa ficar ligado e sem entrar em suspensão** durante o expediente. Mudar a energia do Windows é configuração do sistema: na Fase 2B mostro a mudança exata e como desfazer, e só faço com o seu "sim". Se o PC estiver desligado ou inacessível, vale o item abaixo.
- **Nota rápida sem conexão:** no celular, a nota rápida funciona mesmo sem acesso ao PC. Ela fica guardada no próprio celular e é enviada sozinha quando a conexão voltar. Isso entra no MVP da Fase 2B (detalhes no documento do modo Trabalho).
- O celular passa a guardar uma cópia temporária só das notas ainda não enviadas. O app mostra quantas estão pendentes e apaga a cópia depois do envio. Em qualquer opção: código de pareamento para cada aparelho, lista de aparelhos com botão de revogar, e um ADR registrando a decisão. A regra "o servidor só escuta em 127.0.0.1" continua valendo na opção A; na B, vira uma exceção explícita, ligada por você e documentada.

### 12.2 Modo Trabalho

Um seletor **Estudo | Trabalho** no topo. O modo Trabalho tem visual sóbrio e discreto (sem mascote, sons ou XP), anotações em árvore com subdivisões, nota rápida com caixa de entrada, e **chamados criados a partir do que você escolher**: uma anotação, um trecho dela, um item de checklist, outro chamado, um marco ou um episódio. Nada do modo Trabalho sai dos seus aparelhos, e o app não se conecta ao sistema de chamados da empresa: ele gera o texto para você colar. Detalhes, modelo de dados e perguntas em aberto no documento vivo.

Novas rotas: `/trabalho` (início do modo), `/trabalho/anotacoes` e `/trabalho/anotacoes/:id`, `/trabalho/chamados` e `/trabalho/chamados/:id`.

### 12.3 Fase 2B · Modo Trabalho e celular

**Ordem proposta:** logo depois da Fase 2, porque você vai usar no trabalho a partir de janeiro. Se o conteúdo da Fase 3 for mais urgente, a 2B passa para depois da 3: você decide na validação da Fase 2.

- Revisão de todas as telas existentes em 375 px.
- Acesso pelo celular pela opção A do §12.1 (Tailscale), com pareamento, ADR e PWA (manifesto, ícone, abrir em tela cheia).
- Nota rápida sem conexão: fila no celular que envia sozinha quando o PC voltar a responder.
- MVP do modo Trabalho: seletor de modo lembrado por aparelho; árvore de anotações com nota rápida, caixa de entrada, modelos básicos, busca e lixeira; chamados com campos, prioridade por impacto × urgência, status e histórico; criar chamado a partir de anotação ou trecho; copiar o texto do chamado; tudo no backup.
- **Aceite:**
  - do celular, usando os dados móveis, você abre o app, cria uma nota rápida e a organiza na árvore;
  - com o PC inacessível, a nota rápida fica na fila do celular e chega ao PC, sem duplicar, quando a conexão volta;
  - você cria um chamado a partir de um trecho de anotação, muda o status e copia o texto;
  - o backup faz a ida e volta com anotações e chamados sem perda;
  - um teste garante que o modo Trabalho não faz requisição para fora do app;
  - um aparelho sem pareamento não acessa nada;
  - o `check` passa e a interface foi conferida em 375 px e num celular de verdade.

---

## 13. Adendo de 14/12/2026: onboarding para qualquer pessoa

Pedido seu depois da Fase 1: o onboarding fica disponível para toda pessoa nova e se adapta ao nível, aos interesses e às particularidades de cada uma, qualquer que seja o tema. Foi feito logo depois da Fase 1, antes da Fase 2 (detalhes em `docs/PROGRESSO.md` e nos ADRs 0011 e 0012):
- **Várias pessoas** no mesmo Larnape, cada uma com o próprio perfil, roteiro e configurações.
- **Onboarding em 6 passos**, que começa em branco e só pergunta o que se aplica. As particularidades mudam as configurações na hora.
- **Plano adaptável:** prazo por situação, prioridades por fundamento, ritmo sugerido, temporadas e marcos filtrados por condições (`when`) no conteúdo.
- **Tema fora de tecnologia:** tem roteiro e marcos, com o aviso de que o catálogo cobre só tecnologia.

**Efeito nas próximas fases:**
- Na Fase 2, o nivelamento substitui a autoavaliação por fundamento, e o Diretor usa as prioridades e o ritmo de cada pessoa.
- Na Fase 3, o conteúdo novo segue o padrão `when`.
- Na Fase 2B, o modo Trabalho pertence a cada pessoa.

---

## 14. Adendo de 15/12/2026: progressão por conclusão, idioma e visual

Pedidos seus no começo da Fase 2:

- **Atividades abrem por conclusão, não por data** (ADR 0013). Cada episódio, especial ou season finale abre quando o que ele exige está concluído ou foi pulado pelo nivelamento. As datas das temporadas viram ritmo sugerido. O Diretor só escolhe entre atividades abertas e usa o atraso como um dos critérios. No mapa de telas (§3), a Trilha mostra "conclua X para liberar" nas atividades bloqueadas.
- **O app inteiro em inglês** (ADR 0014). Idioma por pessoa, escolhido no onboarding ou em Configurações. A trilha de inglês continua sendo conteúdo de estudo, nos dois idiomas. Todo conteúdo novo (Fase 3) entra com tradução, conferida pelo `check`.
- **Visual novo: o quadro de produção** (ADR 0015), no lugar da direção do §4 ("o roteiro encontra o código"). Os tokens e o contraste estão em `client/src/styles/tokens.css` e no teste `tokens.node.test.ts`.
- **Visual atual: horário nobre** (ADR 0017, 16/12/2026), no lugar do quadro de produção: moldura neutra, a cor das séries nas barras de cor, a tela "no ar" no Início e a fonte Unbounded nos títulos.

A Fase 2 foi dividida em etapas:
- 2.1: as regras puras (pronta em 15/12/2026);
- 2.2: banco e API;
- 2.3: Ensaios com FSRS;
- 2.4: exercícios e player;
- 2.5: Sala de edição, nivelamento, sessão desplugada e sons.
