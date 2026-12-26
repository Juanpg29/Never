---
name: human-locomotion
description: "Human Locomotion para las personas de juego/. Úsala para estilo de andar propio de cada persona."
---

# Human Locomotion

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- Edad y ánimo cambian cadencia, zancada, balanceo de brazos y postura.
- Las personas mayores apoyan más tiempo y dan pasos más cortos.

## Instrucciones

- Cambia `estilo` en la ficha: cadencia, balanceo y postura.
- Nunca uses una cojera como «estilo».

## Procedimiento

1. Edita estilo.
2. Mira `caminar` de perfil.
3. Comprueba patinaje cero.

## Herramientas

- personas/*.json `estilo`
- cuerpo.js `porte`

## Ejemplo

Anselmo: cadencia .88, balanceo .7, postura .55.

## Referencias técnicas

- Bohannon 1997, comfortable walking speed: https://doi.org/10.1093/ageing/26.1.15

## Prueba de validación

```bash
cd juego && node --test pruebas/biomecanica.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
