---
name: facial-sculpting
description: "Facial Sculpting para las personas de juego/. Úsala para crear una cara nueva original."
---

# Facial Sculpting

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- Un modelo morfable lineal explora caras plausibles; la media es siempre anodina.
- Resolver medidas con mínimos cuadrados regularizados evita caras imposibles.
- La edad cambia hueso, grasa y piel: no basta con arrugas.

## Instrucciones

- No copies a una persona real ni a un personaje de otro juego.
- Cambia la semilla antes que las medidas si la cara se parece a otra.

## Procedimiento

1. `rostro(genero, edad, semilla, medidas, variacion)`.
2. Revisa mahalanobis entre .5 y 1.
3. `envejecer` a partir de 45 años.

## Herramientas

- cara.py `rostro`, `envejecer`, `bulto`

## Ejemplo

Edna: semilla 34, `labioSup -.5, ancho .6`, 68 años.

## Referencias técnicas

- Li et al., Learning Formation of Physically-Based Face Attributes, CVPR 2020: https://arxiv.org/abs/2004.03458

## Prueba de validación

```bash
cd juego && node --test pruebas/humanos.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
