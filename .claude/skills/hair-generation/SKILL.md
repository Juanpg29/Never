---
name: hair-generation
description: "Hair Generation para las personas de juego/. Úsala para peinado nuevo o pelo con aspecto de casco."
---

# Hair Generation

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- El pelo se lee por mechones, no por hebras.
- La línea de nacimiento es irregular y con vello corto.
- La gravedad pesa más cuanto más largo es.

## Instrucciones

- Un estilo es un campo de dirección en `direccion()` más una fila en ESTILOS.
- Pinta raíz oscura en la piel bajo las tarjetas.

## Procedimiento

1. Añade estilo.
2. Mira nuca, sien y raya.
3. Cuenta triángulos: menos de 13.000 en el nivel 0.

## Herramientas

- `pelo.py`
- humano.js `matPelo`

## Ejemplo

`raya`: 1.000 mechones de 6 cm que se pegan al cráneo con `pega .55`.

## Referencias técnicas

- Marschner et al. 2003: https://doi.org/10.1145/882262.882345
- Scheuermann 2004, Practical Real-Time Hair Rendering

## Prueba de validación

```bash
cd juego && node pruebas/escena.mjs
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
