/**
 * The brand sheet (docs/marca/index.html): every version of the logo, the small
 * sizes in real pixels, the colors and the construction. Opens straight from disk.
 */
import { BRAND } from './compose.ts';
import { constructionSvg } from './construction.ts';
import { favicon } from './files.ts';

const dataUri = (svg: string): string => `data:image/svg+xml,${encodeURIComponent(svg)}`;

const SIZES = [256, 128, 64, 48, 32] as const;

export function brandSheet(): string {
  const swatch = (name: string, hex: string, use: string, dark = false) =>
    `<li><span class="chip" style="background:${hex}${dark ? ';color:#F7F4EE' : ''}">${hex}</span><b>${name}</b><span>${use}</span></li>`;
  // The favicon follows the system's light or dark mode; the previews pin each one.
  const light = dataUri(favicon('light'));
  const dark = dataUri(favicon('dark'));
  const pixels = (src: string, size: number, background: string, caption: string) =>
    `<figure><canvas data-src="${src}" data-size="${size}" width="${size}" height="${size}" style="background:${background}"></canvas><figcaption>${caption}</figcaption></figure>`;

  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Larnape · marca</title>
<link rel="icon" type="image/svg+xml" href="larnape-favicon.svg">
<style>
  :root { --ink: ${BRAND.ink}; --blue: ${BRAND.blue}; --amber: ${BRAND.amber}; --paper: ${BRAND.paper}; --line: #e2ddd3; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #fff; color: var(--ink); font: 16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { max-width: 1080px; margin: 0 auto; padding: 40px 24px 80px; }
  header { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--line); }
  header p { margin: 0; max-width: 520px; color: #4a5368; }
  h1 { margin: 0; font-size: 15px; font-weight: 600; color: #4a5368; }
  h2 { margin: 48px 0 6px; font-size: 22px; }
  h2 + p { margin: 0 0 20px; color: #4a5368; max-width: 720px; }
  img, canvas { display: block; }
  .grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
  .tile { border: 1px solid var(--line); border-radius: 16px; overflow: hidden; }
  .tile img { width: 100%; height: auto; }
  .hero { max-width: 560px; }
  .band { border-radius: 16px; padding: 28px; display: flex; align-items: center; justify-content: center; }
  .band img { width: 100%; max-width: 460px; height: auto; }
  .sizes { display: flex; flex-wrap: wrap; align-items: end; gap: 28px; padding: 28px; background: var(--paper); border-radius: 16px; }
  .sizes figure, .pixels figure { margin: 0; }
  figcaption { font-size: 13px; color: #4a5368; margin-top: 8px; }
  .pixels { display: flex; flex-wrap: wrap; gap: 28px; align-items: end; }
  .pixels canvas { width: 192px; height: 192px; image-rendering: pixelated; border: 1px solid var(--line); border-radius: 8px; }
  .tab { display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 10px 10px 0 0; background: #dfe3ea; font-size: 13px; }
  .tab.dark { background: #2b2f38; color: #e8e8e8; }
  .colors { list-style: none; padding: 0; margin: 0; display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
  .colors li { display: grid; gap: 2px; }
  .chip { display: flex; align-items: end; height: 96px; padding: 10px; border-radius: 12px; border: 1px solid var(--line); font: 600 14px ui-monospace, monospace; color: var(--ink); }
  .colors span:last-child { font-size: 14px; color: #4a5368; }
  .construction { border: 1px solid var(--line); border-radius: 16px; overflow-x: auto; }
  .construction svg { display: block; width: 100%; min-width: 720px; height: auto; }
  ul.rules { padding-left: 20px; max-width: 760px; }
  ul.rules li { margin: 4px 0; }
</style>
</head>
<body>
<main>
  <header>
    <div><h1>Marca do Larnape</h1><img src="larnape-lockup.svg" alt="Larnape" height="96"></div>
    <p><b>Page-Step:</b> um livro aberto cujas páginas viram uma escada, e a última página se solta e sobe. Também se lê como gráfico de crescimento e como seta para cima. No espaço entre a lombada e as páginas, um "L".</p>
  </header>

  <h2>Logo</h2>
  <p>A versão principal: símbolo à esquerda, nome à direita, alinhados pela linha de base, sobre o papel.</p>
  <div class="tile hero"><img src="larnape-logo.svg" alt="Logo do Larnape em cores sobre papel"></div>

  <h2>Variações</h2>
  <p>Em uma cor só, a escada continua legível pelos espaços entre as páginas. Sobre fundo escuro, a lombada e o nome passam para o papel; azul e âmbar ficam.</p>
  <div class="grid">
    <div class="tile"><img src="larnape-logo-mono.svg" alt="Logo em uma cor, tinta sobre papel"></div>
    <div class="tile"><img src="larnape-logo-reversed.svg" alt="Logo em uma cor, papel sobre tinta"></div>
    <div class="tile"><img src="larnape-logo-dark.svg" alt="Logo em cores sobre fundo escuro"></div>
  </div>

  <h2>Assinatura horizontal</h2>
  <p>Sem fundo, com área de respiro de meia altura de x em volta. Para páginas, documentos e o cabeçalho do app.</p>
  <div class="grid">
    <div class="band" style="background:var(--paper)"><img src="larnape-lockup.svg" alt="Assinatura em cores"></div>
    <div class="band" style="background:#fff;border:1px solid var(--line)"><img src="larnape-lockup-mono.svg" alt="Assinatura em uma cor"></div>
    <div class="band" style="background:var(--ink)"><img src="larnape-lockup-white.svg" alt="Assinatura em papel sobre tinta"></div>
  </div>

  <h2>Símbolo e ícone</h2>
  <p>O símbolo sozinho, e como ícone de app num quadrado de papel. Até 48 px usa o desenho completo, com as bordas das folhas.</p>
  <div class="sizes">
    ${SIZES.map((s) => `<figure><img src="larnape-icon.svg" width="${s}" height="${s}" alt="Ícone ${s} px"><figcaption>${s} px</figcaption></figure>`).join('\n    ')}
    <figure><img src="larnape-symbol.svg" width="160" height="160" alt="Símbolo sem fundo"><figcaption>sem fundo</figcaption></figure>
  </div>

  <h2>Tamanhos pequenos</h2>
  <p>Para 16 a 32 px, o símbolo tem um desenho próprio, mais encorpado: sem as bordas das folhas, com espaços maiores e lombada mais grossa. O favicon não tem fundo e segue o modo do sistema: no modo escuro, a tinta vira papel. Abaixo, em tamanho real numa aba de navegador e ampliado pixel a pixel.</p>
  <div class="pixels">
    <figure><span class="tab"><img src="${light}" width="16" height="16" alt="">Larnape</span><figcaption>aba clara, 16 px</figcaption></figure>
    <figure><span class="tab dark"><img src="${dark}" width="16" height="16" alt="">Larnape</span><figcaption>aba escura, 16 px</figcaption></figure>
    ${pixels(light, 16, '#fff', '16 px, ampliado')}
    ${pixels(dark, 16, '#2b2f38', '16 px no escuro, ampliado')}
    ${pixels(light, 32, '#fff', '32 px, ampliado')}
  </div>

  <h2>Cores</h2>
  <p>O calor sobe com a altura: a tinta na base, o azul no meio e o âmbar só na página que se solta.</p>
  <ul class="colors">
    ${swatch('Tinta', BRAND.ink, 'Lombada, primeira página e nome', true)}
    ${swatch('Azul', BRAND.blue, 'Segunda página')}
    ${swatch('Âmbar', BRAND.amber, 'Só a página que se solta')}
    ${swatch('Papel', BRAND.paper, 'Fundo')}
  </ul>

  <h2>Construção</h2>
  <p>Tudo sai de uma grade. As páginas inclinam 12° e têm alturas na razão 1 : 1,6 : 2,4. A última gira mais 25° sobre a lombada, se solta e tem o canto dobrado em ponta. O espaço entre a lombada e as páginas desenha um "L".</p>
  <div class="construction">${constructionSvg()}</div>

  <h2>Uso</h2>
  <ul class="rules">
    <li>Não mude as cores, as proporções nem a posição do símbolo em relação ao nome.</li>
    <li>O âmbar é só da página que se solta. Não use o âmbar no nome.</li>
    <li>Sem sombra, contorno, degradê ou efeito 3D.</li>
    <li>Abaixo de 48 px, use o símbolo sem o nome; abaixo de 32 px, o favicon.</li>
    <li>Os arquivos são gerados por <code>npm run logo:build</code> a partir de <code>scripts/logo/spec.ts</code>. Mude os números lá, não à mão nos SVGs.</li>
  </ul>
</main>
<script>
  // Draws each small icon at its real pixel size, then the page enlarges the pixels.
  for (const canvas of document.querySelectorAll('canvas[data-src]')) {
    const size = Number(canvas.dataset.size);
    const image = new Image();
    image.onload = () => canvas.getContext('2d').drawImage(image, 0, 0, size, size);
    image.src = canvas.dataset.src;
  }
</script>
</body>
</html>
`;
}
