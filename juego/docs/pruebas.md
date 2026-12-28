# Resultados de prueba

25 de diciembre de 2026, Chromium con gráficos por software. Repetir con `npm test` y `npm run prueba-escena`.

**27 pruebas de reglas y biomecánica y 30 comprobaciones de escena correctas, sin errores de consola.** La comparación con la versión anterior está en el [registro de tecnologías](../TECHNOLOGY_REGISTRY.md). Ningún resultado viene de un teléfono físico.

| Punto pedido | Resultado medido |
|---|---|
| Primera persona con cuerpo completo | Cámara a 11 cm del centro de la cabeza; 46 huesos |
| Locomoción | El pie que sostiene se desliza 0,18 m/s como máximo; error frente a una persona medida: cadera 4,0°, rodilla 8,6°, tobillo 4,6° |
| Manos | 18 agarres con 2 mm de penetración como máximo; en las recargas la mano se aparta 24 mm o menos de su sitio |
| Puntería | La mira queda a menos de 2 mm del centro exacto de la vista en las 4 piezas |
| Equipo | Disparo, recarga, cambio, inspección, humo, salto y objetos que caen, probados en partida |
| Lesión de mano | Obliga a usar una sola: la recarga pasa de 2,1 a 4,4 s |
| Laboratorio | 198 combinaciones de movimiento, lesión, luz y vista sin fallos |
| Botones | 12 botones sin encimarse en 5 tamaños de pantalla |
| Daño localizado | Las 8 regiones responden por separado |
| Cambio de movilidad | De 4,6 a 1,6 m/s con una pierna lesionada |
| Incapacitación | Cuerpo físico estable; 1,7 % de estiramiento en la escena; caída de 0,92 s |
| Rostros | Mirada, parpadeo, dolor y dos niveles de detalle |
| Asistencia | Trasladar 2 m, asistir y ponerse de pie |
| Objetivos y NPC | 9 partidas completas con jugador automático |
| Agua, vegetación, clima, sombras | Responden a cambios medidos en la imagen o la escena |
| Interiores | 8 puertas y 12 vidrios; puerta y rotura probadas |
| Audio espacial | Fuentes 3D y oclusión por paredes activas |
| Controles táctiles | Correr, girar, disparar, agacharse y apuntar con toques reales |
| Entrenamiento | Los 8 pasos, de principio a fin |
| Rendimiento | 0,2 a 0,4 ms de simulación por cuadro en el servidor de pruebas; 532 mil triángulos y 185 llamadas de dibujo al inicio de la operación |

Partidas del jugador automático con el equipo nuevo: serena 7 de 7 ganadas, normal 9 de 14; intensa, 1 de 12 en una medición anterior al último ajuste del jugador automático. Una persona tardará más, pero el ritmo real está por medir.

Con las personas detalladas: serena 6 de 6, normal 7 de 9, intensa 2 de 7. Son muestras pequeñas.

## Personas

| Caso | Resultado |
|---|---|
| H1 a H6: reparto, vecinos, capas vivas, niveles, laboratorio y arranque sin archivos | En verde |
| Pruebas de reglas y geometría | 52 de 52 |
| Marcha frente a la referencia | Error medio de 3,8° en cadera, 8,9° en rodilla y 5,0° en tobillo |
| Pie apoyado | Peor deslizamiento medido, 0,15 m/s |
| Realismo, crítico independiente | 50 a 57 sobre 100: ver [CHARACTER_DATABASE](../HUMAN_REALITY_BRAIN/CHARACTER_DATABASE.md) |

## Fallos encontrados y corregidos

- Apuntar no levantaba el arma ni alineaba la mira.
- La linterna y el destello quemaban la imagen del arma propia.
- El pulgar quedaba levantado al agarrar.
- El arma se descontrolaba con pocos cuadros por segundo.
- Los compañeros repetían la curación sin poder curarse más.
- Los pies patinaban hasta 1,1 m/s al apoyar y despegar.
- Rodillas y caderas se doblaban al revés en algunas caídas.
- Una puerta abierta por un NPC antes del primer cuadro dibujado cortaba la partida.
- Los marcadores de objetivos se encimaban en pantalla vertical.

## Limitaciones conocidas

- **FPS en teléfono sin medir.** Las metas de 30 y 60 no están confirmadas. El juego ajusta la resolución y muestra la fluidez en la pausa y al terminar.
- El sonido funciona, pero nadie lo ha escuchado para juzgar su calidad.
- Sin multijugador, voz, campaña ni segundo mapa.
- Los labios siguen el texto por aproximación, sin sincronía exacta con la voz.
- El acabado es de prototipo, lejos de una producción AAA.
- El progreso se guarda solo en el navegador.
- Un rival cercano en dificultad intensa puede acabar la partida en menos de 30 s.
