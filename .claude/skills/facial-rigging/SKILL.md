---
name: facial-rigging
description: "Facial Rigging para las personas de juego/. Úsala para formas de mezcla, mandíbula o párpados."
---

# Facial Rigging

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- 53 formas bastan si se combinan bien; la mandíbula mueve dientes, encías y labio inferior.
- El movimiento es disperso: cada forma afecta a pocos vértices.

## Instrucciones

- Suma en CPU solo lo que cambia y solo a menos de 7 m.
- Las pestañas siguen al párpado por el vértice más cercano.

## Procedimiento

1. Fija una forma con `fijas`.
2. Mira de cerca dientes y comisuras.
3. Mide `estado.morfos` en ms.

## Herramientas

- humano.js `deformar`, `pestanas`

## Ejemplo

`h.fijas = { eyeBlink_L: 1 }` debe cerrar el ojo sin dejar ver el globo.

## Referencias técnicas

- ICT-FaceKit (MIT)

## Prueba de validación

```bash
cd juego && node --test pruebas/facs.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
