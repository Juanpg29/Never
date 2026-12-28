---
name: motion-matching
description: "Motion Matching para las personas de juego/. Úsala para evaluar datos de captura frente a la marcha procedural."
---

# Motion Matching

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- Busca en una base de movimientos la pose que mejor sigue la trayectoria.
- Necesita minutos de captura con licencia y varios MB.
- Aquí no se usa: la marcha es paramétrica y derivada de datos de laboratorio.

## Instrucciones

- No uses LaFAN1 ni 100STYLE en un producto comercial sin revisar su licencia.
- Impleméntalo en Unity cuando haya captura propia.

## Procedimiento

1. Lee LICENSE_REGISTRY.
2. Estima memoria.
3. Compara contra nucleo/marcha.js con la misma prueba.

## Herramientas

- `HUMAN_REALITY_BRAIN/LICENSE_REGISTRY.md`

## Ejemplo

Vector de pose típico: 27 números (trayectoria, pies, cadera).

## Referencias técnicas

- Clavet 2016, GDC, Motion Matching
- Holden et al. 2020: https://doi.org/10.1145/3386569.3392440

## Prueba de validación

```bash
cd juego && node --test pruebas/biomecanica.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
