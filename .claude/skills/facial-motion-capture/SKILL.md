---
name: facial-motion-capture
description: "Facial Motion Capture para las personas de juego/. Úsala para llevar una captura facial real a estos personajes."
---

# Facial Motion Capture

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- Las 53 formas usan nombres de ARKit, así que una captura compatible entra sin traducir.
- El ruido de captura se filtra antes de aplicarlo, no después.
- Grabar a una persona exige su consentimiento.

## Instrucciones

- Convierte la captura a {t, pesos[53]} en el orden de EXPRESIONES.
- Usa solo grabaciones propias o con licencia comercial.

## Procedimiento

1. Mapea nombres.
2. Filtra a 8-10 Hz los músculos lentos y deja libre el párpado.
3. Aplica con `humano.fijas` y compara.

## Herramientas

- facs.js `EXPRESIONES`
- humano.js `fijas`
- MediaPipe Face Landmarker (Apache-2.0)

## Ejemplo

`h.fijas = { jawOpen: .4, mouthSmile_L: .3 }` fija la cara para depurar.

## Referencias técnicas

- MediaPipe: https://github.com/google-ai-edge/mediapipe
- ARKit blend shapes: https://developer.apple.com/documentation/arkit/arfaceanchor/blendshapelocation

## Prueba de validación

```bash
cd juego && node --test pruebas/facs.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
