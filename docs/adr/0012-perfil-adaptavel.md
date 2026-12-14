# 0012. Perfil adaptável e conteúdo condicional

- Status: aceito
- Data: 14/12/2026

## Contexto

O onboarding da Fase 1 supunha uma só situação: estudante de graduação, estagiando, com o objetivo de ser efetivado em 2027. Já vinha preenchido com os dados do primeiro usuário. O pedido é que ele sirva a qualquer pessoa nova e se adapte ao nível, aos interesses e às particularidades dela, inclusive com um tema fora de tecnologia.

## Decisão

**Perfil (versão 2, `shared/schemas/profile.ts`)**
- Situação de estudo: graduação, técnico, pós, bootcamp, por conta própria ou não estuda.
- Situação de trabalho: estágio, trabalho em tecnologia, trabalho em outra área, procurando vaga, freelancer ou não trabalha.
- Objetivo principal, data de meta opcional, interesses (as áreas mais "Outro tema", com texto livre), experiência e nível de 0 a 3 por fundamento.
- Como aprende (sessões curtas ou longas, mão na massa, leitura, vídeo, exemplos) e o que ajuda (texto maior, menos animação, sem sons, leitor de tela, foco, horários que mudam), mais uma observação livre.
- O perfil é guardado como **documento JSON** validado pelo Zod (coluna `person.profile`). Ele evolui sem migração de banco a cada campo novo. `upgradeProfile` converte versões antigas ao ler.
- As regras que dependem da situação ficam em `profileRules` e são checadas à parte do formato. Assim, cada passo do onboarding é validado sozinho, mesmo com o resto incompleto. Exemplos: curso obrigatório só para quem estuda formalmente; efetivação só para quem estagia.

**Domínio (`shared/domain/personalize.ts` e `plan.ts`)**
- **Prazo:**
  - para quem estagia, o que vier primeiro entre formatura, limite de 2 anos e meta;
  - para os outros, a meta; sem meta, a formatura; sem as duas, 12 meses, com um marco para revisar o plano.
- **Prioridades:** relevância do fundamento para os interesses × o quanto falta aprender. Os pesos por área são uma **sugestão do app**, e o app diz isso na tela.
- **Ritmo semanal** sugerido a partir das prioridades e dos dias livres.
- **Configurações:** derivadas das particularidades (texto maior, menos animação, sem sons, episódios curtos, autoplay desligado, virada às 3 h).
- **Temporadas:** o calendário do relatório quando cabe; senão, as temporadas são distribuídas até o prazo.

**Conteúdo (`content/*.yaml`)**
- Marcos, linhas das temporadas e variações de título ganham `when`: condições por situação de trabalho e de estudo, objetivo, interesses, motivo do prazo e `tech`.
- Uma lista de condições vale quando qualquer uma bate.
- Dois status de fonte novos: `profile` (você informou) e `suggestion` (sugestão do app).

**Interface**
- O onboarding começa em branco, com 6 passos: quem é você, rumo, ponto de partida, do seu jeito, tempo e roteiro.
- Cada passo mostra só o que se aplica, e "Do seu jeito" muda o app na hora.
- As respostas ficam num rascunho no aparelho até a pessoa ser criada.

## Consequências

- O primeiro usuário (estagiário de HelpDesk) continua recebendo o calendário e os marcos do relatório, como na Fase 1. Os testes do plano garantem isso.
- Para um tema fora de tecnologia, o app organiza o tempo, as temporadas e os marcos, mas não tem catálogo de conteúdo. A tela diz isso com clareza.
- Os pesos por área e o ritmo sugerido são opinião do app: ficam marcados como sugestão e podem ser mudados em Configurações.
- Consultas SQL por campo do perfil ficam mais difíceis. Até aqui nenhuma tela precisa disso.
