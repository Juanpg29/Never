---
name: beard-generation
description: "Beard Generation para las personas de juego/. Úsala para barba pintada, a trozos o demasiado dura."
---

# Beard Generation

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- La barba crece hacia abajo y al centro, con remolinos en el cuello.
- La barba de dos días es sombra y puntos, no geometría.
- La densidad baja en mejilla y bajo el labio.

## Instrucciones

- Hasta 3 mm usa solo textura; a partir de ahí, tarjetas cortas encima.
- El color de la barba suele ser algo más claro o rojizo que el pelo.

## Procedimiento

1. Ajusta `barba` (sombra) y `barba_largo` (cm).
2. Mira a contraluz.
3. Comprueba que los labios quedan libres.

## Herramientas

- piel.py `cejas_y_vello`
- pelo.py `cabello`

## Ejemplo

Bruno: `barba .85, barba_largo .75`.

## Referencias técnicas

- HUMAN_REALITY_BRAIN/HAIR_TECHNOLOGY.md

## Prueba de validación

```bash
cd juego && node pruebas/escena.mjs
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
