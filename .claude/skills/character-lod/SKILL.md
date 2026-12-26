---
name: character-lod
description: "Character LOD para las personas de juego/. Úsala para saltos al alejarse o demasiados triángulos."
---

# Character LOD

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- El umbral depende del tamaño en pantalla, no de los metros.
- Hace falta histéresis para no parpadear entre niveles.

## Instrucciones

- Cuatro niveles por persona; músculos de la cara solo en los dos primeros.
- El pelo pierde tarjetas al azar, no por zonas.

## Procedimiento

1. Cambia NIVEL en humano.js.
2. Aléjate de 2 a 20 m.
3. Captura a cada lado del cambio.

## Herramientas

- humano.js `detalle`
- `empaquetar.mjs`

## Ejemplo

Cambios a 2,6, 7 y 18 m con campo de visión de 70°.

## Referencias técnicas

- Luebke et al., Level of Detail for 3D Graphics

## Prueba de validación

```bash
cd juego && node pruebas/escena.mjs
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
