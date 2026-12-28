---
name: finger-ik
description: "Finger IK para las personas de juego/. Úsala para que los dedos toquen un objeto de verdad."
---

# Finger IK

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- El contacto se resuelve cerrando cada falange hasta tocar la superficie.
- El orden natural es metacarpo, media, punta.

## Instrucciones

- Usa el resolutor de contactos de la fábrica; no fijes ángulos a mano.

## Procedimiento

1. Define eje, palma y punto.
2. Resuelve.
3. Mide el hueco: menos de 3 mm.

## Herramientas

- `nucleo/contactos.js`
- cuerpo.js `agarre`, `asir`

## Ejemplo

El termo del laboratorio: palma a 31 mm del eje y dedos cerrados .66.

## Referencias técnicas

- CCD y FABRIK, Aristidou y Lasenby 2011: https://doi.org/10.1016/j.gmod.2011.05.003

## Prueba de validación

```bash
cd juego && node --test pruebas/arsenal.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
