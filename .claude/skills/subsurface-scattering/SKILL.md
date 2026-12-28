---
name: subsurface-scattering
description: "Subsurface Scattering para las personas de juego/. Úsala para bordes de sombra duros u orejas opacas."
---

# Subsurface Scattering

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- La luz roja recorre bajo la piel varias veces más distancia que la azul.
- Difuminar la normal por canal imita la dispersión sin pasadas extra.
- Las zonas finas dejan pasar luz desde atrás.

## Instrucciones

- Usa RE_Piel: normal suave para el rojo, detallada para el azul, y envoltura normalizada.
- Desactívala en dientes, barro y ropa.

## Procedimiento

1. Ajusta `w` y las mezclas .72/.34.
2. Compara con luz lateral.
3. Mide que la energía total no sube.

## Herramientas

- humano.js `RE_Piel`

## Ejemplo

Con `amanecer` detrás, la oreja se ve rojiza y el resto no.

## Referencias técnicas

- Penner y Borshukov 2011, Pre-Integrated Skin Shading (GPU Pro 2)
- Jimenez et al. 2015, Separable SSS: https://doi.org/10.1111/cgf.12529

## Prueba de validación

```bash
cd juego && node pruebas/escena.mjs
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
