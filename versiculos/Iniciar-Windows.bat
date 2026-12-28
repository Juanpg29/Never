@echo off
cd /d "%~dp0"
set "NODO=node"
if exist "%~dp0node.exe" set "NODO=%~dp0node.exe"
if "%NODO%"=="node" (
  where node >nul 2>nul
  if errorlevel 1 goto falta
)
set "WEB=http://localhost:3100"
reg query "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe" >nul 2>nul
if errorlevel 1 (start "" "%WEB%") else (start "" chrome "%WEB%")
"%NODO%" servidor.js
pause
exit /b
:falta
echo Primero instale Node.js desde https://nodejs.org
pause
