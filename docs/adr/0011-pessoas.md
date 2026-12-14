# 0011. Várias pessoas no mesmo Larnape

- Status: aceito
- Data: 14/12/2026

## Contexto

Na Fase 1, o banco guardava um único perfil (`user_profile` com `id = 1`). Depois da validação, o pedido foi que o onboarding fique disponível para toda pessoa nova. Com o acesso pelo celular planejado (Fase 2B), mais de uma pessoa pode abrir o mesmo app.

## Decisão

- Nova tabela `person` (migração `0002_people.sql`). Configurações, marcos e dias de estudo passam a ter `person_id`, com `ON DELETE CASCADE`.
- O perfil da Fase 1, se existir, vira a pessoa 1 sem perder nada.
- A API descobre quem está estudando pelo cabeçalho `X-Larnape-Person`. Quando há só uma pessoa, o cabeçalho é opcional.
- Rotas novas:
  - `POST /api/people` cria a pessoa com perfil, configurações e marcos numa única transação (substitui `/api/onboarding`);
  - `DELETE /api/people/:id` remove a pessoa e tudo o que é dela.
- O cliente guarda a pessoa escolhida no `localStorage` do aparelho. Assim, o PC e o celular podem abrir pessoas diferentes.
- Tela "Pessoas" (`/pessoas`): aparece quando há mais de uma pessoa e nenhuma escolhida no aparelho. Nela também se adiciona alguém.
- O backup continua sendo o banco inteiro: leva todas as pessoas. Na importação, as chaves estrangeiras só são conferidas no fim da transação.

## Consequências

- **Não há senha entre pessoas.** Quem abre o app vê todas as pessoas daqui, e a tela avisa isso. Se for preciso privacidade entre pessoas, uma opção futura é um PIN por pessoa, pensado junto com o acesso pelo celular (Fase 2B).
- Os testes cobrem: isolamento entre pessoas, cabeçalho ausente ou desconhecido, remoção em cascata, backup com duas pessoas e a migração de um perfil da Fase 1.
- O modo Trabalho (Fase 2B) também vai pertencer a cada pessoa.
