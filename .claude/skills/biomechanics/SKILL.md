---
name: biomechanics
description: "Biomechanics para las personas de juego/. Úsala para cambiar marcha, caída, salto o cualquier pose con peso."
---

# Biomechanics

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- Al andar, cada pie apoya cerca del 60 % del ciclo; al correr, menos del 40 %.
- La pelvis sube y baja dos veces por ciclo.
- El pie que sostiene no se mueve respecto al suelo.

## Instrucciones

- No ajustes una animación a ojo: cambia el parámetro y repite la prueba numérica.
- La longitud de pierna de cada persona entra por `medidas()`.

## Procedimiento

1. Modifica nucleo/marcha.js o los campos de `medidas`.
2. Ejecuta la prueba de biomecánica.
3. Mira `caminar` y `correr` en el laboratorio de perfil.

## Herramientas

- `nucleo/marcha.js`
- `pruebas/biomecanica.test.js`
- `pruebas/marcha_referencia.json`

## Ejemplo

Con piernas de 0,88 m la pelvis sube sola y el pie sigue sin patinar.

## Referencias técnicas

- gait2392, Delp et al. (CC BY 3.0): https://github.com/opensim-org/opensim-models
- OpenStax Biology/Physics para dinámica

## Prueba de validación

```bash
cd juego && node --test pruebas/biomecanica.test.js
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
