---
name: facial-anatomy
description: "Facial Anatomy para las personas de juego/. Úsala para describir o corregir una cara."
---

# Facial Anatomy

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- Los ojos están a media altura de la cabeza.
- La cara se divide en tercios: nacimiento del pelo, cejas, base de la nariz, mentón.
- Ninguna cara es simétrica; la asimetría media ronda pocos milímetros.

## Instrucciones

- Trabaja con las 18 medidas de cara.py, en desviaciones típicas.
- Mantén entre 3 y 6 medidas marcadas por persona: una cara sin rasgos parece genérica.

## Procedimiento

1. Elige las medidas.
2. Genera y mira frente, tres cuartos y perfil.
3. Compara con las otras caras del reparto en una hoja.

## Herramientas

- cara.py `MEDIDAS`, `L68`

## Ejemplo

Taro: `narizAncho 1.7, labioSup 1.1, mandibula 1`.

## Referencias técnicas

- OpenStax A&P 2e, 11.3
- ICT-FaceKit (MIT): https://github.com/ICT-VGL/ICT-FaceKit

## Prueba de validación

```bash
cd juego && node --test pruebas/humanos.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
