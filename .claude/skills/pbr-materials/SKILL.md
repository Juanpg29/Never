---
name: pbr-materials
description: "PBR Materials para las personas de juego/. Úsala para un material parece plástico o metal pintado."
---

# PBR Materials

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- Los no metales reflejan 2-5 % de frente.
- El albedo de telas reales va de .03 a .75.
- La rugosidad cuenta más que el color.

## Instrucciones

- Hornea sin luz ni sombra en el color.
- La trama del tejido va en metros reales (TRAMA).

## Procedimiento

1. Edita vestir.py u ORM.
2. Mira con `dura` y `artificial`.
3. Comprueba valores de albedo.

## Herramientas

- vestir.py `hornear`
- humano.js `matRopa`

## Ejemplo

Cuero: rugosidad .46; lana: .95 con pelusa.

## Referencias técnicas

- Burley 2012, Physically Based Shading at Disney
- glTF 2.0: https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html

## Prueba de validación

```bash
cd juego && node pruebas/escena.mjs
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
