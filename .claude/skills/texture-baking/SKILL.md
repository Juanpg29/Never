---
name: texture-baking
description: "Texture Baking para las personas de juego/. Úsala para normales, oclusión o costuras mal horneadas."
---

# Texture Baking

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- La base tangente del horneado debe ser la misma que la del motor.
- Sin margen alrededor de cada isla, los mipmaps sangran.

## Instrucciones

- three.js deriva la tangente de uv y posición: hornea igual (vestir.py lo hace).
- Dilata las islas.

## Procedimiento

1. Hornea.
2. Gira la luz: el relieve no debe invertirse.
3. Lee `usoAtlasRopa`: por debajo de .5 reempaca.

## Herramientas

- vestir.py `hornear`
- ruido.py `raster`, `dilatar`

## Ejemplo

Bruno: 199.000 triángulos de detalle en 12.900.

## Referencias técnicas

- Mikkelsen 2008, Simulation of Wrinkled Surfaces Revisited

## Prueba de validación

```bash
cd juego && node --test pruebas/humanos.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
