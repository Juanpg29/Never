---
name: photogrammetry
description: "Photogrammetry para las personas de juego/. Úsala para usar fotos propias para una textura u objeto."
---

# Photogrammetry

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- Hace falta 60-80 % de solape y luz difusa.
- La polarización cruzada separa brillo y color.
- Una persona escaneada debe dar permiso por escrito.

## Instrucciones

- No hay escaneos en este proyecto; si llegan, entran por LICENSE_REGISTRY.
- COLMAP (BSD) es la opción comercial limpia.

## Procedimiento

1. Captura.
2. Reconstruye.
3. Quita luz, retopologiza y hornea con la misma fábrica.

## Herramientas

- COLMAP: https://github.com/colmap/colmap

## Ejemplo

Una cara necesita de 30 a 60 fotos desde tres alturas.

## Referencias técnicas

- Schönberger y Frahm 2016, Structure-from-Motion Revisited

## Prueba de validación

```bash
cd juego && python3 herramientas/humanos/docs/validar.py
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
