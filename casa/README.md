# Diseñador de mi casa

La app abre en el **estudio de arquitectura e interiores** (`estudio/`, con su propio [README](estudio/README.md)). El diseñador anterior sigue completo en **Archivo > Diseñador anterior**, y sus casas se abren en el estudio como copia. Lo que sigue describe ese diseñador.

Aplicación de diseño de interiores para una o varias casas: plano 2D con medidas, maqueta 3D, recorrido a pie, 75 piezas, 8 estilos, muebles propios con foto y revisión de paso y choques. Es independiente de la aplicación del consultorio que vive en la raíz.

Para abrirla: `npx serve casa` (necesita internet para cargar three.js).

| Archivo | Qué tiene |
|---|---|
| `casa.js` | Registro de casas (`CASAS`), plano y piezas de la primera planta, y estilos |
| `casa-privada.js` | Opcional y fuera del repositorio: otras casas con datos privados |
| `muebles.js` | Catálogo: medidas, dibujo 3D y símbolo del plano |
| `revision.js` | Choques, circulación y distancias recomendadas |
| `escena.js` | 3D, luces, cámaras y arrastre |
| `plano.js` | Plano 2D |
| `clasico.js` | Carga el diseñador anterior solo cuando se pide |
| `app.js` | Paneles, guardado, muebles propios y pedidos a Claude |

## Varias casas

Cada casa se añade a `CASAS` con su plano, superficies, pisos, piezas fijas, distribuciones y textos; `CASAS.primera` sirve de ejemplo. Un plano con `interior: 1` tiene paredes interiores: los muebles no las atraviesan y la revisión compara cada paso con lo que da la casa vacía. `dims.casa` guarda de qué casa es un diseño; los que no lo tienen son de la primera. Se cambia de casa en la pestaña **Casa**.

`casa-privada.js` está en `.gitignore`. Si falta, la app funciona solo con la primera planta.

## Medidas de la primera planta

Las medidas salieron de una reconstrucción 3D del video, con la escala fijada por la altura estándar del tope de cocina (36"). Pueden variar entre 5 y 10 %; se corrigen en la pestaña **Casa**.
