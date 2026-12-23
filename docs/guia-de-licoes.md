# Guia para escrever lições

Vale para todo arquivo em `content/licoes/`. O modelo é `content/licoes/sql.yaml` (lição
`sql-select-where`): leia antes de escrever. O schema é `lessonSchema`, em
`shared/schemas/content.ts`. Decisão: ADR 0023.

## Para quem

Alguém que trabalha em HelpDesk ou Infra e estuda à noite, cansado, em geral no celular. Outras
pessoas também usam o app: não cite dados de uma pessoa específica. Quem termina a lição tem que
saber **fazer** algo que não sabia.

## Como uma lição ensina

1. **`intro`:** uma situação concreta de trabalho em que aquilo falta. Nada de "nesta lição, vamos".
2. **`content`:** de 8 a 18 blocos. Uma ideia por bloco, frases curtas, exemplo antes da regra.
   Mostre o caso resolvido e depois nomeie o conceito. Traga o engano comum num `warning` e o atalho
   de quem já faz num `tip`.
3. **`check`:** de 2 a 3 por lição, logo depois da ideia que ele confere.
4. **`practice`:** de 7 a 10 exercícios, do fácil ao difícil, com pelo menos 5 tipos diferentes. Os
   dois últimos aplicam a ideia numa situação nova. Pelo menos um `open-answer` com rubrica.
5. **`takeaways`:** 3 ou 4 frases que valem sozinhas. Aparecem no relatório do dia.

## Regras de texto

- Português do Brasil claro, sem jargão sem explicação, sem culpa, sem empolgação vazia. Nada de
  "episódio", "cena", "temporada" ou outros termos de série: é uma **lição**.
- Cada texto em `pt` e `en`. O inglês é natural, não palavra por palavra. Uma string simples vale
  para os dois idiomas (código, nome próprio, frase que já é em inglês).
- Marcação aceita nos textos: `` `código` `` e `**negrito**`. Nada de HTML nem links.
- Não use travessão. Prefira ponto, vírgula ou dois-pontos.
- Nunca invente estatística, preço, data, URL ou citação. Versão de produto só se ela importa e você
  conferiu. Prefira fatos estáveis.
- Rode o que der para rodar (SQL, shell, Git, Python) antes de afirmar a saída de um
  `predict-output`.

## Regras dos exercícios

- Ids em minúsculas com hífen, únicos no projeto todo, começando pelo id da lição.
- Dentro da lição, não escreva `topic`: ele é herdado.
- Uma alternativa certa. As erradas são enganos que gente de verdade comete, e cada uma traz um
  `feedback` que diz por que está errada. A certa não pode ser sempre a mais longa.
- `fill-code` e `type-command`: liste em `accept` todas as formas certas razoáveis, e em `near` os
  erros comuns com o que dizer. Em `type-command`, maiúsculas não contam com `shell: PowerShell` ou
  `shell: SQL`, fora das aspas.
- `parsons`: só uma ordem pode estar certa.
- `find-bug`: um erro só, sutil o bastante para fazer pensar.
- `explanation` ensina de novo com outras palavras; não repete a alternativa.
- Dificuldade de 1 a 5, variada dentro do tema (o nivelamento usa).
- Segurança: ensine a se defender. Nada de passo a passo de ataque.

## Tipos só para inglês

- Bloco `dialogue` (falas `who`, `en`, `pt`) e bloco `vocab` (`term`, `pt`, `example`, `examplePt`):
  o app lê em voz alta.
- `dictation`: `audio` em inglês, a pessoa escreve o que ouviu. Maiúsculas e pontuação não contam;
  contrações alternativas vão em `accept`.
- `build-sentence`: `words` na ordem certa, `extra` com palavras que sobram.
- `multiple-choice` com `audio`: ouça e escolha.
- `fill-code` com `prose: true`: completar frases.

## Ids das lições, na ordem sugerida

| Tema (arquivo) | Lições |
|---|---|
| `sql.yaml` | `sql-select-where`, `sql-ordenar-limitar`, `sql-contar-agrupar`, `sql-join`, `sql-inserir-alterar`, `sql-modelagem` |
| `python.yaml` | `python-variaveis-tipos`, `python-decisoes`, `python-lacos-listas`, `python-funcoes`, `python-dicionarios`, `python-arquivos-erros` |
| `git.yaml` | `git-primeiros-commits`, `git-desfazer`, `git-branches`, `git-github-remoto`, `git-pull-request-conflito` |
| `linux.yaml` | `linux-navegar`, `linux-ler-filtrar`, `linux-permissoes`, `linux-processos-servicos`, `linux-powershell-suporte` |
| `networking.yaml` | `redes-caminho-pacote`, `redes-ip-mascara`, `redes-dns`, `redes-dhcp-gateway`, `redes-diagnostico` |
| `security.yaml` | `seguranca-senhas-mfa`, `seguranca-phishing`, `seguranca-privilegio-minimo`, `seguranca-atualizacao-backup`, `seguranca-incidente` |
| `http.yaml` | `http-pedido-resposta`, `http-metodos-status`, `http-json-api`, `http-autenticacao`, `http-testar-api` |
| `docker-cicd.yaml` | `docker-imagem-container`, `docker-dockerfile`, `docker-volumes-compose`, `cicd-pipeline` |
| `testing.yaml` | `testes-por-que`, `testes-unitario`, `testes-casos-borda`, `testes-logica-passo-a-passo`, `testes-depurar` |
| `cloud.yaml` | `cloud-o-que-e`, `cloud-modelos-servico`, `cloud-regioes-disponibilidade`, `cloud-responsabilidade-custo` |
| `english.yaml` | `ingles-apresentar-se`, `ingles-atender-usuario`, `ingles-pedir-detalhes`, `ingles-explicar-passos`, `ingles-reuniao-status`, `ingles-pedir-ajuda`, `ingles-escrever-chamado`, `ingles-ler-erros`, `ingles-email-profissional`, `ingles-entrevista` |

## Conferir

```powershell
node scripts/validate-content.ts licoes/sql.yaml
```

Mostra só os problemas do arquivo pedido. Sem argumento, confere tudo.
