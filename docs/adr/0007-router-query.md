# 0007. React Router e TanStack Query

- Status: aceito
- Data: 14/12/2026

## Contexto

O cliente precisa de rotas com layout comum, de uma tela de erro amigável e de um jeito simples de ler e gravar na API local, mantendo a tela em dia depois de cada gravação.

## Decisão

- **React Router 8** no modo de dados: `createBrowserRouter` com as rotas em `client/src/app/router.tsx` e um `errorElement` (`RouteError`) que evita a tela branca quando algo quebra.
- **TanStack Query 5** para o estado que vem do servidor (`client/src/lib/api.ts`).
  - `staleTime: Infinity` e sem nova busca ao focar a janela: este app é o único que escreve no banco.
  - Cada mutação invalida as consultas que afeta.
- O estado só da tela (rascunhos de formulário, passo do onboarding) fica em `useState`.

## Consequências

- O React Router é o roteador mais comum nas vagas, o que faz do código material de estudo útil.
- Os testes usam `createMemoryRouter` com as mesmas rotas e um `fetch` falso (`client/src/test/render.tsx`).
- A divisão do código por rota (lazy) fica para a Fase 7. Hoje o build gera um arquivo de cerca de 600 kB (185 kB com gzip), aceitável para um app local.
