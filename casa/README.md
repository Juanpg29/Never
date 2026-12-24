# Diseñador de mi casa

Aplicación de diseño de interiores de la primera planta: plano 2D con medidas, maqueta 3D, recorrido a pie, 62 piezas, 8 estilos, muebles propios con foto y revisión de paso y choques. Es independiente de la aplicación del consultorio que vive en la raíz.

Para abrirla: `npx serve casa` (necesita internet para cargar three.js).

| Archivo | Qué tiene |
|---|---|
| `casa.js` | Plano, piezas actuales, distribuciones y estilos |
| `muebles.js` | Catálogo: medidas, dibujo 3D y símbolo del plano |
| `revision.js` | Choques, circulación y distancias recomendadas |
| `escena.js` | 3D, luces, cámaras y arrastre |
| `plano.js` | Plano 2D |
| `app.js` | Paneles, guardado, muebles propios y pedidos a Claude |

Las medidas salieron de una reconstrucción 3D del video, con la escala fijada por la altura estándar del tope de cocina (36"). Pueden variar entre 5 y 10 %; se corrigen en la pestaña **Casa**.
