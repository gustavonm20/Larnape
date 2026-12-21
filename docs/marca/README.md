# Marca do Larnape

Logo "Page-Step": um livro aberto cujas páginas viram uma escada, e a última página se solta e sobe. As decisões estão no [ADR 0018](../adr/0018-marca-page-step.md). A folha da marca, com todas as versões, os tamanhos pequenos e a construção, é o [`index.html`](index.html) desta pasta: abra direto no navegador.

## Arquivos

| Arquivo | Para quê |
|---|---|
| `larnape-logo.svg` | O logo principal: 1:1, em cores, sobre o papel |
| `larnape-logo-mono.svg` | 1:1 em uma cor: tinta sobre papel |
| `larnape-logo-reversed.svg` | 1:1 em uma cor: papel sobre tinta |
| `larnape-logo-dark.svg` | 1:1 em cores sobre fundo escuro |
| `larnape-lockup.svg` | Assinatura horizontal em cores, sem fundo, com área de respiro |
| `larnape-lockup-mono.svg` | Assinatura em tinta, sem fundo |
| `larnape-lockup-white.svg` | Assinatura em papel, sem fundo (para fundos escuros) |
| `larnape-symbol.svg` | O símbolo sozinho, sem fundo |
| `larnape-icon.svg` | Ícone de app: o símbolo num quadrado de papel com cantos arredondados |
| `larnape-favicon.svg` | Favicon de 16 a 32 px, desenhado para pixels; segue o modo claro ou escuro |

## Cores

| Cor | Hex | Uso |
|---|---|---|
| Tinta | `#0F1B33` | Lombada, primeira página e nome |
| Azul | `#2E6BFF` | Segunda página |
| Âmbar | `#FFAE34` | Só a página que se solta |
| Papel | `#F7F4EE` | Fundo |

## Regras rápidas

- Não mude cores, proporções nem a posição do símbolo em relação ao nome.
- O âmbar é só da página que se solta.
- Sem sombra, contorno, degradê ou efeito 3D.
- Abaixo de 48 px, use o símbolo sem o nome. Abaixo de 32 px, use o favicon.

## Como mudar

Os arquivos desta pasta são gerados. Não edite os SVGs à mão: mude os números em `scripts/logo/spec.ts` e rode:

```powershell
npm run logo:build
```

O teste `scripts/logo/logo.test.ts` (dentro de `npm run check`) falha se os arquivos daqui não baterem com o gerador.
