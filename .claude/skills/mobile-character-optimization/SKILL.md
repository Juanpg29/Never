---
name: mobile-character-optimization
description: "Mobile Character Optimization para las personas de juego/. Úsala para bajar costo sin quitar funciones."
---

# Mobile Character Optimization

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- En GPU de teléfono cuesta más el sombreado que los vértices.
- Cada llamada y cada textura cuentan; tres por persona es el tope.

## Instrucciones

- Mide antes y después; no declares FPS de teléfono sin teléfono.
- No quites funciones para ganar rendimiento.

## Procedimiento

1. Mide triángulos, llamadas, MB y ms de cara.
2. Cambia una cosa.
3. Apunta en MOBILE_BENCHMARKS.

## Herramientas

- `bancos/`
- `empaquetar.mjs`
- estudio.js `datos`

## Ejemplo

Malla de Bruno: 1,1 MB en bruto, 590 KB comprimida.

## Referencias técnicas

- Arm GPU Best Practices: https://developer.arm.com/documentation/101897/latest/

## Prueba de validación

```bash
cd juego && node --test pruebas/humanos.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
