---
name: third-person-animation
description: "Third Person Animation para las personas de juego/. Úsala para compañeros y rivales vistos desde fuera."
---

# Third Person Animation

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- A distancia manda la silueta y el ritmo; de cerca, manos y mirada.
- La cabeza y el torso no giran a la vez.

## Instrucciones

- Prueba siempre con el arma puesta y sin ella.

## Procedimiento

1. Abre el entrenamiento.
2. Mira a 2, 7 y 20 m.
3. Comprueba el cambio de nivel sin salto.

## Herramientas

- `actor.js`
- `cuerpo.js`

## Ejemplo

Iria se gira: primero ojos, luego cabeza y al final pelvis.

## Referencias técnicas

- HUMAN_REALITY_BRAIN/ANIMATION_RESEARCH.md

## Prueba de validación

```bash
cd juego && node pruebas/escena.mjs
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
