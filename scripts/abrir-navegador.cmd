@echo off
rem Chamado pelo iniciar-larnape.cmd: espera o servidor local responder e abre o navegador.
rem Tenta por ate 30 segundos. "ping -n 2" e a pausa de 1 segundo mais confiavel do cmd.
set "URL=http://127.0.0.1:%~1"
for /l %%i in (1,1,30) do (
  curl.exe -s -o nul "%URL%/api/health" && (start "" "%URL%" & exit /b 0)
  ping -n 2 127.0.0.1 >nul
)
echo O servidor nao respondeu em 30 segundos. Abra %URL% no navegador.
exit /b 1
