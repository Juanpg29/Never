@echo off
rem Inicia ATLAS QUANT en Windows. La primera vez descarga Python y las bibliotecas.
cd /d "%~dp0"
set "PATH=%USERPROFILE%\.local\bin;%PATH%"
set "ATLAS_OPEN=1"
if not defined ATLAS_DATA_DIR set "ATLAS_DATA_DIR=%USERPROFILE%\AtlasQuant"
if not exist "%ATLAS_DATA_DIR%" mkdir "%ATLAS_DATA_DIR%"
where uv >nul 2>nul
if errorlevel 1 (
  echo Instalando uv, el gestor de Python de Astral...
  powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://astral.sh/uv/install.ps1 | iex"
)
if not exist .venv\Scripts\python.exe uv venv --python 3.13 .venv || goto error
echo Preparando bibliotecas. La primera vez tarda unos minutos...
uv pip install -q --python .venv\Scripts\python.exe -r backend\requirements.txt || goto error
echo ATLAS QUANT: http://127.0.0.1:8000   Deje esta ventana abierta. Para salir, cierrela.
cd backend
..\.venv\Scripts\python.exe -m atlas
:error
echo.
echo ATLAS se detuvo. Si hay un error arriba, copie el texto.
pause
