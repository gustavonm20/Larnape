# Pendências de verificação

Tudo que o app usa ou cita sem ter sido conferido numa fonte primária. A regra do projeto: **nunca inventar** URL, ID de vídeo, data, preço ou estatística. O que está aqui aparece no app com o status do relatório, a ressalva e, quando houver link, "link não verificado".

Referência dos dados: **dez/2026**. Atualizado em 23/12/2026.

Como usar esta lista: ao conferir um item, anote a data, a fonte (página oficial) e o que mudou. Depois corrija o conteúdo em `content/` e tire o item daqui (ou marque como resolvido).

## 1. Links e fontes

| Item | Onde aparece | Situação |
|---|---|---|
| Nenhuma fonte do relatório traz URL | Todo o conteúdo | O relatório cita as fontes só pelo nome. O app ainda não abriu nenhuma página. Todo link futuro entra com `link_verificado: false` até ser aberto. |
| Vídeos do YouTube | `content/videos.yaml` | Cada um foi aberto na data de `verifiedOn` (título, canal e duração). Vídeo pode sair do ar: rode `npm run videos:check` de tempos em tempos. Ninguém assistiu a todos do começo ao fim. |
| Vídeos de inglês | Aulas de inglês | Só a lição de se apresentar tem vídeo (2). As outras 9 ficaram sem, porque a conferência desse lote foi interrompida. Nenhum candidato sem conferência entrou no arquivo. |
| Lições escritas por IA | `content/licoes/` | Revisadas por amostragem, e os exercícios de saída de Python foram executados. Ao achar um erro, corrija no YAML. Os comandos de Active Directory não foram rodados num domínio de verdade. |
| Pronúncia dos áudios de inglês | Aulas de inglês | A voz é a do navegador e muda em cada aparelho. Conferir no celular "can't" e "fifteen", que são a resposta de dois exercícios. |
| Recursos marcados no relatório como não verificados | Fase 3 (trilhas) | Kaggle Learn SQL, SQLBolt, CS50P, The Odin Project, freeCodeCamp, GitHub Skills, Exercism, entre outros. Manter o status "não verificado" até conferir. |

## 2. Datas dos marcos (`content/marcos.yaml`)

| Marco | Data usada | Fonte citada | O que conferir |
|---|---|---|---|
| Prazo do CS50x 2026 | 30/06/2027 | CS50x FAQ (verificado no relatório) | Confirmar na FAQ oficial e se o certificado continua gratuito. |
| Security+ SY0-701 em português | 13/08/2027 | Training Camp, citado no relatório | Confirmar na CompTIA a data de retirada da versão em português e se a SY0-801 saiu só em inglês. |
| Hacktoberfest 2027 | out/2027 (mês) | Relatório (DEV.to; Hacktoberfest), status incerto | O calendário de 2027 não foi publicado. Confirmar no site oficial e a afirmação de que desde 2026 os PRs não dão recompensa. |
| Conversa sobre critérios de efetivação | jan/2027 | Recomendação do relatório | É conselho, não regra. Ajuste a data no app. |
| Decisão de trilha | jun/2027 | Relatório ("meados de 2027") | Idem. |
| Conversa formal de efetivação | fim da Temporada 3 (trimestre) | Relatório | Idem. |
| Plano B pronto | prazo menos 4 meses | Estimativa do próprio relatório | Marcado como estimativa no app. |
| Relatório semestral | início do estágio + 6 meses, a cada 6 meses | Lei 11.788/2008, citada no relatório | A data exata depende da empresa e da faculdade. |
| Recesso e limite de 2 anos | início do estágio + 1 e + 2 anos | Lei 11.788/2008, citada no relatório | Conferir o texto da lei no Planalto e o termo de compromisso. |

## 3. Conteúdo e dados citados

| Item | Onde aparece | O que conferir |
|---|---|---|
| Temas de cada semana do CS50x | Temporada 1 (arcos 1 a 12) | O relatório só confirma a semana 7 (SQL) e as semanas 8 e 9 (HTTP e web). Conferir as outras no site oficial antes de nomear os episódios. |
| Números do EF EPI (Brasil: leitura 513, compreensão oral 438, fala 418, escrita 373) | Onboarding e Configurações, passo de inglês | O relatório pede para confirmar o rótulo da edição do EF EPI antes de citar. |
| DP-900 e PL-300 | Tabela de áreas do relatório (dados) | Marcadas como não verificadas na pesquisa. Não usar como recomendação firme. |
| ISTQB CTFL | Tabela de áreas do relatório (QA) | Marcada como não verificada. |
| Números atribuídos ao Indeed | "Em alta no mercado" (Fase 3) | Podem ser dos EUA. Mostrar sempre com essa ressalva. |
| Contagens do estudo Inteli (19.655 anúncios) | "Em alta no mercado" (Fase 3) | Citar com a fonte e "dados de dez/2026". |
| O que o GitHub Student Developer Pack inclui | Temporada 0 (Fase 3) | As ofertas mudam com frequência. Conferir na página oficial do GitHub Education antes de listar benefícios. |
| Arquivo para o Anki | Ensaios › Baralhos e cards | **Cabeçalhos conferidos em 16/12/2026** na documentação oficial do Anki ("Text files": `#separator`, `#html`, `#columns`, `#tags column`, `#tags`, Anki 2.1.54+). Falta: (1) importar um arquivo gerado pelo app num Anki de verdade; (2) confirmar que várias etiquetas na mesma coluna são separadas por espaço (a página não diz); (3) confirmar que `#tags` e `#tags column` funcionam juntos. |

## 3b. Sugestões do app (não são dados)

Desde o onboarding para qualquer pessoa (ADR 0012), o app faz algumas sugestões próprias. Elas aparecem marcadas como "sugestão do app" e podem ser mudadas, mas valem uma revisão com dados quando houver:

| Item | Onde fica | O que revisar |
|---|---|---|
| Peso de cada fundamento por área (0 a 3) | `shared/domain/catalog.ts` (`AREA_FUNDAMENTALS`) | Comparar com a frequência de skills por área em vagas reais (o radar de vagas da Fase 5 pode alimentar isso). |
| Bônus para SQL e Python | `REPORT_TOP_FUNDAMENTALS` | Vem da ordem da tabela do relatório (dados de dez/2026). Rever quando houver dado mais novo. |
| Margem de 4 meses para "Currículo, LinkedIn e portfólio prontos" | `content/marcos.yaml` (`candidaturas`) | Copia a margem que o relatório usa para o plano B. Não há dado para quem procura a primeira vaga. |
| Horizonte de 12 meses sem meta nem formatura | `shared/domain/plan.ts` | Escolha do app, com o marco "Revisar o plano". |
| ERP e SAP como área | `AREA_FUNDAMENTALS.erp` | O relatório cita a área como pouco concorrida, sem dado brasileiro de vagas júnior. Os pesos são um palpite. |

## 4. Sobre você (confirmar com você)

| Item | Situação |
|---|---|
| Sentido de "MA" na turma "4/MA" | O onboarding guarda "4/MA" como está. Falta você dizer o que "MA" significa (por exemplo, turno ou unidade). |
| Data de início do estágio | Fica em branco até você preencher no onboarding. Os marcos do estágio dependem dela. |
| Data de formatura | O onboarding sugere dez/2027, a partir do briefing. Confirme no app. |
| ~~Modo Trabalho: chamados atendidos, tarefas suas ou os dois~~ | **Resolvido em 21/12/2026:** os dois. |
| Sistema de chamados da empresa | Só para o texto copiado sair no formato certo. O app não se conecta a ele. |
| Política da empresa para anotar o trabalho num aparelho pessoal | Confirmar com o gestor antes de usar o modo Trabalho com dados reais. |
| ~~Onde você vai usar o celular~~ | **Resolvido em 14/12/2026:** em casa e no trabalho. Escolhida a opção A do plano §12.1. |

## 5. Relatório anterior (ausente)

O relatório de carreira cita um relatório anterior que não está disponível. Ficam marcados como **"Aguardando relatório anterior"**:

- a trilha de Cloud (as lições de conceitos já existem, ADR 0023);
- o catálogo de cursos de redes;
- o roteiro e o fundamento Azure.

Ao receber o arquivo, colocar em `docs/contexto/` e gerar o conteúdo com a skill de conteúdo (Fase 3).

## 6. Projeto e ferramentas

| Item | Situação |
|---|---|
| ~~Autor provisório dos commits~~ | **Resolvido em 21/12/2026:** autor `gustavonm20` com o e-mail *noreply* do GitHub. |
| ESLint 9 marcado como descontinuado no npm | Fica no 9 enquanto o `eslint-plugin-jsx-a11y` não aceitar o 10 (ADR 0008). Rever a cada fase. |
| TypeScript fixado em ~6.0.3 | Rever quando o `typescript-eslint` aceitar o 7. |
| Tailscale (acesso pelo celular) | **Conferido em 21/12/2026** nas páginas oficiais (tailscale.com/pricing; kb/1242 `serve`; kb/1153 HTTPS; pkgs.tailscale.com/stable): plano Personal gratuito para uso não comercial, `serve` só entre os seus aparelhos, com HTTPS, e apps para Windows e Android 8 ou mais novo. **Não confirmado:** o tamanho do instalador, se ele pede permissão de administrador e uma frase explícita sobre 4G/5G. |
| ~~Seu celular: Android ou iPhone~~ | **Resolvido em 21/12/2026:** Android. |
| Busca de texto completo (FTS5) no `node:sqlite` | Conferir se vem habilitada no SQLite embutido no Node 26. Sem ela, a busca do modo Trabalho usa `LIKE`. |
| Dicionário inglês (`client/src/i18n/en.ts`) | Escrito pelo Claude em 15/12/2026. Vale uma revisão humana, principalmente dos termos da Lei do Estágio (efetivação, termo de compromisso, recesso) e dos nomes das funções de filmagem nos níveis. |
| Unbounded | Licença SIL OFL 1.1 conferida no pacote `@fontsource-variable/unbounded` 5.3.1 (npm, 16/12/2026). Substituiu a Courier Prime (ADR 0017). |
| `ts-fsrs` 6.0.1 (Ensaios) | Licença MIT conferida no LICENSE do pacote (npm, 16/12/2026). Traz uma dependência, `@open-spaced-repetition/srs-kit` 1.0.1, com licença BSD-3-Clause (permissiva; pede manter o aviso de copyright ao redistribuir). |
| Navegadores do Playwright | Não instalados. Só com sua autorização (Fase 7). |
