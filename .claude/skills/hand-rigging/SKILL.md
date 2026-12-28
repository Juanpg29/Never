---
name: hand-rigging
description: "Hand Rigging para las personas de juego/. Úsala para dedos torcidos o manos de goma."
---

# Hand Rigging

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- Quince falanges; el pulgar gira en otro eje y se opone.
- La mano mide como la cara, del mentón al nacimiento del pelo.
- Los tendones se marcan al extender.

## Instrucciones

- Las falanges del juego son fijas: la mano de cada persona se adapta a ellas para que los agarres de armas sigan valiendo.

## Procedimiento

1. Cámara `manos`.
2. Prueba puño, mano abierta y agarre.
3. Comprueba el contacto con `npm run contacto`.

## Herramientas

- ajuste.py DEDOS
- cuerpo.js `falanges`, `cerrar`
- `manos.py`

## Ejemplo

`cerrar(.66)` rodea un cilindro de 62 mm.

## Referencias técnicas

- HUMAN_REALITY_BRAIN/BIOMECHANICS.md

## Prueba de validación

```bash
cd juego && node --test pruebas/arsenal.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
