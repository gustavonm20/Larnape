# 0008. ESLint 9 com jsx-a11y, Prettier e TypeScript 6.0

- Status: aceito
- Data: 14/12/2026

## Contexto

A acessibilidade é requisito do briefing, e o `eslint-plugin-jsx-a11y` aponta muitos problemas antes de abrir o navegador. O Biome é mais rápido, mas não tem as mesmas regras de acessibilidade.

## Decisão

- **ESLint 9** com `typescript-eslint`, `eslint-plugin-react-hooks` 7 e `eslint-plugin-jsx-a11y`.
  - O ESLint 10 não é suportado pelo jsx-a11y, por isso o projeto fica no 9.
- **Prettier** para a formatação.
- **TypeScript fixado em `~6.0.3`**, porque o `typescript-eslint` ainda não aceita o 7. O modo é estrito, com `erasableSyntaxOnly` e `verbatimModuleSyntax` (ver ADR 0009).
- `npm run check` roda typecheck, lint, testes e validação de conteúdo.

## Consequências

- O npm marca o ESLint 9 como descontinuado. Isso está em `docs/PENDENCIAS-DE-VERIFICACAO.md` para rever quando o jsx-a11y aceitar o 10.
- As regras do react-hooks 7 (do React Compiler) proíbem ler `ref` durante a renderização e chamar `setState` direto no corpo de um efeito. O código segue essas regras. Para um rascunho que acompanha dados salvos, o padrão usado é "ajustar o estado durante a renderização".
- Variáveis com prefixo `_` podem ficar sem uso (é o jeito comum de descartar campos num objeto).
