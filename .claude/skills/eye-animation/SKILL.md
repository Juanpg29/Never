---
name: eye-animation
description: "Eye Animation para las personas de juego/. Úsala para mirada fija, robótica o demasiado nerviosa."
---

# Eye Animation

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- Una sacudida dura 21 ms + 2,2 ms por grado.
- Parpadeo: 15-20 por minuto, más al hablar, menos al concentrarse.
- Los ojos llegan antes que la cabeza y convergen de cerca.

## Instrucciones

- Toda la mirada vive en `Cara.mirada`; no la muevas desde la escena.
- El interlocutor recibe miradas a ojos y boca, con pausas.

## Procedimiento

1. Cambia constantes.
2. Ejecuta la prueba de tiempos.
3. Mira 20 s en `cara`.

## Herramientas

- nucleo/facs.js `Cara`

## Ejemplo

A 0,4 m cada ojo gira 4,6° hacia dentro.

## Referencias técnicas

- Bahill, Clark y Stark 1975, The main sequence: https://doi.org/10.1016/0025-5564(75)90075-9

## Prueba de validación

```bash
cd juego && node --test pruebas/facs.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
