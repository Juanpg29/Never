"""Comprueba que cada skill y cada agente está completo y que las rutas que citan existen."""
import os, re, sys
J = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..')); R = os.path.dirname(J); C = os.path.join(R, '.claude'); mal = []
PARTES = ['## Conocimientos', '## Instrucciones', '## Procedimiento', '## Herramientas', '## Ejemplo', '## Referencias técnicas', '## Prueba de validación']
from skills_a import A; from skills_b import B; NUESTRAS = [x[0] for x in A + B]
def existe(p): return any(os.path.exists(os.path.join(b, p)) for b in (R, J, J + '/web/js', J + '/web/js/escena', J + '/web/js/nucleo', J + '/herramientas/humanos'))
for n in NUESTRAS:
    f = f'{C}/skills/{n}/SKILL.md'; s = open(f).read() if os.path.exists(f) else ''
    if not re.match(r'---\nname: ' + n + r'\ndescription: ".{40,}"\n---\n', s): mal.append((n, 'cabecera'))
    for p in PARTES:
        q = s.split(p + '\n')[1].split('\n## ')[0].strip() if p + '\n' in s else ''
        if len(q) < 12: mal.append((n, p))
    for p in re.findall(r'(?<![\w/:.-])((?:[\w.]+/)*[\w]+\.(?:py|mjs|js|md))\b', s):
        if p != 'three.js' and not existe(p): mal.append((n, 'no existe ' + p))
ag = [f for f in os.listdir(C + '/agents')]
for f in ag:
    s = open(f'{C}/agents/{f}').read()
    for k in re.findall(r'\.claude/skills/([\w-]+)/', s):
        if k not in NUESTRAS: mal.append((f, 'skill ' + k))
    if not all(p in s for p in ('## Misión', '## Reglas', '## Entrega')): mal.append((f, 'partes'))
print(len(NUESTRAS), 'skills y', len(ag), 'agentes;', len(mal), 'fallos'); [print(' ', *m) for m in mal]; sys.exit(bool(mal) or len(NUESTRAS) < 40 or len(ag) < 15)
