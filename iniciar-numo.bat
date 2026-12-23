@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Numo - servidor local

rem Numo rodando 100%% neste computador, sem internet.
rem Se ja estiver rodando, so abre o navegador.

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
  echo O Numo ja esta rodando. Abrindo o navegador...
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

if not exist .next\BUILD_ID (
  echo Preparando o Numo pela primeira vez ^(build^)...
  call npm run build
  if errorlevel 1 (
    echo.
    echo A preparacao falhou. Confira a mensagem acima.
    pause
    exit /b 1
  )
)

echo.
echo Iniciando o Numo em http://localhost:3000
echo Deixe esta janela aberta enquanto usar o caixa.
echo Para encerrar, feche esta janela ou aperte Ctrl+C.
echo.
start "" /min powershell -NoProfile -Command "Start-Sleep -Seconds 3; Start-Process http://localhost:3000"
call npm run start:local
pause
