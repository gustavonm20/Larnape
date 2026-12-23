# Larnape: instruções para o Claude

Larnape é um app local de estudo em formato de série. Nasceu do plano de carreira 2027 do primeiro usuário (estagiário de HelpDesk numa equipe de Infra, ADS 4º semestre) e serve a **qualquer pessoa nova**: o onboarding e o plano se adaptam à situação, ao objetivo, aos interesses, ao nível e às particularidades de cada um (ADRs 0011 e 0012). Tagline: "Sua carreira é uma série. Aprenda para subir, uma lição por vez."

## Como retomar

1. Ler `docs/PROGRESSO.md` (em que fase estamos e o que falta).
2. Ler a parte da fase atual em `docs/plano-fase-0.md` (o plano aprovado, com aceite por fase).
3. Consultar `docs/contexto/PROMPT-ROTEIRO.md` (briefing) e `docs/contexto/relatorio-carreira-2027.md` (relatório) quando o assunto for conteúdo ou regra de negócio.
4. Rodar `npm install` e `npm run check` antes de editar.

## Regras que valem o projeto todo

- **Protocolo §11.** Antes de instalar algo global, criar atalho ou tarefa agendada, abrir porta fora de 127.0.0.1, fazer push ou rodar algo fora da pasta do projeto: parar e mostrar o quê, por quê, o comando exato, o tamanho e como desfazer. Esperar o "sim". `npm install` dentro do projeto não precisa de pergunta.
- **O app nunca executa comandos reais.** O terminal é simulado. `child_process` é proibido pelo ESLint e por `server/security.test.ts` (ADR 0005).
- O servidor só escuta em **127.0.0.1**.
- Nenhum segredo no repositório. `.env` fica fora do git; `.env.example` documenta as variáveis.
- **Nunca inventar** URL, ID de vídeo, data, preço ou estatística. O que não foi conferido fica com `link_verificado: false` e entra em `docs/PENDENCIAS-DE-VERIFICACAO.md`. Manter as ressalvas do relatório e a referência "dados de dez/2026".
- Não copiar marca da Netflix ou do Duolingo. Sem vidas, sem corações, sem culpa e sem dark patterns.
- **Código em inglês; interface e conteúdo em pt-BR; commits em inglês, Conventional Commits.**
- Parar no fim de cada fase para validação. Só dar uma fase como pronta depois de rodar e verificar no navegador. Registrar decisões em ADRs curtos em `docs/adr/`.
- Navegadores do Playwright só com autorização. Para o Mentor IA (Fase 6), perguntar o provedor antes.
- **GitHub: só local.** Commits locais, nenhum push. Perguntar antes de publicar.
- Autor dos commits: `gustavonm20 <207272306+gustavonm20@users.noreply.github.com>` (o e-mail privado do GitHub), na configuração local do repositório. Os commits antigos foram reescritos com ele em 21/12/2026. Nunca mexer no `git config --global`.
- **Para qualquer pessoa:** nada de dados de uma pessoa específica no código ou no formulário em branco. Conteúdo que só vale para algumas situações leva `when` no YAML. Sugestões do app (pesos, ritmo, margens) aparecem marcadas como sugestão. Um tema fora de tecnologia tem roteiro, mas o app avisa que não tem catálogo.
- **Dois idiomas (ADR 0014):** todo texto da interface passa por `t('texto em português')` (ou `msg()` em dados), o domínio devolve `Text` (chave e parâmetros) em vez de frases prontas, e toda chave nova precisa de entrada em `client/src/i18n/en.ts`. O `coverage.node.test.ts` falha se faltar.
- **A pessoa escolhe (ADR 0023):** o app sugere o tema do dia e diz por quê, mas nenhum tema ou lição fica trancado. Datas são ritmo sugerido. Uma aula é uma **lição**, nunca "episódio" ou "cena".
- **Lições (ADR 0023):** `content/licoes/<tema>.yaml`, escritas pelo [guia](docs/guia-de-licoes.md). Vídeo só entra em `content/videos.yaml` depois de aberto e conferido (`npm run videos:check`).
- **Simples primeiro (ADR 0023):** cada tela tem um próximo passo óbvio e poucos campos. O que é avançado fica um toque atrás. O menu mostra só o que já funciona.
- **Visual (ADR 0017, cores do ADR 0019):** horário nobre nas cores do logo (ADR 0018). A moldura é a tinta `#0F1B33` e o papel `#F7F4EE`; a ação principal é o azul do logo; no escuro, o foco é o âmbar. No conteúdo, a cor vem das oito barras de cor das séries, sempre com tinta escura por cima. O logo do app vem de `npm run logo:build`. Listas com data ou ordem usam a linha (`Strip`, com ficha na cor da série); grupos usam `DayBreak`. No máximo uma "tela" grande por página. Nada em caixa alta, nada de sombra em cartões, nenhum degradê decorativo, e o único movimento automático é o das barras da semana no Início.
- **Pessoas:** todo dado pessoal pertence a uma pessoa (`person_id`). A API recebe quem é pelo cabeçalho `X-Larnape-Person`. Não há senha entre pessoas (ADR 0011).
- **Celular:** o app tem que rodar no celular. Toda tela nova é conferida em 375 px, com toque e alvos de pelo menos 44 × 44 px. O acesso do celular ao app (plano §12.1) só é ligado com o "sim" do usuário, pelo protocolo §11.
- **Modo Trabalho (documento vivo):** ao final de **cada tarefa**, revisar e melhorar a ideia em `docs/ideias/modo-trabalho.md` e registrar uma entrada nova em "Evolução" (o que mudou e por quê). Dados do modo Trabalho nunca saem dos aparelhos do usuário, e o app não se conecta ao sistema de chamados da empresa.
- **Celular (ADR 0022):** quem chega pelo proxy do Tailscale precisa de aparelho pareado. Rota nova da API já nasce protegida; não a inclua em `OPEN_TO_UNPAIRED`. O service worker (`client/public/sw.js`) nunca guarda nada de `/api`.
- O "relatório anterior" não está disponível: a trilha de Cloud, o catálogo de cursos de redes e o roteiro Azure ficam como "Aguardando relatório anterior". As lições de Cloud (`cloud.yaml`) ensinam só conceitos (ADR 0023).

## Stack

| Camada | Escolha |
|---|---|
| Runtime | Node 26 LTS. O servidor roda `.ts` direto (*type stripping*), sem build (ADR 0009). |
| Servidor | Hono 5 + `@hono/node-server`, Zod 4 + `@hono/zod-validator` (ADR 0001). |
| Banco | `node:sqlite` + Drizzle (`sqlite-proxy`), migrações SQL à mão em `server/db/migrations/` (ADR 0002). |
| Cliente | React 19, React Router 8 (modo de dados), TanStack Query 5, Radix UI (`radix-ui`), Tailwind 4 com tokens em CSS, Vite 8 (ADR 0007). |
| Fontes | Atkinson Hyperlegible Next (texto), Unbounded (títulos e números grandes) e JetBrains Mono (código) via `@fontsource`, locais (ADR 0006 e 0017). |
| Qualidade | Vitest 5 + Testing Library (jsdom), ESLint 9 + jsx-a11y + react-hooks 7, Prettier, TypeScript ~6.0.3 estrito (ADR 0008). |
| Revisão espaçada | `ts-fsrs` 6 na Revisão, envolvido em `shared/domain/review.ts` (ADR 0016). |
| Datas | Strings ISO + `Intl` com America/Sao_Paulo, sem date-fns. Faixa aceita: 2000 a 2100 (ADR 0009). |
| Portas | 3717 (API e produção) e 5717 (Vite em dev, com proxy de `/api`). Mudam no `.env`. |

## Comandos

```powershell
npm run dev          # servidor (3717) + Vite (5717), com recarga
npm run build        # gera dist/
npm start            # serve tudo em http://127.0.0.1:3717
npm run check        # typecheck + lint + testes + validação de conteúdo
npm test             # só os testes
npm run content:validate
npm run videos:check # confere no YouTube os vídeos de content/videos.yaml
npm run logo:build   # regera a marca em docs/marca/ a partir de scripts/logo/spec.ts
```

`iniciar-larnape.cmd` abre o app com dois cliques (build, servidor e navegador). Tem que ficar com quebras de linha CRLF.

## Estrutura

```
client/src/
  app/            rotas, Root (estado e redirecionamento), AppShell, atalhos, navegação
  features/       onboarding, people, roteiro, settings, styleguide, home (o que estudar hoje), study (temas, lições, treino, inglês, vídeos e voz), report (relatório do dia), review (Revisão), player (exercícios e sessão de estudo), practice (Refazer erros, teste de nível, desplugada), work (modo Trabalho e fila de notas), devices (pareamento do celular), profile (campos e validação compartilhados), ...
  components/ui/  primitivas sobre Radix (Button, Card, Badge, Callout, Field, Choices, Dialog, Icon)
  lib/            api (TanStack Query), audio (Web Audio), preferences (tema e movimento), labels
  styles/         tokens.css (temas escuro e claro) e index.css
  test/           renderApp + API falsa em memória para os testes de interface
server/           Hono: app.ts, api.ts, config.ts, main.ts, db/, repositories/, services/, content/
shared/domain/    regras puras: calendar, plan, personalize (prioridades, ritmo, condições), catalog, contrast, exercise (correção dos 11 tipos), lesson (duração e treino), recommend (tema do dia) (ADR 0003)
shared/schemas/   Zod: perfil (documento v2 + profileRules), configurações, conteúdo (when), API e o locale pt-BR
content/          YAML validado por Zod: temporadas.yaml, marcos.yaml, baralhos.yaml, exercicios.yaml (banco avulso), licoes/ (uma por tema) e videos.yaml, em pt e en (ADR 0004, 0016, 0020 e 0023)
docs/             plano, progresso, pendências, ADRs, contexto e marca/ (logo gerado, ADR 0018)
scripts/          validate-content.ts, abrir-navegador.cmd e logo/ (gerador da marca; não edite os SVGs à mão)
```

## Convenções de código

- Imports relativos com extensão `.ts`/`.tsx` e `import type` para tipos. Nada de `enum`, `namespace` ou propriedades de parâmetro.
- Regras de negócio novas vão para `shared/domain`, puras, com o "hoje" passado como parâmetro e testes nas bordas.
- Mudou o schema do banco? Nova migração `NNNN_nome.sql` **e** `server/db/schema.ts`. O `database.test.ts` confere os dois.
- Mudou o perfil? É um documento JSON (`person.profile`): campo novo entra no `profileBaseSchema`, regra que depende da situação entra em `profileRules`, e uma mudança incompatível sobe a versão e ganha conversão em `upgradeProfile`.
- Testes do domínio usam os perfis de `server/test-helpers.ts` (estagiário, transição de carreira, tema fora de tecnologia); os de interface usam `client/src/test/sample.ts`.
- Testes de `shared/` que importam código do servidor ficam no `tsconfig.node.json`, não no do cliente.
- Testes de interface: `// @vitest-environment jsdom` no topo e `renderApp`/`installFakeApi` de `client/src/test/render.tsx`.
- React Compiler (react-hooks 7): não ler `ref` durante a renderização nem chamar `setState` direto no corpo de um efeito. Para rascunho de formulário que acompanha dados salvos, ajustar o estado durante a renderização comparando uma chave.
- Acessibilidade: todo campo com rótulo, erro ligado ao campo, foco visível, `prefers-reduced-motion` respeitado, nada só por cor. Ícones decorativos com `aria-hidden`.
- Textos da interface: português claro, sem culpa nem pressão. Termos de série sempre com o termo comum ao lado na primeira vez (ver o glossário no plano §5).

## Problemas já resolvidos (não repetir)

- `drizzle-kit` quebra o `npm install` no Windows: não reinstalar.
- TypeScript 7 é incompatível com o `typescript-eslint`; ESLint 10 é incompatível com o jsx-a11y.
- `node --watch` com `--env-file` no Windows vigia a pasta toda e entra em laço com o banco (ADR 0010).
- O PowerShell 5.1 lê JSON sem `charset` como Latin-1: para testar a API pelo PowerShell, ler os bytes como UTF-8.
- Depois de instalar pelo winget, abra um terminal novo (ou recarregue o `PATH`) para enxergar `node` e `git`.
