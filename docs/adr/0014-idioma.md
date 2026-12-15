# 0014. O app inteiro em português ou em inglês

- Status: aceito
- Data: 15/12/2026

## Contexto

O pedido foi poder trocar o idioma completo para inglês. Isso é diferente da trilha de inglês, que continua sendo um conteúdo de estudo. Os textos estavam espalhados pelos componentes, pelos rótulos do domínio, pelas mensagens de validação e pelo conteúdo em YAML.

## Decisão

- **Idioma por pessoa:** `settings.language` (`pt-BR` ou `en`), na migração 0003. Antes de a pessoa existir (no onboarding), vale a escolha guardada no aparelho.
- **O texto em português é a chave:** `t('Continuar')` mostra "Continuar" em português e a entrada do dicionário em inglês (`client/src/i18n/en.ts`).
  - Os `{marcadores}` são preenchidos por `t(chave, valores)`.
  - Textos que vivem em dados (menus, passos, rótulos) são marcados com `msg('...')` e traduzidos ao aparecer.
- **O domínio não monta frases prontas.** As notas do plano, os motivos das prioridades e as linhas pessoais das temporadas são `Text` (`shared/i18n/text.ts`): uma chave com parâmetros, inclusive listas ("A, B e C" / "A, B and C"). O Diretor devolve códigos com valores.
- **Datas** com `formatDate(data, precisão, idioma)`. Em inglês, o formato é dia-mês-ano (en-GB), para ler as datas do mesmo jeito que no Brasil.
- **Validação:** as mensagens próprias são chaves traduzidas na tela, e as mensagens padrão do Zod trocam de idioma com `setupValidationLanguage`.
- **Garantia por teste:** `client/src/i18n/coverage.node.test.ts` junta todas as chaves e falha se alguma não tiver tradução ou se uma tradução perder um marcador. As chaves vêm do código, dos rótulos, dos schemas, da API, do plano gerado para vários perfis e de todo o `content/*.yaml`.
- O onboarding tem um seletor "Português | English" em todos os passos. Em Configurações, o idioma fica em "Idioma e aparência" e muda na hora.

## Consequências

- Conteúdo novo (Fase 3) precisa de tradução no mesmo commit, ou o `check` falha.
- Um texto corrigido em português vira uma chave nova: a tradução antiga deixa de ser usada e o teste aponta a falta.
- O servidor continua em português. As mensagens de erro da API chegam como chaves e a tela as traduz.
- O dicionário inglês foi escrito pelo Claude e precisa de revisão humana (pendências).
- O dicionário entra no pacote (cerca de 60 kB a mais). Carregar sob demanda fica para a Fase 7.
