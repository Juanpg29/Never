---
name: character-quality-assurance
description: "Character Quality Assurance para las personas de juego/. Úsala para antes de dar por bueno un personaje."
---

# Character Quality Assurance

Rutas relativas a `juego/`. Antes de empezar lee `HUMAN_REALITY_BRAIN/FAILED_EXPERIMENTS.md` y `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`.

## Conocimientos

- La rúbrica vale 100 puntos y exige capturas y medidas.
- Quien crea no puntúa.

## Instrucciones

- Ejecuta pruebas, captura las cámaras obligatorias y pide informe al agente `realism-critic`.
- Un fallo sin arreglar se documenta, no se esconde.

## Procedimiento

1. npm test.
2. Capturas.
3. Informe del crítico.
4. Correcciones.
5. Segunda evaluación.

## Herramientas

- `.claude/agents/realism-critic.md`
- `HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md`

## Ejemplo

Orden: cara, piel, ojos, manos, animación, ropa, pelo, luz, móvil.

## Referencias técnicas

- HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md

## Prueba de validación

```bash
cd juego && npm test
```

La skill se da por aplicada cuando la prueba pasa y hay una captura del motor real que muestra el cambio. Anota el resultado en `HUMAN_REALITY_BRAIN/EXPERIMENTS.md`.
