# 0022. Modo Trabalho e acesso pelo celular

- Status: aceito
- Data: 22/12/2026

## Decisão

**Modo Trabalho**
- Tabelas próprias (migração 0007), sem escrever nada no motor de estudo.
- O id da anotação é um UUID feito no aparelho. Repetir o envio devolve a mesma anotação, sem duplicar.
- A prioridade do chamado é `impacto + urgência − 1`, de 1 (crítica) a 5 (planejada).
- Excluir manda para a lixeira por 30 dias, e o ramo volta inteiro.
- O app não envia nada para fora: um teste confere todas as requisições. O chamado sai como texto para copiar.

**Celular**
- O acesso é por `tailscale serve`, que repassa HTTPS só entre os aparelhos da pessoa. O servidor continua só em 127.0.0.1. Nunca usar `tailscale funnel`, que publica na internet.
- Quem chega pelo proxy precisa de um aparelho pareado (migração 0008): código de 6 números, válido por 10 minutos, 5 tentativas e um uso. O celular recebe um cookie `HttpOnly`, `Secure` e `SameSite=Strict`, e o banco guarda só o hash dele.
- Gerar código, listar e desparear aparelhos, mexer no backup e remover uma pessoa: só no computador.
- A API só atende a página do próprio Larnape: o pedido local precisa vir para `localhost`, `127.0.0.1` ou `[::1]`, e uma mudança não pode vir de outro site. Sem isso, um site aberto no computador poderia ler tudo.
- Os aparelhos pareados não entram no backup nem vêm de um. O backup "sem o modo Trabalho" diz o que deixou de fora, e importá-lo mantém as anotações e os chamados que já estão ali. O mesmo vale para um backup de antes do modo Trabalho.

**Dois aparelhos na mesma anotação**
- O formulário manda só o que mudou, com o valor de onde partiu. Se outro aparelho mudou o mesmo campo, o servidor responde 409 e a tela mostra as duas versões.
- O que foi digitado nunca é trocado sozinho (`client/src/features/work/useDraft.ts`).

**Sem o computador**
- O service worker guarda só o app (página, código, estilos, fontes e ícones). Nada da API fica guardado.
- Toda nota rápida entra primeiro numa fila no aparelho e vai sozinha quando o computador responde. A cópia só é apagada depois da confirmação. Uma nota recusada fica na tela com o motivo.
- O envio acontece com o app aberto, e não em segundo plano.

## Consequências

- O computador precisa estar ligado com o Larnape aberto.
- Quem usa o computador continua vendo os dados de todos, como já era (ADR 0011).
- O navegador embutido no Claude não aceita service worker: a lógica é testada em `client/src/lib/sw.node.test.ts`, e a prova final é num celular de verdade.
