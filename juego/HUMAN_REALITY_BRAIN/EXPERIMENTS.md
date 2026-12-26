# Experimentos

Formato: hipótesis, prueba y resultado medido. Los fallidos están en `FAILED_EXPERIMENTS.md`.

| Hipótesis | Prueba | Resultado |
|---|---|---|
| Las 53 expresiones caben en el procesador si solo se guardan los vértices que se mueven | `Humano.deformar()` en navegador | Alrededor de 1 ms por cara de cerca en esta máquina; a más de 7 m no se calcula |
| Un cuerpo con piel, ropa y pelo cabe en pocas llamadas | Contador del motor en el laboratorio | 5 llamadas y entre 68 000 y 79 000 triángulos en primer plano, sombra incluida |
| Tela simulada una vez es mejor que tela en tiempo real en un teléfono | Simulación en Blender, resultado horneado | Pliegues sin coste por cuadro; no reacciona al gesto, solo al hueso |
| Una fábrica repetible evita editar mallas a mano | `persona.py` con la misma ficha dos veces | Misma semilla, misma persona. Entre 2 y 4 minutos según la prenda |
| KTX2 reduce la memoria frente a WebP | Peso de archivos y memoria estimada | Unos 2 MB por persona en calidad media y 8 MB en alta |
| Los vecinos hacen creíble la zona sin entorpecer el combate | Caso H2 de `pruebas/escena.mjs` | Saludan, se refugian y detienen el disparo sin recibir daño |
