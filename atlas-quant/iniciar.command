#!/bin/bash
# Inicia ATLAS QUANT en Mac o Linux. La primera vez descarga Python y las bibliotecas.
set -e
cd "$(dirname "$0")"
export PATH="$HOME/.local/bin:$PATH" ATLAS_OPEN=1 ATLAS_DATA_DIR="${ATLAS_DATA_DIR:-$HOME/AtlasQuant}"
mkdir -p "$ATLAS_DATA_DIR"
if ! command -v uv >/dev/null; then
  echo "Instalando uv (gestor de Python de Astral)..."
  curl -LsSf https://astral.sh/uv/install.sh | sh
fi
[ -x .venv/bin/python ] || uv venv --python 3.13 .venv
echo "Preparando bibliotecas. La primera vez tarda unos minutos..."
uv pip install -q --python .venv/bin/python -r backend/requirements.txt
echo "ATLAS QUANT: http://127.0.0.1:${ATLAS_PORT:-8000}   Deje esta ventana abierta. Para salir: Control+C"
cd backend
exec ../.venv/bin/python -m atlas
