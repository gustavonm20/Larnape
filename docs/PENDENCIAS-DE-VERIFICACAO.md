# Pendências de verificação

Tudo que o app usa ou cita sem ter sido conferido numa fonte primária. A regra do projeto: **nunca inventar** URL, ID de vídeo, data, preço ou estatística. O que está aqui aparece no app com o status do relatório, a ressalva e, quando houver link, "link não verificado".

Referência dos dados: **dez/2026**. Atualizado em 14/12/2026 (fim da Fase 1).

Como usar esta lista: ao conferir um item, anote a data, a fonte (página oficial) e o que mudou. Depois corrija o conteúdo em `content/` e tire o item daqui (ou marque como resolvido).

## 1. Links e fontes

| Item | Onde aparece | Situação |
|---|---|---|
| Nenhuma fonte do relatório traz URL | Todo o conteúdo | O relatório cita as fontes só pelo nome. O app ainda não abriu nenhuma página. Todo link futuro entra com `link_verificado: false` até ser aberto. |
| IDs de vídeo | Fase 3 em diante | Nenhum ID entra sem verificação. Sem ID verificado, o app manda para a página oficial do curso. |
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
| Cabeçalho do CSV do Anki | Exportação dos Ensaios (Fase 2) | Conferir no manual do Anki o formato de importação (separador, colunas e cabeçalhos `#`). |

## 4. Sobre você (confirmar com você)

| Item | Situação |
|---|---|
| Sentido de "MA" na turma "4/MA" | O onboarding guarda "4/MA" como está. Falta você dizer o que "MA" significa (por exemplo, turno ou unidade). |
| Data de início do estágio | Fica em branco até você preencher no onboarding. Os marcos do estágio dependem dela. |
| Data de formatura | O onboarding sugere dez/2027, a partir do briefing. Confirme no app. |

## 5. Relatório anterior (ausente)

O relatório de carreira cita um relatório anterior que não está disponível. Ficam marcados como **"Aguardando relatório anterior"**:

- a trilha de Cloud;
- o catálogo de cursos de redes;
- o roteiro e o fundamento Azure.

Ao receber o arquivo, colocar em `docs/contexto/` e gerar o conteúdo com a skill de conteúdo (Fase 3).

## 6. Projeto e ferramentas

| Item | Situação |
|---|---|
| Autor provisório dos commits | `Larnape Local <larnape@localhost>`, configurado só neste repositório. **Reescrever o autor antes do primeiro push** (você decide nome e e-mail; o e-mail *noreply* do GitHub protege sua privacidade). |
| ESLint 9 marcado como descontinuado no npm | Fica no 9 enquanto o `eslint-plugin-jsx-a11y` não aceitar o 10 (ADR 0008). Rever a cada fase. |
| TypeScript fixado em ~6.0.3 | Rever quando o `typescript-eslint` aceitar o 7. |
| Navegadores do Playwright | Não instalados. Só com sua autorização (Fase 7). |
