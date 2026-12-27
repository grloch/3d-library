@echo off
rem Modo de desenvolvimento: editar o codigo atualiza ou reinicia o app sozinho.
cd /d "%~dp0"
set "YARN=node .yarn\releases\yarn-4.19.0.cjs"
where node >nul 2>nul
if errorlevel 1 (
  echo Falta o Node.js 22.12 ou mais novo: https://nodejs.org
  pause
  exit /b 1
)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a*100+b<2212?1:0)"
if errorlevel 1 echo Aviso: o Node.js instalado e antigo. Se algo falhar, instale o 22.12 ou mais novo: https://nodejs.org
if not exist "node_modules\.yarn-state.yml" (
  call %YARN% install
  if errorlevel 1 goto erro
)
call %YARN% dev
if errorlevel 1 goto erro
exit /b 0

:erro
echo.
echo Nao deu certo. A mensagem do erro esta acima.
pause
exit /b 1
