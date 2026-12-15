# Larnape

*Sua carreira é uma série. Aprenda para subir, um episódio por vez.*

[Read in English](README.md)

O Larnape é um app de estudo em formato de série que roda só no seu computador. Ele transforma o plano de carreira 2027 (do estágio à efetivação ou à primeira vaga júnior) em temporadas, episódios e marcos.

> **Situação:** a Fase 1 (fundação) está pronta: onboarding, o calendário gerado ("Seu roteiro"), configurações, backup e o styleguide. O motor de aprendizagem chega na Fase 2. Veja [docs/PROGRESSO.md](docs/PROGRESSO.md).

## Privacidade e segurança

- O servidor só escuta em **127.0.0.1**. Ninguém na sua rede consegue acessar.
- Sem conta, sem telemetria e sem nuvem. Seus dados ficam em `data/larnape.db` (SQLite), fora do git.
- O app **nunca executa comandos reais** no seu computador. Uma regra do lint e um teste proíbem `child_process` (ver [ADR 0005](docs/adr/0005-terminal-simulado.md)).
- O único conteúdo de terceiros que a CSP permite são vídeos do YouTube no modo de privacidade (`youtube-nocookie`).

## O que você precisa

- Windows 10 ou 11.
- [Node.js](https://nodejs.org) 24 ou mais novo. O projeto foi feito e testado no Node 26 LTS.
- Nenhum compilador: o SQLite já vem dentro do Node.

## Como abrir

**Do jeito fácil:** dê dois cliques em `iniciar-larnape.cmd`.
- Na primeira vez, ele instala as dependências (leva alguns minutos).
- Toda vez, ele gera a interface, sobe o servidor e abre `http://127.0.0.1:3717` no navegador.
- Para desligar, feche a janela preta.

**Pelo terminal**, na pasta do projeto:

```powershell
npm install
```

```powershell
npm run build
```

```powershell
npm start
```

Depois abra http://127.0.0.1:3717.

## Primeiro uso

1. O app abre no **onboarding**, igual para qualquer pessoa e em branco: quem é você (estudos e trabalho), para onde você quer ir (objetivo, interesses e prazo), seu ponto de partida, do seu jeito (como você aprende e o que ajuda, como texto maior ou sem sons), seu tempo e a prévia do seu roteiro. Só aparecem as perguntas que valem para você. Leva poucos minutos e dá para fazer só com o teclado: Tab para andar, Enter para avançar. Se o servidor cair no meio, as respostas ficam guardadas no aparelho.
2. O app inteiro funciona em português ou em inglês: escolha no próprio onboarding (botões "Português | English") ou depois em Configurações → Idioma e aparência.
3. Mais de uma pessoa pode usar o mesmo Larnape: em **Pessoas** (o ícone no topo) você troca de pessoa ou adiciona alguém. Não há senha entre pessoas.
2. Ao confirmar, você vai para **Seu roteiro**, com as temporadas e os marcos com data, fonte e status. Cada marco pode ser editado ou marcado como feito.
3. Em **Configurações** você muda o perfil, o ritmo da semana, as folgas, os períodos de prova, o tema, o som e faz o backup.
4. Aperte `?` em qualquer tela para ver os atalhos.

## Backup

Em Configurações → Backup:
- **Exportar** baixa um arquivo JSON com tudo o que você preencheu.
- **Importar** substitui os dados atuais pelos do arquivo, depois de uma confirmação.

O conteúdo (temporadas e regras dos marcos) vem do projeto, não do backup.

## Scripts

| Script | O que faz |
|---|---|
| `npm run dev` | API na porta 3717 e Vite na 5717, com recarga. Abra http://127.0.0.1:5717. |
| `npm run build` | Gera a interface em `dist/`. |
| `npm start` | Serve o app compilado e a API em http://127.0.0.1:3717. |
| `npm run check` | Typecheck, lint, testes e validação do conteúdo. |
| `npm test` | Só os testes (Vitest). |
| `npm run content:validate` | Valida os YAML de `content/` com os schemas Zod. |

As portas e a pasta de dados mudam num arquivo `.env`; veja o [.env.example](.env.example).

## Tecnologias

Node 26 rodando TypeScript direto (*type stripping*) · Hono · `node:sqlite` com Drizzle · Zod · React 19 · React Router · TanStack Query · Radix UI · Tailwind CSS 4 · Vite · Vitest e Testing Library · ESLint com jsx-a11y · Prettier.

O porquê de cada escolha está em [docs/adr](docs/adr).

## Pastas

```
client/     interface em React (Vite)
server/     API local (Hono), banco e migrações
shared/     regras puras e schemas Zod usados pelos dois lados
content/    temporadas e marcos em YAML, validados ao iniciar
docs/       plano, progresso, pendências de verificação e ADRs
```

## Documentos

- [docs/plano-fase-0.md](docs/plano-fase-0.md): o plano aprovado, com o aceite de cada fase.
- [docs/PROGRESSO.md](docs/PROGRESSO.md): onde o projeto está.
- [docs/PENDENCIAS-DE-VERIFICACAO.md](docs/PENDENCIAS-DE-VERIFICACAO.md): datas, links e dados que ainda precisam ser conferidos.
- [docs/adr](docs/adr): decisões de arquitetura.

## Fontes

Atkinson Hyperlegible Next e JetBrains Mono, as duas com licença SIL Open Font License 1.1, empacotadas localmente via `@fontsource`.
