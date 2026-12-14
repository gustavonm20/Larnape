# 0005. Terminal simulado, sem processo real

- Status: aceito
- Data: 14/12/2026

## Contexto

O app vai ensinar Bash, Git, PowerShell e comandos de rede. Executar comandos de verdade a partir de um app web local abriria espaço para estragos na sua máquina, mesmo por engano.

## Decisão

- O Larnape **nunca executa comandos reais**. O terminal da Fase 4 é um interpretador simulado sobre um sistema de arquivos virtual em memória. `ipconfig`, `ping` e `Test-Connection` também são simulados.
- `child_process` é proibido pela regra `no-restricted-imports` do ESLint em `client/`, `server/` e `shared/`.
- O teste `server/security.test.ts` varre o código e falha se encontrar `child_process` ou `process.binding`.
- Quando um exercício pedir algo real (por exemplo, o checklist de rede em PowerShell), o app mostra o comando e você roda no seu terminal.

## Consequências

- O simulador cobre só os comandos e saídas que o conteúdo usa. Comportamentos raros dos comandos reais podem faltar.
- Scripts de manutenção fora do app (como o `.cmd` de inicialização) não fazem parte desta regra, mas seguem o protocolo §11.
