---
name: full-body-ik
description: "Full Body IK para las personas de juego/. Úsala para pies en escaleras, cuestas o alcance de manos."
---

# Full Body IK

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- Primero los pies, luego la pelvis y al final los brazos.
- La pelvis baja lo justo para que llegue la pierna más comprometida.

## Instrucciones

- No estires huesos: `ik()` corrige la meta si queda fuera de alcance.

## Procedimiento

1. Cambia `suelo(x,z)`.
2. Comprueba que la rodilla no se bloquea recta.
3. Repite la prueba de patinaje.

## Herramientas

- cuerpo.js `posar`, `ik`

## Ejemplo

En un escalón de 18 cm la pelvis cede y el pie alto queda plano.

## Referencias técnicas

- HUMAN_REALITY_BRAIN/ANIMATION_RESEARCH.md

## Prueba de validación

```bash
cd juego && node --test pruebas/biomecanica.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
