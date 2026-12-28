---
name: character-retopology
description: "Character Retopology para las personas de juego/. Úsala para reducir una malla sin perder forma ni gestos."
---

# Character Retopology

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- La simplificación por cuadráticas conserva silueta si se pesan normales y uv.
- En la cara hay que pesar además cuánto se mueve cada vértice al gesticular.
- Los niveles que comparten vértices ahorran memoria.

## Instrucciones

- Simplifica con meshoptimizer, no con recortes manuales.
- Bloquea labios y párpados mediante el peso de `jawOpen` y `eyeBlink`.

## Procedimiento

1. Ajusta objetivos por parte en empaquetar.mjs.
2. Mira `hablar` en cada nivel.
3. Apunta triángulos en MOBILE_BENCHMARKS.

## Herramientas

- `empaquetar.mjs`
- meshoptimizer (MIT)

## Ejemplo

Cara y boca: 16.271 → 6.551 → 2.031 → 742 triángulos.

## Referencias técnicas

- meshoptimizer: https://github.com/zeux/meshoptimizer
- Garland y Heckbert 1997, quadric error metrics

## Prueba de validación

```bash
cd juego && node --test pruebas/humanos.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
