# 0003. Regras puras em `shared/domain` e ofensiva derivada por replay

- Status: aceito
- Data: 14/12/2026

## Contexto

As regras do app (datas, plano, ofensiva, XP, domínio e o Diretor) decidem o que você vê todo dia. Erros de fuso, de virada do dia ou de contador são comuns e difíceis de perceber usando o app.

## Decisão

- As regras ficam em `shared/domain` como **funções puras**, sem banco, sem rede e sem `Date.now()`. O "hoje" é sempre um parâmetro.
- O servidor calcula o dia local (fuso America/Sao_Paulo e virada às 0 h ou às 3 h) e passa para o domínio.
- A **ofensiva é derivada pelo replay** do histórico de dias (`streak_day`), nunca guardada como um contador que se incrementa.

## Consequências

- Cada regra tem teste nas bordas (23h59, 00h00, 02h59, 03h00, troca de semana e de ano) sem simular relógio.
- O mesmo código roda no servidor e no cliente. A prévia do roteiro no onboarding usa as mesmas funções que o plano salvo.
- Na Fase 1 existem `calendar.ts`, `plan.ts`, `catalog.ts` e `contrast.ts`. A ofensiva, o XP e o Diretor chegam na Fase 2 e seguem esta regra.
- O replay custa mais que ler um contador, mas o histórico é pequeno (um registro por dia).
