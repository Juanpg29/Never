---
name: cloth-simulation
description: "Cloth Simulation para las personas de juego/. Úsala para arrugas falsas, tela que atraviesa la piel o explota."
---

# Cloth Simulation

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- Las arrugas nacen de compresión y de tela sobrante, no de ruido.
- La rigidez a flexión decide el tamaño del pliegue.
- Más masa y menos rigidez: pliegues más hondos.

## Instrucciones

- Simula fuera del juego y hornea; en el teléfono solo viaja el resultado.
- Termina siempre con `separar` y anota cuántos vértices corrigió.

## Procedimiento

1. Elige TELA.
2. Sube `sobra` para más pliegue.
3. Lee `piel_atravesada` en el informe.

## Herramientas

- ropa.py `prenda`
- Blender 5 como módulo (GPL, solo herramienta)

## Ejemplo

Mezclilla: flexión 3,5; algodón: .25.

## Referencias técnicas

- Baraff y Witkin 1998: https://doi.org/10.1145/280814.280821

## Prueba de validación

```bash
cd juego && node --test pruebas/humanos.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
