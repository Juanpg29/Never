# David, el juego

Juego 3D en español sobre la vida de David, para teléfono y computadora: 50 misiones en cinco actos, de 1 Samuel 16:1 a 1 Reyes 2:12. No hay que instalar nada más que Node.js:

    node juego-david/servir.js

Abra http://127.0.0.1:3100. También funciona en cualquier alojamiento de páginas estáticas. Solo el enlace opcional a la lectura necesita internet.

**Nuevo:** [«El valle de Ela»](valle/REVISION.md), demostración aparte de la misión 05 con personajes y escenario realistas. Se abre desde la portada.

## Cómo se juega

- **Continuar** retoma la misión y el paso en que se quedó. **Misiones** repite las completadas sin perder avance; los títulos futuros quedan ocultos. **Pasajes** reúne las referencias. **Desafíos** conserva los cinco capítulos anteriores y Noche de fieras, ahora más difíciles.
- Al cerrar cada misión, «Ver el pasaje» separa qué relata la Biblia, qué se recreó para jugar y dónde leerlo.

| Acción | Teléfono | Teclado |
|---|---|---|
| Moverse, orientar la mano o la mirada | Palanca | Flechas o WASD |
| Actuar; mantener y soltar | Botón rojo | Espacio |
| Cancelar un gesto | Cancelar | X |
| Lira en las misiones | Tocar las cuerdas | 1, 2, 3 y 4 |
| Pausa | Botón de pausa | Escape |

**Dificultad**, en Ajustes: «Serena», «Difícil» (la de inicio) y «Muy difícil». En las dos últimas la exigencia crece de la misión 01 a la 50: guardias más rápidos y con más alcance, márgenes más cortos, la marca de la honda se mueve, frases de lira más largas, y algunos errores hacen repetir la prueba. Cada fallo en un mismo paso la suaviza un poco. Nada de esto cambia lo que ocurre en el relato.

Otros ajustes: precisión asistida (anula la dificultad añadida), música sin prisa, dos pulsaciones en lugar de sostener, menos movimiento de cámara, vibración y sensibilidad. Todo sonido que orienta lleva subtítulo y una marca en la pantalla, de modo que se puede jugar en silencio.

## Fidelidad

La referencia es la RVR1960. El juego no reproduce su texto: narra con palabras propias en tercera persona y enlaza al capítulo. Los límites de los 50 pasajes, los nombres propios y unos 170 versículos clave se contrastaron con la edición publicada en bible.com; **falta que una persona revise los resúmenes completos.** Hechos, límites y dudas de cada escena: [docs/REGISTRO-BIBLICO.md](docs/REGISTRO-BIBLICO.md). Estado de cada misión: [docs/PROGRESO.md](docs/PROGRESO.md).

## Cómo está hecho

Sin compilación ni dependencias nuevas; sigue siendo three.js 0.170 con el efecto de mosaico.

- `js/campana/catalogo.js`: las 50 misiones, sus hechos y referencias. `guiones-1.js` y `guiones-2.js`: los pasos de cada una.
- `motor.js` y `pasos.js`: escena y mecánicas. `mundos.js` y `mapa.js`: lugares, personajes y mapa. `menu.js` y `progreso.js`: pantallas y guardado.
- `js/cap-*.js`: los desafíos. La partida anterior (`david-juego-v1`) se conserva; la campaña usa `david-campana-v1`.

## Pruebas

`robot.cjs` y `pantallas.cjs` necesitan Playwright y el juego servido en el puerto indicado:

    node pruebas/catalogo.mjs [carpeta de bible-passage-reference-parser]
    node pruebas/pantallas.cjs 3100
    node pruebas/robot.cjs 1 50 3100 1        # dificultad 0, 1 o 2; añada «torpe» para medir fallos

| Prueba | Resultado |
|---|---|
| Catálogo, guiones, desbloqueo y guardado | 14 de 14 |
| Pantallas, reanudación en cada paso y escenas delicadas | 25 de 25 |
| Robot en «Difícil»: misiones terminadas sin errores | 50 de 50 |
| Robot en «Muy difícil» | 50 de 50 |
| Robot torpe (reacciona tarde), misiones 01–13 y 38–46: fallos en Serena / Difícil / Muy difícil | 11 / 35 / 85 |

El robot juega con el ciclo real en Chromium, pero conoce la solución: demuestra que cada misión se puede terminar, no que sea divertida, clara o de dificultad justa. **Falta una persona** para eso, para oír el sonido, para probar en un teléfono real y para revisar los resúmenes con la Biblia abierta.

## Repositorios consultados

| Repositorio | Revisión | Qué aportó |
|---|---|---|
| [mrdoob/three.js](https://github.com/mrdoob/three.js) | `9f751867` (el juego usa 0.170) | Motor gráfico que ya usaba el juego; no se actualizó |
| [microsoft/playwright](https://github.com/microsoft/playwright) | `854ed017` | Ejecuta las pruebas en navegador |
| [openbibleinfo/Bible-Passage-Reference-Parser](https://github.com/openbibleinfo/Bible-Passage-Reference-Parser) | `38cc83b4` (npm 4.0.0) | `esm/lang/es.js` valida las 50 referencias en las pruebas; no va en el juego |
| [goldfire/howler.js](https://github.com/goldfire/howler.js) | `1d305357` (2.2.4) | `howler.spatial.js` elige entre panorama estéreo y espacial; el juego usa el estéreo nativo y no necesitó la biblioteca |
| [y-lohse/inkjs](https://github.com/y-lohse/inkjs) | `2365d0b2` (2.4.1) | Solo se miró versión y licencia; se descartó porque los guiones son listas lineales |
| [youversion/platform-sdk-react](https://github.com/youversion/platform-sdk-react) | `81143fd7` | Descartado: requiere React |

Créditos: three.js (MIT); Mona Sans y Suez One (SIL OFL 1.1); licencias en `recursos/`. Dirección visual guiada por [impeccable](https://github.com/pbakaus/impeccable) (Apache 2.0), sin incluir su código.
