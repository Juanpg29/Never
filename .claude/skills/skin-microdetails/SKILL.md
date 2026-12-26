---
name: skin-microdetails
description: "Skin Microdetails para las personas de juego/. Úsala para poros, arrugas, pecas o cicatrices poco creíbles."
---

# Skin Microdetails

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- Los poros son mayores en nariz y mejillas y casi no existen en los labios.
- Las arrugas siguen líneas perpendiculares al músculo.
- Repetir una textura fina se nota si no cambia de escala por zona.

## Instrucciones

- Relieve grande en la textura 2048; relieve fino en la malla de poros repetible.
- La piel comprimida por un gesto debe marcar más el relieve.

## Procedimiento

1. Edita `zonas` y `surcos` en piel.py.
2. Mira `cara` con luz rasante (`dura`).
3. Comprueba que no hay patrón repetido a 30 cm.

## Herramientas

- `piel.py`
- humano.js `finos`, atributo `aux.z`

## Ejemplo

Sonreír sube `aux.z` junto al ojo y aparecen patas de gallo.

## Referencias técnicas

- Graham et al. 2013, Measurement-Based Synthesis of Facial Microgeometry: https://doi.org/10.1111/cgf.12053

## Prueba de validación

```bash
cd juego && node pruebas/escena.mjs
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
