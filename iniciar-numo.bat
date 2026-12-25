@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Numo - servidor local

rem Numo rodando 100%% neste computador, sem internet.
rem Se ja estiver rodando, so abre o navegador.
rem Se o codigo mudou desde o ultimo build (ex.: git pull), o atalho
rem prepara a versao nova sozinho antes de subir o servidor.

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo O Node.js nao esta instalado neste computador.
  echo Instale o Node.js 24 LTS em https://nodejs.org e tente de novo.
  echo.
  pause
  exit /b 1
)

for /f "tokens=1 delims=." %%v in ('node -p "process.versions.node"') do set NODE_MAIOR=%%v
if %NODE_MAIOR% LSS 24 (
  echo.
  echo O Numo precisa do Node.js 24 ou mais novo. Versao encontrada:
  node -v
  echo Atualize em https://nodejs.org e tente de novo.
  echo.
  pause
  exit /b 1
)

rem Ja esta rodando? A API do proprio Numo responde em 127.0.0.1:3000
rem (checagem interna; o navegador abre em localhost:3000, o mesmo
rem endereco dos testes, para enxergar os dados antigos do navegador).
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 http://127.0.0.1:3000/api/estado; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }"
if not errorlevel 1 (
  rem Com o servidor no ar nao da para rebuildar por cima. Se houver
  rem atualizacao pendente, avisa para fechar e abrir de novo.
  node scripts\verificar-build.mjs
  if errorlevel 10 (
    echo.
    echo Tem uma atualizacao do Numo pendente, mas o servidor ja esta rodando.
    echo Para aplicar: feche a janela do servidor e abra pelo atalho de novo.
    echo Abrindo o navegador na versao atual por enquanto...
  ) else (
    echo O Numo ja esta rodando. Abrindo o navegador...
  )
  start "" http://localhost:3000
  exit /b 0
)

rem Porta ocupada por outra coisa?
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
if not errorlevel 1 (
  echo.
  echo A porta 3000 ja esta em uso por outro programa.
  echo Feche esse programa e tente de novo, ou peca ajuda para trocar a porta.
  echo.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Instalando as dependencias pela primeira vez...
  call npm install
  if errorlevel 1 (
    echo.
    echo A instalacao falhou. Confira a mensagem acima.
    pause
    exit /b 1
  )
)

rem O codigo mudou desde o ultimo build? 0 = atual, 10 = build,
rem 11 = npm install + build (dependencias mudaram).
node scripts\verificar-build.mjs
set VERIFICACAO=%ERRORLEVEL%

if %VERIFICACAO% EQU 11 (
  echo.
  echo Atualizacao detectada. Instalando as dependencias novas...
  call npm install
  if errorlevel 1 (
    echo.
    echo Nao consegui instalar as dependencias novas.
    echo Se a atualizacao trouxe dependencia nova, ela precisa de internet
    echo uma vez para baixar. Conecte e abra pelo atalho de novo.
    echo O Numo nao foi iniciado para nao subir uma versao quebrada.
    pause
    exit /b 1
  )
)

if %VERIFICACAO% GEQ 10 (
  echo.
  echo Atualizacao detectada, preparando o Numo...
  call npm run build
  if errorlevel 1 (
    echo.
    echo A preparacao da versao nova falhou. Confira a mensagem acima.
    echo O Numo nao foi iniciado. Na proxima abertura ele tenta de novo.
    pause
    exit /b 1
  )
  rem Build deu certo: grava o carimbo para nao rebuildar sem mudanca.
  node scripts\verificar-build.mjs --gravar
  if errorlevel 1 (
    echo Aviso: nao consegui registrar o build. Na proxima abertura
    echo o Numo pode preparar de novo, mas funciona normalmente.
  )
)

if %VERIFICACAO% LSS 10 if %VERIFICACAO% NEQ 0 (
  echo.
  echo Nao consegui verificar se ha atualizacao. Confira a mensagem acima.
  pause
  exit /b 1
)

echo.
echo Iniciando o Numo em http://localhost:3000
echo Deixe esta janela aberta enquanto usar o caixa.
echo Para encerrar, feche esta janela ou aperte Ctrl+C.
echo.
start "" /min powershell -NoProfile -Command "Start-Sleep -Seconds 3; Start-Process http://localhost:3000"
call npm run start:local
pause
