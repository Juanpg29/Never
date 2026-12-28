#!/bin/sh
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null || { echo "Primero instale Node.js desde https://nodejs.org"; read -r _; exit 1; }
(sleep 1; open -a "Google Chrome" http://localhost:3100 || open http://localhost:3100) &
node servidor.js
