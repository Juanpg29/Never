---
name: cinematic-lighting
description: "Cinematic Lighting para las personas de juego/. Úsala para la persona no se despega del fondo."
---

# Cinematic Lighting

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- Luz principal a 30-45° de la cara, relleno más débil y contraluz.
- El contraste cara-fondo guía la mirada.

## Instrucciones

- En partida manda la luz del mundo; el laboratorio la reproduce sin trucos.

## Procedimiento

1. Prueba las 9 luces del laboratorio.
2. Guarda capturas con la misma cámara.

## Herramientas

- estudio.js LUCES

## Ejemplo

`dura`: sol 5,2 y ambiente .45 para revelar volumen.

## Referencias técnicas

- HUMAN_REALITY_BRAIN/LIGHTING_RESEARCH.md

## Prueba de validación

```bash
cd juego && node pruebas/escena.mjs
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
