---
name: osteology
description: "Osteology para las personas de juego/. Úsala para colocar articulaciones o depurar pliegues raros en una articulación."
---

# Osteology

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- El centro de giro de la cadera está dentro de la pelvis, no en la piel.
- El codo y la rodilla son casi bisagras; el hombro es el conjunto de cuatro articulaciones.
- Los nudillos no están alineados: el del medio es el más adelantado.

## Instrucciones

- Las articulaciones salen de la malla anatómica (`base.juntas`), no de porcentajes.
- Las 46 del juego tienen orden fijo: consulta HUESOS y DEDOS en ajuste.py.

## Procedimiento

1. Calcula `P, A = esqueleto(J, ojos)`.
2. Comprueba ida y vuelta base→reposo→base.
3. Si una articulación queda fuera del volumen, revisa el grupo de huesos en `grupo()`.

## Herramientas

- ajuste.py `esqueleto`, `a_base`, `a_reposo`

## Ejemplo

El pulgar se dobla en un eje oblicuo (EJE en cuerpo.js); con el eje de los demás dedos atraviesa la palma.

## Referencias técnicas

- OpenStax A&P 2e, cap. 7 y 8
- Recomendación ISB de ejes articulares, Wu et al. 2005: https://doi.org/10.1016/j.jbiomech.2004.05.042

## Prueba de validación

```bash
cd juego && node --test pruebas/humanos.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
