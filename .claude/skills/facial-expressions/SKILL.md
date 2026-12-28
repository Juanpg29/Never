---
name: facial-expressions
description: "Facial Expressions para las personas de juego/. Úsala para añadir o corregir una emoción."
---

# Facial Expressions

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- FACS describe gestos por músculos, no por emociones.
- Una sonrisa sincera usa AU6 y AU12.
- La intensidad social normal rara vez pasa de 0,6.

## Instrucciones

- Define la emoción en EMOCIONES con unidades de acción.
- Añade asimetría por persona, nunca un valor idéntico en ambos lados.

## Procedimiento

1. Edita EMOCIONES.
2. Ejecuta la prueba de distancia entre emociones.
3. Captura las once en hoja.

## Herramientas

- nucleo/facs.js `UA`, `EMOCIONES`, `animo`

## Ejemplo

`estres`: AU4 .45, AU5 .22, AU20 .28, AU23 .35.

## Referencias técnicas

- Ekman y Friesen, Facial Action Coding System
- Barrett et al. 2019, sobre los límites de leer emociones en la cara: https://doi.org/10.1177/1529100619832930

## Prueba de validación

```bash
cd juego && node --test pruebas/facs.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
