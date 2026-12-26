---
name: eye-rendering
description: "Eye Rendering para las personas de juego/. Úsala para ojos muertos, saltones o de cristal."
---

# Eye Rendering

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- El ojo adulto mide unos 24 mm y el iris unos 11,8 mm.
- El iris está detrás de la córnea y se ve desplazado por refracción (n≈1,376).
- La esclerótica nunca es blanca pura y el párpado le da sombra.

## Instrucciones

- Calcula el centro del globo con un ajuste de esfera, no con la media de vértices.
- Sin reflejo en la córnea el ojo parece muerto: comprueba el entorno.

## Procedimiento

1. Cámara `ojos`.
2. Gira la cámara: el iris debe moverse detrás de la córnea.
3. Revisa oscuridad y sol para la pupila.

## Herramientas

- humano.js `globos`
- persona.py `esfera`

## Ejemplo

La media de vértices adelantaba el globo 4 mm y hacía ojos saltones; está en FAILED_EXPERIMENTS.

## Referencias técnicas

- Bérard et al. 2014, High-Quality Capture of Eyes: https://doi.org/10.1145/2661229.2661285

## Prueba de validación

```bash
cd juego && node pruebas/escena.mjs
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
