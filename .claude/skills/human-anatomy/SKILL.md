---
name: human-anatomy
description: "Human Anatomy para las personas de juego/. Úsala para crear o corregir un cuerpo completo."
---

# Human Anatomy

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- Un adulto mide 7 a 7,8 cabezas; la entrepierna cae cerca de la mitad de la estatura.
- La envergadura se parece a la estatura (±5 %).
- El volumen lo dan, por orden, esqueleto, músculo y grasa: cambiar uno sin los otros da maniquíes.

## Instrucciones

- Parte siempre de una ficha en `personas/*.json`; nunca muevas vértices a mano.
- Cambia edad, músculo y peso a la vez y deja que `limites()` corrija lo incoherente.

## Procedimiento

1. Edita la ficha.
2. Ejecuta `persona.py`.
3. Mira frente, perfil y espalda en el laboratorio.
4. Compara cabezas de alto y ancho de hombros con la tabla de anthropometry.

## Herramientas

- herramientas/humanos/ajuste.py `persona()`
- web/js/escena/estudio.js (cámara `cuerpo`)

## Ejemplo

Anselmo: `edad 72, musculo .32, peso .42, postura .55` da hombros caídos y brazos finos sin tocar la malla.

## Referencias técnicas

- OpenStax Anatomy & Physiology 2e (CC BY 4.0): https://openstax.org/details/books/anatomy-and-physiology-2e
- MakeHuman, malla base CC0: https://github.com/makehumancommunity/mpfb2

## Prueba de validación

```bash
cd juego && node --test pruebas/humanos.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
