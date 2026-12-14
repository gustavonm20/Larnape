# Larnape: relatório de transferência

Situação em 14/12/2026. Serve para continuar o projeto em outra conta do Claude.

**Resumo.** A Fase 0 (plano) foi aprovada. A Fase 1 (fundação) está em cerca de 55%: servidor, banco, geração do plano e testes estão prontos, com 75 testes passando e typecheck sem erros. Falta a interface: telas, onboarding, Roteiro, Configurações e styleguide. Também faltam os documentos (CLAUDE.md, PROGRESSO, ADRs), o `iniciar-larnape.cmd` e o primeiro commit. **Nenhum commit foi feito ainda.**

---

## 1. Como continuar na sua conta

1. Leve a pasta do projeto inteira (o `.zip` que acompanha este relatório) para uma pasta sua, por exemplo `Documentos\larnape`. Descompacte.
2. Nessa máquina, instale Node 26 LTS e Git, se ainda não tiver. Depois, dentro da pasta, rode:
   ```powershell
   npm install
   ```
   ```powershell
   npx vitest run
   ```
   O resultado esperado é `75 passed`.
3. Abra o Claude Code (aba Code do app) **nessa pasta** e mande o prompt abaixo, anexando os três arquivos:
   - `docs/contexto/PROMPT-ROTEIRO.md`, que é o briefing original;
   - `docs/contexto/relatorio-carreira-2027.md`, que é o relatório de carreira;
   - este `RELATORIO-TRANSFERENCIA.md`.

> **Prompt para a nova sessão**
>
> Este é o projeto Larnape, já iniciado em outra conta. Leia `RELATORIO-TRANSFERENCIA.md`, `docs/plano-fase-0.md` (o plano aprovado) e `docs/contexto/PROMPT-ROTEIRO.md` (o briefing). A Fase 0 está aprovada e a Fase 1 está em andamento. Continue a Fase 1 a partir da seção "O que falta na Fase 1" do relatório, seguindo as decisões e regras registradas nele. Antes de editar, rode `npm install` e `npx vitest run` para confirmar que os 75 testes passam. Ao terminar a Fase 1, pare para eu validar.

---

## 2. Decisões já tomadas (não reabrir)

| Tema | Decisão |
|---|---|
| Nome | **Larnape** (de *Learn Up*). Tagline: "Sua carreira é uma série. Aprenda para subir, um episódio por vez." |
| "Roteiro" | Continua como nome do calendário gerado ("Seu roteiro"). |
| Seu perfil | Estagiário de HelpDesk numa equipe de Infra, cursando ADS no 4º semestre, turma "4/MA". O sentido de "MA" ainda deve ser confirmado no onboarding. |
| Ênfase de conteúdo | PowerShell, redes práticas (ipconfig, ping, nslookup, DNS, DHCP) e escrita de tickets já na Temporada 1. |
| GitHub | **Só local por enquanto**: commits locais e nenhum push. Perguntar de novo antes de publicar. |
| Identidade dos commits | Provisória: `Larnape Local <larnape@localhost>`, configurada só no repositório. Reescrever o autor antes do primeiro push. |
| Instalações feitas | Node 26.15.0, Git e GitHub CLI, via winget e com sua autorização. Na sua máquina, você vai precisar instalar de novo. |
| Relatório anterior | Não disponível. Cloud, o catálogo de cursos de redes e o roteiro Azure ficam marcados como "Aguardando relatório anterior". |

## 3. Regras que valem o projeto todo

- **Protocolo §11.** Antes de instalar algo global, criar atalho ou tarefa agendada, abrir porta fora de 127.0.0.1, fazer push ou rodar algo fora da pasta do projeto: parar e mostrar o quê, por quê, o comando exato, o tamanho e como desfazer. Esperar o seu "sim". `npm install` dentro do projeto não precisa de pergunta.
- **O app nunca executa comandos reais.** O terminal é simulado. `child_process` é proibido por regra do ESLint e por um teste.
- O servidor só escuta em **127.0.0.1**.
- Nenhum segredo vai para o repositório: o `.env` fica no `.gitignore` e o `.env.example` documenta as variáveis.
- **Nunca inventar** URL, ID de vídeo, data, preço ou estatística. O que não foi conferido fica com `link_verificado: false` e entra em `docs/PENDENCIAS-DE-VERIFICACAO.md`. Manter as ressalvas do relatório e a referência "dados de dez/2026".
- Não copiar marca da Netflix ou do Duolingo. Sem vidas, sem corações, sem culpa e sem dark patterns.
- Código em inglês, interface e conteúdo em pt-BR, commits em inglês no padrão Conventional Commits.
- Parar no fim de cada fase. Só dar uma fase como pronta depois de rodar e verificar. Registrar as decisões em ADRs curtos.
- Os navegadores do Playwright só são instalados com autorização. Para o Mentor IA (Fase 6), perguntar o provedor antes.

## 4. Stack (versões conferidas)

| Camada | Escolha |
|---|---|
| Runtime | Node 26.15.0 LTS. O servidor roda `.ts` direto, pelo *type stripping* nativo, sem build. Por isso os imports levam `.ts` e são relativos. |
| Servidor | Hono 5 + @hono/node-server, validação com Zod 4 e @hono/zod-validator. |
| Banco | SQLite embutido no Node (`node:sqlite`) + Drizzle ORM pelo driver `sqlite-proxy`. As migrações são SQL escrito à mão em `server/db/migrations/`. O **drizzle-kit foi removido** porque quebrava a instalação no Windows (esbuild antigo). |
| Interface | React 19, React Router 8, TanStack Query 5, Radix UI, Tailwind 4, Vite 8, fontes JetBrains Mono e Atkinson Hyperlegible Next (OFL, locais). |
| Qualidade | Vitest 5 + Testing Library, ESLint 9 + jsx-a11y, Prettier. O TypeScript está fixado em ~6.0.3, porque o typescript-eslint ainda não aceita o 7. |
| Datas | `Intl` com fuso America/Sao_Paulo, sem date-fns (mudança em relação ao plano, a registrar em ADR). |
| Portas | 3717 (API e app em produção) e 5717 (Vite em desenvolvimento). Dá para trocar no `.env`. |

Scripts: `npm run dev`, `npm run build`, `npm start`, `npm run check` (typecheck + lint + testes + validação de conteúdo) e `npm run content:validate`.

## 5. O que já está pronto

**Domínio (`shared/`), puro e testado:**
- `domain/calendar.ts`: datas ISO, dia local com virada às 0 h ou 3 h e formatação em pt-BR.
- `domain/plan.ts`: gera as temporadas e os marcos a partir do perfil.
  - O prazo é o que vier primeiro: a formatura ou o limite de 2 anos de estágio.
  - Se o prazo passar de dez/2027, as temporadas 3 e 4 se deslocam e surge uma temporada "ponte".
  - Se o prazo vier antes, o plano é comprimido.
  - 14 testes cobrem esses casos.
- `domain/catalog.ts`: séries, fundamentos e o ritmo semanal padrão.
- `domain/contrast.ts`: cálculo de contraste WCAG.
- `schemas/`: Zod para perfil, configurações, conteúdo e API.

**Conteúdo (`content/`):**
- `temporadas.yaml`: T0 Pré-produção, T1 a T4 e a Ponte.
- `marcos.yaml`: 11 regras de marco, cada uma com fonte, status do relatório e ressalvas.

**Servidor (`server/`):**
- `db/`: migração 0001 com `user_profile`, `settings`, `milestone` e `streak_day`, schema Drizzle e conexão.
- `repositories/`: perfil, configurações e marcos. Ao recalcular, os marcos que você editou são preservados.
- `services/backup.ts`: exporta e importa JSON numa transação, recusando tabelas desconhecidas.
- `services/roteiro.ts`: monta o plano e recalcula os marcos.
- `api.ts`: rotas `/api/state`, `/onboarding`, `/plan`, `/profile`, `/settings`, `/milestones`, `/milestones/:id`, `/milestones/recalculate` e `/backup` (GET e POST).
- `app.ts`: CSP restrita (iframe só de youtube-nocookie) e entrega do app compilado em produção.
- `main.ts`: escuta em 127.0.0.1.
- Testes:
  - `database.test.ts`: as migrações batem com o Drizzle;
  - `api.test.ts`: onboarding, plano, edição de marcos e backup de ida e volta sem perda;
  - `security.test.ts`: proibição de `child_process` e escuta em 127.0.0.1.

**Interface (`client/`), começada:**
- Tokens de cor dos temas escuro e claro, com um teste que garante o contraste AA.
- `index.css` com o Tailwind, foco visível e movimento reduzido.
- Componentes Icon, Button, Card, Badge, Callout, ProgressBar, campos de formulário, ChoiceCards, CheckboxGroup, Scale (1 a 5), Dialog e Switch.
- Wordmark e mascote claquete.
- `lib/api.ts` (hooks do TanStack Query), `audio.ts` (sons próprios via Web Audio), `preferences.ts` (tema e movimento) e `labels.ts`.

**Estado verificado em 14/12/2026:** `npx vitest run` passa 6 arquivos com 75 testes, e o typecheck do servidor e do cliente não tem erros. **Ainda não rodados:** lint, `npm run dev` e a conferência no navegador.

## 6. O que falta na Fase 1

1. **Cliente:**
   - `client/src/main.tsx` com os providers (QueryClient, aplicação do tema salvo e Tooltip).
   - Rotas: `/onboarding`; o layout com `/` (Início provisório), `/roteiro`, `/configuracoes` e `/styleguide`; e páginas "em breve" para trilha, ensaios, sala de edição, laboratório, carreira, pilotos e bastidores.
   - AppShell com "pular para o conteúdo", menu lateral, alternância de tema, mudo e o diálogo de atalhos `?`.
   - **Onboarding** em passos: sobre você → estágio → tempo de estudo → inglês → objetivos → nivelamento (só um aviso de "Fase 2") → prévia de "Seu roteiro" → confirmar.
   - **Página Roteiro:** linha do tempo das temporadas e marcos com contagem regressiva, selos de fonte, status, estimativa e ressalva, e um diálogo para editar data e notas ou marcar como feito.
   - **Configurações:** perfil, ritmo semanal, dia da desplugada, folgas, períodos de prova, virada às 3 h, tema, som, movimento e backup (exportar e importar).
   - **Styleguide:** contraste calculado ao vivo, componentes e sons.
   - Pelo menos um teste com Testing Library.
2. **Documentos:**
   - `CLAUDE.md` com as convenções e como retomar.
   - `docs/PROGRESSO.md`.
   - `docs/PENDENCIAS-DE-VERIFICACAO.md`: links não verificados; temas das semanas do CS50; o sentido de "4/MA"; o relatório anterior ausente; o cabeçalho de CSV do Anki; ESLint 9 marcado como deprecated; a data do Hacktoberfest 2027; o autor provisório dos commits.
   - ADRs 0001 a 0009 em `docs/adr/`:
     - 0001 Hono
     - 0002 node:sqlite + Drizzle proxy + SQL à mão
     - 0003 domínio puro e ofensiva por replay
     - 0004 conteúdo como código
     - 0005 terminal simulado
     - 0006 fontes
     - 0007 Router + Query
     - 0008 ESLint 9, Prettier e TS 6.0
     - 0009 type stripping e Intl no lugar de date-fns
   - `README.md` em inglês e `README.pt-BR.md`.
3. **`iniciar-larnape.cmd`** com quebras de linha CRLF: vai para a pasta do projeto, roda `npm install` e `npm run build` se faltarem, executa `npm start` e abre `http://127.0.0.1:3717`.
4. **Verificação:** passar o `npm run check` e corrigir o que falhar; abrir o app com `npm run dev`; percorrer o onboarding só com o teclado; testar o backup.
5. **Commit local** (sem push), por exemplo `feat: foundation (phase 1)`, e **parar para você validar**.

**Aceite da Fase 1:**
- instala e roda sem compilador nativo;
- o `.cmd` abre o app;
- o onboarding leva menos de 10 min e gera o calendário com marcos;
- o backup faz a ida e volta sem perda;
- o `check` passa;
- a interface foi conferida no navegador;
- o commit foi feito.

## 7. Próximas fases (resumo; detalhes em `docs/plano-fase-0.md`)

| Fase | Entrega principal | Aceite |
|---|---|---|
| **2 · Motor de aprendizagem** | Player com 5 cenas; 9 tipos de exercício; FSRS (Ensaios) com exportação para o Anki; XP, níveis, ofensiva diária e semanal, protetor, folga, modo prova; domínio com decaimento; o **Diretor**, que escolhe o episódio do dia e explica o porquê; Sala de edição; nivelamento; sessão desplugada; sons | Um episódio de 40 min dá XP, atualiza a ofensiva e os erros viram cards; o Diretor é testado e determinístico |
| **3 · Catálogo e conteúdo** | Início em catálogo, Trilha, capas em SVG; T0 completa, T1 com os arcos 1 a 4 completos e os 5 a 12 roteirizados; ≥ 150 exercícios, 200 cards, 8 trailers, 6 Casos; skill `gerar-conteudo` | Volumes atingidos, nenhum link inventado, você usa o app a partir de janeiro |
| **4 · Sandboxes e Bastidores** | SQL (sql.js), Python (Pyodide num Worker), terminal simulado (Bash, Git, PowerShell, ipconfig, ping), Detetive SQL, painel de estatísticas com termômetro de calibração | Funciona offline; um teste prova que nada roda de verdade |
| **5 · Carreira** | Reel (brag document) com exportação em Markdown, marcos, roteiros de conversa, portfólio, credenciais, radar de vagas, pilotos com matriz de decisão, Casos, inglês (escrita e Estúdio de fala) | Checklist do MVP (§13 do briefing) toda marcada |
| **6 · Desejáveis** | Você escolhe: Mentor IA (perguntar o provedor), PWA, lembretes, mais jogos, acesso pela rede local (perguntar antes) | n/a |
| **7 · Polimento** | Auditoria com axe e de teclado, desempenho, Playwright (com autorização), READMEs com GIF | n/a |

**Meta de calendário:** ter as Fases 1 a 3 utilizáveis antes de janeiro de 2027.

## 8. Problemas já resolvidos (para não repetir)

- **Comandos não encontrados.** Depois de instalar pelo winget, o PowerShell aberto não enxerga `node` nem `git`. Abra um terminal novo ou rode antes:
  `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')`
- **drizzle-kit e esbuild antigo** davam ENOENT ou EBUSY no `npm install`. A solução foi remover o drizzle-kit e escrever as migrações à mão.
- **TypeScript 7** é incompatível com o typescript-eslint, por isso a versão está fixada em ~6.0.3.
- **ESLint 10** não é suportado pelo jsx-a11y, por isso o projeto usa o ESLint 9.
- **Testes do `shared/` que importam código do servidor** ficam fora do `tsconfig.json` do cliente e entram no `tsconfig.node.json`.
