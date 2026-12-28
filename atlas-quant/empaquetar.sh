#!/bin/bash
# Crea ATLAS-QUANT.zip con la interfaz ya compilada. Uso: bash empaquetar.sh [carpeta de salida]
set -e
cd "$(dirname "$0")"; out="$(cd "${1:-.}" && pwd)"; tmp="$(mktemp -d)"; d="$tmp/ATLAS-QUANT"
(cd frontend && npm run build >/dev/null)
mkdir -p "$d/frontend"; git archive HEAD backend docs README.md iniciar.bat iniciar.command | tar -x -C "$d"
cp -r frontend/dist "$d/frontend/dist"; rm -f "$out/ATLAS-QUANT.zip"
(cd "$tmp" && zip -qr "$out/ATLAS-QUANT.zip" ATLAS-QUANT); rm -rf "$tmp"
