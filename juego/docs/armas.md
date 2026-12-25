# Equipo: modelos, laboratorio y fábrica

Diseños propios y ficticios, creados solo como recursos del videojuego: son superficies digitales, sin mecanismo interno ni medidas de fabricación. No se usó ningún recurso de otro juego.

![Antes y después](armas_antes_despues.jpg)

[Video de 30 segundos](armas.mp4): modelos, recargas y uso en partida.

## Qué hay

| Pieza | Tipo | Lo que la distingue en el juego |
|---|---|---|
| PL-7 | Carabina | Automática, 30 disparos. Al usarla con una sola mano se vuelve lenta e imprecisa |
| E-4 | Escopeta | Ocho perdigones. Carga cartucho a cartucho y la carga se puede interrumpir |
| S-2 Brizna | Pistola | 14 disparos. La que mejor tolera una mano herida |
| R-6 Faro | Revólver | Seis disparos. Más fuerza y recarga más lenta |
| Accesorios | Mira de ventana, mira de tubo, linterna, empuñadura | Solo cambian el aspecto |
| Equipo | Botiquín, bote de humo, radio | Se sostienen y se usan con la mano |

Los números de daño, cadencia y alcance son inventados y están equilibrados por pruebas: ninguna pieza incapacita antes de 0,3 s a corta distancia.

## Manos y cuerpo

- Cada mano se cierra dedo por dedo contra la forma exacta del objeto. En 18 agarres, la penetración máxima es de 2 mm.
- El arma se mueve con la respiración, el paso, los giros, el salto, el aterrizaje y la cercanía de un muro.
- Una mano incapacitada suelta el arma: se sujeta con la otra, la recarga tarda más y hay más retroceso. Sin manos útiles no se dispara.
- El cansancio y las lesiones de brazo cambian el pulso y la postura.
- Hay animaciones propias para guardar, sacar, inspeccionar, recargar cada tipo, curarse, lanzar humo, usar la radio, correr y saltar.

## Materiales

Color, metal, rugosidad, desgaste en los bordes, arañazos, huellas, polvo, suciedad, humedad y gotas de lluvia. El desgaste crece con el uso y es solo visual. En la armería se ajusta a mano o se deja que envejezca.

## Armería y laboratorio

En el menú: **Armería** para elegir color, metal, acabado, patrón, accesorios y grabado, con giro y acercamiento. **Laboratorio** para revisar cada pieza con 6 luces, 8 vistas técnicas, todos los movimientos y varias lesiones, con triángulos, memoria y error de contacto en pantalla.

![Laboratorio y juego](armas_laboratorio.jpg)

La personalización no cambia ninguna regla; una prueba automática lo comprueba. No hay compras.

## Fábrica de modelos

`BASISU=<ruta> npm run fabrica -- pl7` recorre todo el proceso. Para los agarres, `npm run contacto -- pl7`.

| Etapa | Cómo se resuelve |
|---|---|
| 1. Diseño original | `herramientas/fabrica/modelos.mjs` |
| 2. Alta resolución | Volúmenes con biseles redondeados; 0,7 a 1,3 millones de triángulos |
| 3. Retopología | meshoptimizer, con 0,16 mm de error |
| 4. Mapas UV | xatlas |
| 5. Texturas | Relieve, oclusión, desgaste y suciedad horneados a 2048 |
| 6. Materiales PBR | `web/js/escena/arsenal.js` |
| 7. Animación | Piezas móviles con su propio eje |
| 8. Manos | `herramientas/fabrica/contacto.mjs` |
| 9. Efectos | Destello, humo, casquillos, eco, sonido y vibración |
| 10. Optimización | 3 niveles de detalle, KTX2 y geometría comprimida |
| 11. Pruebas visuales | Laboratorio |
| 12. Rendimiento | `bancos/arsenal.mjs` y pruebas automáticas |

| Pieza | Alta resolución | Primera persona | Media | Lejos | Geometría |
|---|---|---|---|---|---|
| PL-7 | 1.217.104 | 20.355 | 9.282 | 4.786 | 288 KB |
| E-4 | 1.286.908 | 13.147 | 7.052 | 3.453 | 214 KB |
| S-2 | 735.852 | 6.605 | 3.049 | 1.709 | 111 KB |
| R-6 | 729.684 | 8.624 | 4.254 | 2.006 | 144 KB |
| Equipo y accesorios | 985.276 | 11.319 | 6.235 | 3.624 | 199 KB |

## Costo medido

Servidor con gráficos por software: sirve para comparar, no para predecir un teléfono.

| Medida | Antes | Después |
|---|---|---|
| Triángulos del arma propia, con accesorios y sombra | 676 | 21.420 |
| Triángulos por cuadro, media de 6 puntos | 469 mil | 526 mil |
| Llamadas de dibujo, media de 6 puntos | 93 | 93 |
| Dibujo de una vista | 361 ms | 397 ms |
| Simulación por cuadro, media de 1.500 cuadros | 1,21 ms | 1,25 ms |
| Memoria de texturas del equipo inicial | 0 | 15 MB; sin comprimir serían unos 60 MB |
| Descarga del equipo inicial | 0 | 4 MB para jugar, con el lector de texturas, y 5,4 MB de detalle en segundo plano |

## Límites

- FPS, memoria y calor en teléfonos reales, sin medir. La conversión a ASTC tampoco se ha visto en un teléfono.
- Nadie ha escuchado los sonidos para juzgarlos.
- iPhone no permite vibración desde una página web.
- Las animaciones son procedimentales. Una producción AAA añadiría captura de movimiento y retoque de artistas.
- La tela de las mangas y los guantes tiene menos detalle que el equipo.
