#!/bin/sh
# Rehace los personajes. Necesita FUENTES (datos de MakeHuman/MPFB) y las texturas de ambientCG; ver HERRAMIENTAS.md
S=${TALLER:-/tmp/claude-0/s/868166394722/scratchpad}; cd "$(dirname "$0")"; export PYTHONPATH=$S/py
for g in "david goliat" "saul soldado_a soldado_b"; do for p in $g; do python3 personajes.py $p > $S/g_$p 2>&1 & done; wait; done; tail -qn 1 $S/g_*
