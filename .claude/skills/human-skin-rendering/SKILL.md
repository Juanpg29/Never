---
name: human-skin-rendering
description: "Human Skin Rendering para las personas de juego/. Úsala para tocar el material de piel."
---

# Human Skin Rendering

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- F0 de la piel ≈ 0,028.
- El color sale de melanina y hemoglobina: mezclar pigmentos evita el tono plástico.
- El brillo tiene dos lóbulos, uno ancho y otro estrecho.

## Instrucciones

- No aclares la piel con más luz ambiente: corrige la exposición.
- Prueba siempre piel clara y oscura con la misma luz.

## Procedimiento

1. Cambia `matPiel` en humano.js.
2. Captura Noa y Taro en sol, interior y oscuridad.
3. Pide evaluación al crítico.

## Herramientas

- escena/humano.js `matPiel`, `RE_Piel`
- piel.py `tono`

## Ejemplo

`mel 1.55` (Taro) y `mel .2` (Noa) comparten shader; solo cambian texturas.

## Referencias técnicas

- Donner y Jensen 2006, spectral BSSRDF for shading human skin: https://doi.org/10.2312/EGWR/EGSR06/409-417
- Kelemen y Szirmay-Kalos 2001

## Prueba de validación

```bash
cd juego && node pruebas/escena.mjs
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
