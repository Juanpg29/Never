---
name: musculature
description: "Musculature para las personas de juego/. Úsala para ajustar volumen muscular o deformación al flexionar."
---

# Musculature

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- El músculo conserva volumen: si se acorta, engorda.
- La sección útil se reparte por grupos, no por igual.
- A partir de los 45 años se pierde masa y el tope de la ficha baja con la edad.

## Instrucciones

- Modela en postura relajada (brazos a 45°) y deshaz la deformación con la inversa exacta: evita el colapso al bajar los brazos.
- No uses `musculo` por encima de .85 en civiles.

## Procedimiento

1. Ajusta `musculo` y `peso`.
2. Revisa hombro, codo y rodilla agachado y sentado.
3. Anota en FAILED_EXPERIMENTS lo que colapse.

## Herramientas

- ajuste.py `a_base`
- estudio.js acciones `agachar`, `sentar`

## Ejemplo

Taro: `musculo .8` con 1,86 m; el deltoides queda visible bajo la camisa sin inflar el cuello.

## Referencias técnicas

- OpenStax A&P 2e, cap. 11
- Modelos musculoesqueléticos OpenSim: https://github.com/opensim-org/opensim-models

## Prueba de validación

```bash
cd juego && node --test pruebas/humanos.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
