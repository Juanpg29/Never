---
name: physiology
description: "Physiology para las personas de juego/. Úsala para añadir sudor, rubor, respiración o cansancio."
---

# Physiology

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- La frecuencia respiratoria pasa de 12-16 a más de 35 por minuto con esfuerzo.
- El sudor aparece con retraso y tarda más en irse.
- El frío y el esfuerzo enrojecen las mismas zonas: mejillas, nariz y orejas.

## Instrucciones

- Toda señal visible sale de nucleo/capas.js o nucleo/salud.js; el material solo la dibuja.
- Es una abstracción de juego, no una guía médica.

## Procedimiento

1. Cambia constantes en capas.js.
2. Comprueba subida y bajada con la prueba.
3. Mira cara y axilas con las capas del laboratorio.

## Herramientas

- `nucleo/capas.js`
- `nucleo/salud.js`

## Ejemplo

Correr dos minutos deja sudor alto; parado tarda cuatro veces más en secarse.

## Referencias técnicas

- OpenStax A&P 2e, cap. 22 y 24

## Prueba de validación

```bash
cd juego && node --test pruebas/capas.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
