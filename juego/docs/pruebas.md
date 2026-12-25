# Resultados de prueba

25 de diciembre de 2026, Chromium con gráficos por software. Repetir con `npm test` y `npm run prueba-escena`.

**17 pruebas de reglas y 17 comprobaciones de escena correctas, sin errores de consola.** Ningún resultado viene de un teléfono físico.

| Punto pedido | Resultado medido |
|---|---|
| Primera persona con cuerpo completo | Cámara a 11 cm del centro de la cabeza; 46 huesos |
| Locomoción | El pie apoyado se desliza 0,11 m/s como máximo |
| Manos | Mano izquierda a 5 cm del cargador al recargar |
| Daño localizado | Las 8 regiones responden por separado |
| Cambio de movilidad | De 4,6 a 1,6 m/s con una pierna lesionada |
| Incapacitación | Cuerpo físico estable; 1,5 % de estiramiento |
| Asistencia | Trasladar 2 m, asistir y ponerse de pie |
| Objetivos y NPC | 9 partidas completas con jugador automático |
| Agua, vegetación, clima, sombras | Responden a cambios medidos en la imagen o la escena |
| Interiores | 8 puertas y 12 vidrios; puerta y rotura probadas |
| Audio espacial | Fuentes 3D y oclusión por paredes activas |
| Controles táctiles | Correr, girar, disparar, agacharse y apuntar con toques reales |
| Entrenamiento | Los 8 pasos, de principio a fin |
| Rendimiento | 0,3 ms de simulación por cuadro en el servidor de pruebas; 652 mil triángulos y 174 llamadas de dibujo |

Partidas del jugador automático: serena 3 de 3 ganadas; normal 3 de 3; intensa 1 de 3. Duraron entre 21 y 127 s. Una persona tardará más, pero el ritmo real está por medir.

## Fallos encontrados y corregidos

- El arma se descontrolaba con pocos cuadros por segundo.
- Los compañeros repetían la curación sin poder curarse más.
- Los pies patinaban hasta 1,1 m/s al apoyar y despegar.
- Los marcadores de objetivos se encimaban en pantalla vertical.

## Limitaciones conocidas

- **FPS en teléfono sin medir.** Las metas de 30 y 60 no están confirmadas. El juego ajusta la resolución y muestra la fluidez en la pausa y al terminar.
- El sonido funciona, pero nadie lo ha escuchado para juzgar su calidad.
- Sin multijugador, voz, campaña ni segundo mapa.
- Los rostros van cubiertos: no hay expresiones faciales.
- El acabado es de prototipo, lejos de una producción AAA.
- El progreso se guarda solo en el navegador.
- Un rival cercano en dificultad intensa puede acabar la partida en menos de 30 s.
