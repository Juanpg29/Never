---
name: lip-synchronization
description: "Lip Synchronization para las personas de juego/. Úsala para la boca no acompaña a lo que dice."
---

# Lip Synchronization

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- Los labios se cierran por completo en m, b y p: es lo primero que se nota.
- Cada sonido se prepara antes de sonar (coarticulación).
- La mandíbula sigue a las vocales; los labios, a todo.

## Instrucciones

- Genera visemas desde el texto con `visemas()`.
- Si hay voz del sistema, ajusta el ritmo a su velocidad.

## Procedimiento

1. Escribe la frase.
2. Comprueba cierres en m/b/p.
3. Mira `hablar` a 60 cm.

## Herramientas

- facs.js `visemas`, `boca`

## Ejemplo

«Mira la marea» cierra labios dos veces y abre en cada a.

## Referencias técnicas

- Edwards et al. 2016, JALI: https://doi.org/10.1145/2897824.2925984

## Prueba de validación

```bash
cd juego && node --test pruebas/facs.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
