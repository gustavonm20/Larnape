# 0013. Atividades abrem por conclusão, não por data

- Status: substituído em parte pela ADR 0023 (nada mais fica trancado; as datas continuam só como ritmo)
- Data: 15/12/2026

## Contexto

O roteiro tem temporadas com datas reais. Pela tela, parecia que as atividades seriam liberadas conforme o calendário. O pedido foi o contrário: cada atividade abre quando as anteriores ficam prontas.

## Decisão

- Cada atividade (episódio, especial, season finale) diz do que depende (`requires`). Sem essa lista, depende da atividade anterior da mesma linha, que é uma por fundamento ou série (`shared/domain/progression.ts`).
- "Concluída" e "pulada pelo nivelamento" liberam o que vem depois.
- Uma dependência que não existe no conteúdo (um erro de digitação) nunca trava nada para sempre.
- **As datas viram ritmo sugerido.** `paceOf` diz quantos dias a pessoa está adiantada ou atrasada em cada linha, e o Diretor usa isso como um dos critérios. Uma data nunca abre nem fecha uma atividade.
- O Diretor (`shared/domain/director.ts`) só recebe atividades abertas: nunca escolhe uma bloqueada.

## Consequências

- Dá para estudar no próprio ritmo, adiantado ou atrasado, sem nada travar por causa do calendário.
- A Trilha (Fase 3) mostra quatro estados: bloqueado (com "conclua X para liberar"), disponível, concluído e dominado.
- Os marcos continuam com datas, porque são datas do mundo real (prazos de curso, lei do estágio, formatura).
- O conteúdo da Fase 3 precisa declarar as dependências entre episódios de linhas diferentes (por exemplo, um especial que precisa de SQL e de Python).
