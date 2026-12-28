---
name: procedural-animation
description: "Procedural Animation para las personas de juego/. Úsala para añadir vida a una pose quieta."
---

# Procedural Animation

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- Respirar mueve pecho y hombros; el peso cambia de pierna cada pocos segundos.
- Dos senos de frecuencia no múltiple evitan la repetición visible.

## Instrucciones

- Toda oscilación depende de un estado real (fatiga, dolor, frío).

## Procedimiento

1. Añade el término en `posar`.
2. Grábalo 10 s.
3. Pide al crítico que busque repeticiones.

## Herramientas

- cuerpo.js `posar`
- facs.js tono muscular

## Ejemplo

La respiración sube de .004 a .016 m con el esfuerzo.

## Referencias técnicas

- HUMAN_REALITY_BRAIN/ANIMATION_RESEARCH.md

## Prueba de validación

```bash
cd juego && node --test pruebas/biomecanica.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
