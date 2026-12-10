@echo off
chcp 65001 >nul
REM ================================================================
REM  Sauvegarde AStore vers GitHub : backend Laravel + frontend Next.js
REM  Double-cliquez ce fichier, ou planifiez-le chaque soir.
REM  Les fichiers .env (clés secrètes) ne sont JAMAIS envoyés.
REM ================================================================
setlocal
set MESSAGE=Sauvegarde du %date% %time:~0,5%

for %%P in ("B:\laravel\astore-api" "B:\online-sales-platform") do (
  echo.
  echo === %%~P ===
  pushd %%~P
  git add -A
  git diff --cached --quiet && (echo Rien de nouveau.) || git commit -m "%MESSAGE%"
  git push
  if errorlevel 1 echo !!! L'envoi vers GitHub a echoue pour %%~P : verifiez Internet.
  popd
)
echo.
echo Termine.
pause
