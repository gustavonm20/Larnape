# 0015. Visual: o quadro de produção (stripboard)

- Status: substituído pelo ADR 0017 em 16/12/2026 (antes: aceito, substituindo a direção "o roteiro encontra o código" do plano §4)
- Data: 15/12/2026

## Contexto

O visual da Fase 1 caía em padrões genéricos de interface gerada:
- fundo quase preto com um único acento âmbar brilhante;
- fonte mono em todos os títulos;
- rótulos em caixa alta acima dos títulos ("INT. SEU ROTEIRO — ATÉ…");
- textos separados por "·";
- o mesmo cartão arredondado com sombra em tudo.

O pedido foi remodelar com criatividade, mas leve: sem 3D nem transições pesadas, rápido no celular.

## Decisão

**Conceito.** O quadro de produção de cinema: tiras de cartolina coloridas, uma por cena, presas num quadro, usado para planejar as filmagens. É exatamente o que o Larnape faz com os episódios.

- **Elemento ousado: a tira** (`client/src/components/ui/Strip.tsx`). Cartolina pastel com tinta escura e uma aba da cor da série. Serve para tudo o que tem data ou ordem: o dia de hoje, a semana, as prioridades, os marcos e as pessoas.
  - Só as prioridades altas ganham a cartolina colorida; as demais ficam em cartolina neutra com a aba colorida.
  - Uma tira ainda não aberta tem borda tracejada.
- **Barra de separação (`DayBreak`)**, a barra escura que separa os dias num quadro real. Aqui separa as temporadas.
- **Cores:**
  - quadro de ardósia azulada no tema escuro (#1d2129) e cinza frio no claro (#e9ebef);
  - as tiras são a mesma cartolina nos dois temas;
  - a ação principal tem a cor de fita crepe (#f0dc9c), a fita usada para rotular coisas no set.
- **Tipografia:**
  - Courier Prime (a fonte feita para roteiros, OFL) só nos títulos de página, como a folha de rosto de um roteiro;
  - Atkinson Hyperlegible Next no resto;
  - JetBrains Mono só em código;
  - nada em caixa alta.
- **Layout:**
  - no computador, um trilho lateral com a fita no item ativo;
  - no celular, uma barra embaixo com Início, Roteiro, Trilha, Ensaios e "Mais", ao alcance do polegar;
  - painéis com borda de 1 px, sem sombra (sombra só em diálogos).
- **Movimento:** um único momento, quando a aba da tira de hoje é desenhada ao abrir a página (só `transform`, 320 ms). O resto só responde ao que a pessoa faz. "Reduzir animações" é respeitado.

## Consequências

- O teste de contraste (`tokens.node.test.ts`) ganhou a tinta sobre cada cartolina, a aba sobre a cartolina e o texto da barra de separação. Os 40 testes passam nos dois temas.
- Todas as páginas foram conferidas em 375 px, inclusive com texto maior, sem rolagem horizontal. Alvos de toque têm pelo menos 44 px.
- Telas novas usam a tira para listas com data ou ordem e evitam cartões repetidos.
