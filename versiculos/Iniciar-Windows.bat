@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Primero instale Node.js desde https://nodejs.org & pause & exit /b)
start "" http://localhost:3100
node servidor.js
pause
