---
name: character-modeling
description: "Character Modeling para las personas de juego/. Úsala para construir un personaje entero desde una descripción."
---

# Character Modeling

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- La silueta se lee antes que el detalle.
- Cuerpo, cara, manos y ropa deben compartir esqueleto y escala.
- Lo que tapa la ropa no se dibuja.

## Instrucciones

- Escribe primero la descripción en una frase; cada decisión de la ficha debe apoyarla.
- Un accesorio con historia vale más que tres genéricos.

## Procedimiento

1. Copia la ficha más parecida.
2. Cambia semilla, medidas, ropa y paleta.
3. Fábrica → empaquetar → laboratorio → crítico.

## Herramientas

- `persona.py`
- `empaquetar.mjs`
- `estudio.js`

## Ejemplo

Noa: fotógrafa de 29 años, pecas, melena rojiza, chaqueta de cuero y pañuelo.

## Referencias técnicas

- HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md

## Prueba de validación

```bash
cd juego && node --test pruebas/humanos.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
