---
name: human-rigging
description: "Human Rigging para las personas de juego/. Úsala para pesos, huesos o proporciones de una persona."
---

# Human Rigging

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- Más de cuatro huesos por vértice no aporta en móvil.
- La mezcla lineal pierde volumen en giros grandes.
- Todas las personas comparten 46 huesos y cambian solo sus posiciones.

## Instrucciones

- No añadas huesos por personaje: rompe armas, ragdoll y daños.
- Las proporciones entran por `medidas()`.

## Procedimiento

1. Genera pesos con `pesos46`.
2. Empaqueta: cuantiza a 8 bits y conserva suma 255.
3. Prueba agachado, sentado y caído.

## Herramientas

- ajuste.py `pesos46`, `cuatro`
- cuerpo.js `medidas`, `encarnar`

## Ejemplo

Edna (1,61 m) y Taro (1,86 m) usan la misma animación.

## Referencias técnicas

- Kavan et al. 2008, dual quaternions: https://doi.org/10.1145/1409625.1409627

## Prueba de validación

```bash
cd juego && node --test pruebas/humanos.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
