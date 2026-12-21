# 0018. Marca: Page-Step

- Status: aceito. Aplicado no app pelo ADR 0019.
- Data: 16/12/2026

## Contexto

Você pediu um logo com um briefing preciso. O conceito é "Page-Step": um livro aberto cujas páginas viram uma escada, e a página de cima se solta e sobe. A lombada é uma barra horizontal grossa e arredondada. Acima dela ficam três planos inclinados 12° para a direita, com alturas na razão 1 : 1,6 : 2,4. Cada página mostra a borda da folha. A página mais alta gira mais 25° e tem o canto dobrado em ponta. O espaço entre a lombada e a primeira página desenha um "L". As cores são exatas: tinta `#0F1B33`, azul `#2E6BFF`, âmbar `#FFAE34` e papel `#F7F4EE`. O nome vai em minúsculas, numa sans geométrica de peso médio com espaçamento de −2%, o "l" um pouco mais alto e o "a" com um canto chanfrado.

Hoje a marca do app é a do ADR 0017: "larnape" em Unbounded, ao lado de uma pequena tela com barras de cor.

## Decisão

**Tudo sai de um gerador.** `scripts/logo/` desenha a marca com geometria exata (ângulos, razões, círculos e hastes) e grava os SVGs em `docs/marca/` com `npm run logo:build`. Os números ficam em `scripts/logo/spec.ts`. Um teste confere que os arquivos de `docs/marca/` batem com o gerador, que só as quatro cores aparecem e que as razões e os ângulos estão certos.

**Símbolo.** Onde o briefing deixava espaço, as escolhas foram estas:
- **O "L":** a primeira página nasce da lombada, na mesma tinta. O vão em volta da segunda página sobe entre as duas páginas e corre pela lombada: é o "L" em espaço negativo.
- **"Gira mais 25°":** a página inclina mais 25° (37° no total) e mantém o topo e a base na horizontal. É assim que uma página presa na lombada aparece numa isometria leve. Também deixa o vão limpo e a página chega mais alto. Girar a página inteira fazia ela cair para a direita e formar um "✓" com a página azul.
- **Peso igual:** inclinar mais deixa a página mais fina. Por isso a página âmbar é um pouco mais larga (× cos 12° / cos 37°) e tem o mesmo peso das outras.
- **Se solta:** a página âmbar flutua o dobro do vão acima da lombada.
- **A ponta:** o canto de cima à esquerda se dobra para trás e o da direita vira a ponta, para cima e para a direita, como um avião de papel.
- **Borda da folha:** uma tira fina no topo de cada página, separada por um fio. Na página âmbar, a tira acompanha a dobra.

**Nome.** As letras são desenhadas, não vêm de uma fonte instalada. Poppins e Gilroy foram só referência de estilo, e nenhum contorno foi copiado.
- Altura de x 100, hastes de 17,5 (peso médio) e curvas com correção óptica.
- O "l" tem 1,46 altura de x, com o topo cortado na diagonal, como um marcador de página.
- O "a" tem um só andar, com o canto de cima da haste chanfrado a 45°, como a orelha de uma página.
- Espaçamento óptico com −2% de *tracking*. O "rn" tem espaço suficiente para não virar "m" (o mesmo problema da marca antiga, ADR 0017).

**Assinatura.** O símbolo à esquerda tem duas alturas de x, com a base da lombada na linha de base. O nome fica a um terço de altura de x de distância.

**Arquivos** (`docs/marca/`):
- logo 1:1 em cores, em uma cor, invertido e escuro;
- assinatura horizontal sem fundo (cores, tinta e papel);
- símbolo;
- ícone de app;
- favicon;
- folha da marca (`index.html`), com a construção.

**Tamanhos pequenos.** O favicon tem um desenho próprio, sem as bordas das folhas, com vãos de 1 px e a lombada com 2 px exatos a 16 px. Ele não tem fundo e segue o modo do sistema: no modo escuro, a tinta vira papel.

## Consequências

- **Aplicado no app** (ADR 0019): o `Wordmark` desenha o logo a partir do gerador e o `client/public/favicon.svg` é o favicon daqui. O app inteiro passou para as cores do logo.
- Para os navegadores que não aceitam favicon em SVG, faltam versões em PNG. Elas podem ser geradas quando a marca for aplicada.
- Mudar a marca é mudar `spec.ts` e rodar `npm run logo:build`. O teste falha se alguém editar um SVG à mão.
