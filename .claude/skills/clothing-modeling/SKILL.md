---
name: clothing-modeling
description: "Clothing Modeling para las personas de juego/. Úsala para prenda nueva o que parezca pintada sobre el cuerpo."
---

# Clothing Modeling

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- La tela no copia cada músculo: se apoya en hombros, pecho, codos y cadera.
- La holgura cambia la edad y el oficio de quien la lleva.
- Costuras, tapetas y bolsillos dan escala.

## Instrucciones

- Corta sobre el cuerpo con `recortar`, alisa el patrón y suéltalo.
- Ancla los detalles a articulaciones (`resolver`), no a metros fijos.

## Procedimiento

1. Añade la prenda a la ficha.
2. Simula.
3. Revisa cuello, puños y bajo en `busto` y `cuerpo`.

## Herramientas

- `ropa.py`
- vestir.py `costuras_y_bolsillos`

## Ejemplo

`dict(pieza='arriba', tela='lana', faldon=.24, vuelo=.0055)` es un abrigo.

## Referencias técnicas

- HUMAN_REALITY_BRAIN/CLOTHING_SYSTEMS.md

## Prueba de validación

```bash
cd juego && node --test pruebas/humanos.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
