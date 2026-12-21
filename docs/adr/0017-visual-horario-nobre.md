# 0017. Visual: horário nobre

- Status: aceito (substitui o ADR 0015, "o quadro de produção"). As cores da moldura e a marca foram atualizadas pelos ADRs 0018 e 0019.
- Data: 16/12/2026

## Contexto

Com o quadro de produção (ADR 0015), o app virou uma sequência de listas de cartolina pastel com títulos em fonte de máquina de escrever. Tudo tinha o mesmo peso e nenhuma tela tinha um ponto de atenção. O usuário achou "muito sem graça e feio" e pediu um visual bonito, com liberdade de direção, sem efeitos pesados.

## Decisão

**Conceito.** "Sua carreira é uma série": o Larnape é o seu canal, a semana é a sua grade de programação e o foco de hoje está "no ar". A linguagem visual vem da TV aberta: barras de cor do sinal de teste, vinhetas de canal e telas de tubo.

**Cor.**
- **Moldura neutra.** A navegação, os botões e as bordas não têm cor própria. No tema escuro, o fundo é azul-noite (`#14162e`) e o botão principal, uma pílula clara. No tema claro, o fundo é cinza-azulado (`#eceef6`) e o botão principal, uma pílula escura.
- **A cor vem do conteúdo.** São oito cores de série tiradas das barras de cor (amarelo, ciano, verde, magenta, azul, coral, laranja, lavanda), sempre com tinta escura por cima e iguais nos dois temas. Como texto sobre o fundo, cada série tem uma versão funda no tema claro.
- **Descartado:** um destaque violeta para os botões. Com ele, o app viraria mais um "fundo escuro com um só destaque vivo".

**Tipos.**
- Unbounded (variável, OFL), larga e arredondada como uma vinheta de canal, para títulos e números grandes.
- Atkinson Hyperlegible Next segue no texto corrido, pela legibilidade.
- JetBrains Mono só em código.
- Sai a Courier Prime.

**Peças.**
- **A tela no ar:** uma tela grande na cor da série, com as linhas finas de uma TV de tubo (um gradiente em CSS, sem imagem). É o elemento ousado da página: o foco de hoje no Início e o card nos Ensaios. Uma por página.
- **A grade da semana:** sete barras de cor, uma por dia, com o foco escrito dentro e um sinal nos dias estudados. Um dia sem estudo aparece como planejado, nunca como falha.
- **A linha do tempo das temporadas:** uma barra por temporada, larga conforme a duração, com uma marca no hoje. Cada temporada guarda a mesma cor no seu cartão.
- **Linhas (`Strip`):** tudo o que tem data ou ordem é uma linha neutra com uma ficha na cor da série, como o número do canal. A ficha contornada guarda a cor cheia para o que importa mais. No celular, o conteúdo da direita desce para baixo do título.
- **Marca:** "larnape" em Unbounded, ao lado de uma pequena tela com as barras de cor. A claquete ganhou listras nas cores das séries.

**Forma e movimento.**
- Cada nível tem o seu arredondamento: tela 28 px, cartão 20, linha 14, ficha 8 e botões em pílula.
- Sem sombras em cartões e sem degradês decorativos.
- Um único movimento automático: as barras da semana sobem quando o Início abre. Com "menos animação", elas já aparecem paradas.

## Consequências

- O contraste é conferido por `tokens.node.test.ts`: texto e bordas nos dois temas, e a tinta (normal e secundária) sobre cada barra. O teste pegou um caso, a tinta secundária sobre o azul (4,48:1), que foi escurecida.
- Fontes: a Unbounded entra só com o pedaço latino (cerca de 51 kB). A Courier Prime saiu do projeto.
- Toda tela nova segue: moldura neutra, cor só no conteúdo, no máximo uma tela por página e alvos de 44 px.
