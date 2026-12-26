---
name: autonomous-character-generation
description: "Autonomous Character Generation para las personas de juego/. Úsala para el usuario pide una persona con una descripción."
---

# Autonomous Character Generation

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- Una descripción contiene edad, oficio, complexión y ánimo: cada uno mueve varios parámetros.
- Lo que no se dice se elige con coherencia y se anota.

## Instrucciones

- Lee antes FAILED_EXPERIMENTS y CHARACTER_DATABASE.
- Escribe la ficha, ejecuta los 25 pasos y registra el resultado.

## Procedimiento

1. `node herramientas/humanos/fabrica.mjs --describe "mujer de 45 años, pescadora, fuerte, pelo gris recogido"`.
2. Revisa la ficha generada.
3. Fabrica, captura y evalúa.

## Herramientas

- `herramientas/humanos/fabrica.mjs`
- `persona.py`
- `empaquetar.mjs`

## Ejemplo

La descripción de ejemplo produce edad 45, músculo .62 y pelo `mono` con canas.

## Referencias técnicas

- HUMAN_REALITY_BRAIN/CHARACTER_DATABASE.md

## Prueba de validación

```bash
cd juego && node --test pruebas/humanos.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
