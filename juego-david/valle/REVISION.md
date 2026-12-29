# Demostración de la misión 05: revisión por etapas

28 de diciembre de 2026. Para jugar: `node juego-david/servir.js`, abrir http://127.0.0.1:3100 y elegir «Demostración: el valle de Ela». El juego de 50 misiones y sus partidas no cambian; la demostración guarda aparte (`david-valle-v1`).

## Qué se puede hacer

El campamento, el desafío de Goliat, las preguntas a los soldados, la conversación con Saúl y la prueba de la armadura, la elección de cinco piedras lisas, el combate, la espada y la huida de los filisteos. Siete capítulos con guardado, pausa y salto entre ellos. Si el tiro falla, el momento vuelve a empezar; el desenlace no cambia.

Las capturas de `capturas/` son del juego en marcha, sin retoque.

## Etapas y correcciones

| Etapa | Qué se vio mal | Qué se hizo |
|---|---|---|
| Personajes | Nariz enrojecida, pestañas gruesas, cuero demasiado claro | Boca situada desde los dientes, pestañas translúcidas, tintes nuevos |
| Ropa | Mancha dura en el bajo de la túnica, tejido a cuadros en los hombros, forro que asomaba | Pliegues vueltos detectados al fabricar la ropa, mangas nuevas, tejido difuminado donde se estira |
| Pelo | Desaparecía al empaquetar y atravesaba el casco | Valor inicial del sombreador corregido, pelo ceñido bajo el casco |
| Ejércitos | Soldados lejanos a parches | Malla lejana sin piel oculta y con color medio de la tela |
| Escenas | El escudero tapaba la caída, la honda colgaba en la escena final | Cámara al lado libre, manos vacías antes de tomar la espada |
| Controles | Tras un fallo el ratón seguía capturado y no se podía pulsar el botón | Se suelta al abrir la hoja |
| Teléfono | En vertical David quedaba fuera de cuadro y dos textos chocaban | Hombro de cámara y rótulos propios |
| Peso | BAJO dibujaba 3,5 millones de triángulos | Personajes ligeros en BAJO y MEDIO, y sin dibujar a quien no sale en cámara |
| Narración | Dos frases calcaban siete palabras seguidas de la RVR1960 | Reescritas |

## Pruebas

| Prueba | Resultado |
|---|---|
| `pruebas/robot.cjs`: misión entera con los controles, incluido un fallo y su reintento | Termina sin errores |
| `pruebas/pantallas.cjs`: menús, cinco tipos de fallo, pausa, guardado y nivel fijo | 31 de 31 en escritorio, 29 de 29 en vertical y en horizontal, 1 de 1 en ULTRA |
| `pruebas/anima.mjs`: pies, manos y articulaciones | 518 comprobaciones |
| `pruebas/sonido.cjs`: sonidos medidos | Todo correcto; nadie los ha escuchado |
| Resolución dinámica con tiempos simulados | Baja a 0,55 y vuelve a 1 |

El robot conoce la solución: demuestra que la misión se puede terminar, no que la dificultad sea justa.

## Rendimiento

**Los FPS no están medidos.** Este entorno no tiene tarjeta gráfica y dibuja por software. Lo que sí se midió con `pruebas/mide.cjs`:

| Nivel | Llamadas de dibujo | Millones de triángulos | Lógica por cuadro | Descarga aproximada |
|---|---|---|---|---|
| BAJO | 165–364 | 1,4–1,9 | menos de 1 ms | 24 MB |
| MEDIO | 211–495 | 2,1–2,8 | menos de 1 ms | 24 MB |
| ALTO | 247–521 | 4,5–6,3 | menos de 1 ms | 38 MB |
| ULTRA CINEMATOGRÁFICO | 269–524 | 5,7–7,5 | menos de 1 ms | 38 MB |

**Desde ahora el juego entra siempre en ULTRA CINEMATOGRÁFICO y no hay selector.** Los otros niveles quedan para las pruebas y para un rescate de una sola visita si el equipo se queda sin memoria gráfica. Si el equipo va justo, ULTRA conserva los efectos y baja la resolución, hasta la mitad.

**En el teléfono entra solo un cinematográfico propio para celular.** Tiene los mismos efectos que ULTRA (oclusión, enfoque, rayos de sol, resplandor) con personajes, texturas y ejército más ligeros:

| | ULTRA en computadora | Celular |
|---|---|---|
| Texturas en memoria (estimación) | 480 MB | 257 MB |
| Millones de triángulos | 5,7–7,5 | 2,5–3,4 |
| Descarga | 38 MB | 27 MB |

Apunta a 40 FPS y baja la resolución si hace falta. Se probó en un teléfono simulado (`pantallas.cjs celular`, 8 de 8, y la misión entera con el robot), no en uno real. Para abrirlo en el teléfono por el mismo wifi: `node juego-david/servir.js --wifi`. `pagina.mjs` arma la demostración sola para publicarla.

Los objetivos de 60 y 30 FPS son la meta de la resolución dinámica, no un resultado.

## Lo que todavía falta o no llega a lo pedido

- La imagen de referencia de David, los modelos y el JSON de las 50 misiones no llegaron. David está hecho a partir de la descripción escrita y no se ha comparado con la imagen.
- No es fotorrealismo de cine: la piel del cuerpo es más lisa que la de la cara, el pelo son cintas y se nota de cerca, y la vegetación parece ilustrada en primer plano.
- La tela se simuló al fabricarla y en el juego solo la mueven el esqueleto y el viento. No hay luz global calculada en vivo; se aproxima con la luz del cielo y oclusión ambiental. El agua refleja solo el cielo.
- La hora y el tiempo son fijos. No hay lluvia ni ciclo de día y noche.
- Las expresiones y el habla no son captura facial. La honda, la caída, la espada y la oración son animaciones hechas a mano.
- Faltan los demás personajes y las otras 49 misiones con esta calidad.
- Falta probar en un teléfono y en una tarjeta gráfica reales, en Safari y en Firefox.
