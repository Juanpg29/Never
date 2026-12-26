---
name: first-person-animation
description: "First Person Animation para las personas de juego/. Úsala para brazos, cuerpo propio o cámara en primera persona."
---

# First Person Animation

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- La cámara va en los ojos del cuerpo real, no en un brazo flotante.
- Un balanceo alto marea: debe poder bajarse.

## Instrucciones

- No dupliques un modelo de brazos: es el mismo cuerpo con la cabeza invisible que solo proyecta sombra.

## Procedimiento

1. Cámara `primera`.
2. Mira abajo: se ven pecho, piernas y pies.
3. Recarga, cura y lanza.

## Herramientas

- humano.js opción `propio`
- `actor.js`
- `arma.js`

## Ejemplo

Mirar a los pies muestra botas y barro propios.

## Referencias técnicas

- HUMAN_REALITY_BRAIN/FIRST_PERSON_RESEARCH.md

## Prueba de validación

```bash
cd juego && node pruebas/escena.mjs
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
