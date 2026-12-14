# Progresso do Larnape

Atualizado em 14/12/2026.

| Fase | Situação |
|---|---|
| 0 · Plano | Aprovada (`docs/plano-fase-0.md`) |
| **1 · Fundação** | **Pronta, aguardando sua validação** |
| 2 · Motor de aprendizagem | Não iniciada |
| 3 · Catálogo e conteúdo | Não iniciada |
| 4 · Sandboxes e Bastidores | Não iniciada |
| 5 · Carreira | Não iniciada |
| 6 · Desejáveis | Não iniciada (você escolhe) |
| 7 · Polimento | Não iniciada |

Meta de calendário: Fases 1 a 3 utilizáveis antes de janeiro de 2027.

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

## Próximo passo: Fase 2 · Motor de aprendizagem

Player com 5 cenas, os 9 tipos de exercício, FSRS (Ensaios) com exportação para o Anki, XP, níveis, ofensiva diária e semanal, protetor, folga, modo prova, domínio com decaimento, o **Diretor** com "Por que este episódio hoje?", Sala de edição, nivelamento e sessão desplugada. Detalhes e aceite em `docs/plano-fase-0.md` §8.
