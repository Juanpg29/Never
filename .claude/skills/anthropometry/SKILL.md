---
name: anthropometry
description: "Anthropometry para las personas de juego/. Úsala para decidir medidas o comprobar que una combinación es posible."
---

# Anthropometry

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- Las medidas correlacionan: estatura con longitud de pierna, peso con perímetros.
- Los percentiles se toman por población y sexo; aquí se usan como topes, no como ideal.
- La distancia entre pupilas adulta ronda 63 mm (54 a 74).

## Instrucciones

- Pasa las fichas por `limites()` y guarda lo corregido en el informe.
- Mide la rareza de una cara con la distancia de Mahalanobis normalizada; por encima de 1,2 empieza a parecer caricatura.

## Procedimiento

1. Escribe la ficha.
2. Lee `correcciones` y `mahalanobis` en informe.json.
3. Si hay corrección, cambia la ficha en vez de forzarla.

## Herramientas

- persona.py `limites`
- cara.py `MEDIDAS`, `coeficientes`

## Ejemplo

Una mujer de 1,95 m se corrige a 1,86 m y queda anotado.

## Referencias técnicas

- ANSUR II (ejército de EE. UU., datos públicos): https://www.openlab.psu.edu/ansur2/
- NASA-STD-3001 / Human Integration Design Handbook

## Prueba de validación

```bash
cd juego && node --test pruebas/humanos.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
