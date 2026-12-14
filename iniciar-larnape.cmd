@echo off
rem Larnape: abre o app com dois cliques. Roda tudo so neste PC (127.0.0.1).
rem Para desligar, feche esta janela ou aperte Ctrl+C.
setlocal
title Larnape
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo O Node.js nao foi encontrado. Instale o Node LTS e abra este arquivo de novo.
  pause
  exit /b 1
)

rem Porta: 3717, ou LARNAPE_PORT do arquivo .env, se existir.
set "PORT=3717"
if exist ".env" (
  for /f "usebackq eol=# tokens=1,* delims==" %%a in (".env") do (
    if /i "%%a"=="LARNAPE_PORT" set "PORT=%%b"
  )
)

if not exist "node_modules\" (
  echo Instalando as dependencias. So acontece na primeira vez...
  call npm install
  if errorlevel 1 goto :erro
)

rem Gera a interface a cada abertura (leva poucos segundos), para nunca ficar desatualizada.
echo Preparando a interface...
call npm run build --silent -- --logLevel warn
if errorlevel 1 goto :erro

rem Abre o navegador assim que o servidor responder.
start "" /b cmd /c call "%~dp0scripts\abrir-navegador.cmd" %PORT%

echo.
echo Larnape em http://127.0.0.1:%PORT%
echo Para desligar, feche esta janela.
echo.
call npm start --silent
goto :eof

:erro
echo.
echo Algo deu errado. Leia a mensagem acima.
pause
exit /b 1
